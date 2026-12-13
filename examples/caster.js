import fs from 'fs';
import net from 'net';

import NtripCaster from '../src';

// a caster on one port, its mount points from a json file, logging to stdout: the shape a deployment runs
// { "schema": "ntrip-caster.mounts/v1", "mountPoints": [ { "name": "/x", "password": "...", "identifier": "Town, ST", "country": "USA", "latitude": 0, "longitude": 0, "fallback": true } ] }

const PORT = Number(process.env.PORT) || 9000;
const PROXY_PASS = process.env.PROXY_PASS != '0';
const MAX_LISTENERS_PER_IP = Number(process.env.MAX_LISTENERS_PER_IP) || 5;
const MOUNTS_FILE = process.env.MOUNTS_FILE || null;

const SUMMARY_MS = 300000;

//// mount points

let mountPoints = null;

if (MOUNTS_FILE) {

	let { schema, mountPoints: records } = JSON.parse(fs.readFileSync(MOUNTS_FILE, 'utf8'));

	if (schema != 'ntrip-caster.mounts/v1') {
		throw new Error(`Unknown mounts schema "${schema}" in ${MOUNTS_FILE}`);
	}

	mountPoints = records;
}

//// caster instance

let ntripCaster = new NtripCaster({
	proxyPass: PROXY_PASS,
	maxListenersPerIp: MAX_LISTENERS_PER_IP,
	mountPoints
});

ntripCaster.onSignal(NtripCaster.SIGNALS.LOG, (id, address, msgOrError, ...args) => {

	let timeStr = (new Date()).toISOString();
	let msgHeader = `${timeStr} [${('0000' + id).slice(-4)}][${address}]`;

	console[msgOrError instanceof Error ? 'error' : 'log'](msgHeader, msgOrError instanceof Error ? msgOrError.message : msgOrError, ...args);
});

setInterval(() => {

	let { streamers, listeners } = ntripCaster.status;

	console.log('Streamers:');

	for (let streamer of streamers) {
		console.log(`\t${streamer.mountPoint} <- ${streamer.id} ${streamer.address}: ${streamer.stats.summary}`);
	}

	console.log('Listeners:');

	for (let mountPoint in listeners) {
		console.log(`\t${mountPoint} -> ${listeners[mountPoint]}`);
	}

}, SUMMARY_MS);

//// server instance

let server = net.createServer();

server.on('connection', (conn) => {
	ntripCaster.handleConnection(conn);
});

server.listen(PORT, () => {
	console.log(`Server running on ${PORT}${mountPoints ? `, ${mountPoints.length} mount points from ${MOUNTS_FILE}` : ', open: any mount point, no passwords, no takeover'}`);
});
