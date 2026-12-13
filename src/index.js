import {
	ACK,
	CHAR_CARRIAGE,
	CHAR_NEWLINE,
	DELIM,
	ERR,
	ERR_BAD_PASSWORD,
	ERR_HEADER_TOO_LONG,
	ERR_INVALID_CLIENT,
	ERR_MNT_CASTING,
	ERR_MNT_DENIED,
	ERR_NO_MNT,
	ERR_TOO_MANY_LISTENERS,
	MAX_HEADER_LENGTH
} from './constants';
import BufferWriter from './utility/BufferWriter';
import Signaler from './utility/Signaler';
import Client from './Client';
import ClientError from './ClientError';
import RtcmStats from './RtcmStats';

// a connection with no bytes in or out for this long is dropped, checked on this cadence
const IDLE_TIMEOUT_MS = 10000;
const IDLE_CHECK_MS = 20000;

// a connection that has said nothing by now is a bare-socket receiver, if a mount point takes those
const FALLBACK_DELAY_MS = 5000;

const PROXY_PREFIX = 'PROXY ';

// a mount point record, as the owner of the table hands it over
const MOUNT_POINT_DEFAULTS = {
	password: null,
	identifier: '',
	country: '',
	latitude: 0,
	longitude: 0,
	fallback: false
};

export default class NtripCaster extends Signaler {

	static SIGNALS = {
		LOG: 'log'
	};

	streamers = {};
	listeners = {};

	nextConnId = 0;

	constructor({ proxyPass, maxListenersPerIp, mountPoints } = {}) {

		super();

		this.proxyPass = !!proxyPass;
		this.maxListenersPerIp = maxListenersPerIp || 5;

		this.setMountPoints(mountPoints);
	}

	setMountPoints(records) {
		this.mountPoints = records ? new Map(records.map((record) => [record.name, { ...MOUNT_POINT_DEFAULTS, ...record }])) : null;
	}

	get status() {

		let streamers = Object.values(this.streamers).map((streamer) => ({
			mountPoint: streamer.mountPoint,
			id: streamer.id,
			address: streamer.address,
			userAgent: streamer.userAgent,
			stats: streamer.stats
		}));

		let listeners = {};

		for (let mountPoint in this.listeners) {
			listeners[mountPoint] = this.listeners[mountPoint].length;
		}

		return { streamers, listeners };
	}

	handleConnection(conn) {

		let client;

		let connId = this.nextConnId++;
		let connAddress = conn.remoteAddress;

		let proxied = false;

		// last byte in or out; nothing yet, so a silent connection times out
		let lastSendReceiveAt = 0;

		let log = (msgOrError, ...args) => {
			this.log(connId, connAddress, msgOrError, ...args);
		};

		// gathers the request until the header ends
		let bufferWriter = new BufferWriter(headerTerminator());

		let intervalRef = setInterval(() => {
			if (lastSendReceiveAt + IDLE_TIMEOUT_MS < Date.now()) {
				log('timeout');
				conn.destroy();
			}
		}, IDLE_CHECK_MS);

		// registers the connection as a listener and wires the stream to it
		let listen = (mountPoint, userAgent) => {

			if (!this.listeners[mountPoint]) {
				this.listeners[mountPoint] = [];
			}

			client = new Client(Client.TYPES.LISTENER, connId, mountPoint, userAgent, connAddress);
			this.listeners[mountPoint].push(client);

			client.onSignal(Client.SIGNALS.SEND, (data) => {
				lastSendReceiveAt = Date.now();
				conn.write(data);
			});

			log(`listening on "${mountPoint}"`);
		};

		let fallback = this.fallbackMountPoint();

		if (fallback) {
			setTimeout(() => {
				if (!client && !conn.destroyed && !lastSendReceiveAt) {
					lastSendReceiveAt = Date.now();
					listen(fallback, 'fallback');
				}
			}, FALLBACK_DELAY_MS);
		}

		if (!this.proxyPass) {
			log('connected');
		}

		conn.on('data', (data) => {

			// the proxy line names the real client
			if (this.proxyPass && !proxied) {

				proxied = true;

				let end = data.indexOf(DELIM);

				if (end != -1 && data.subarray(0, PROXY_PREFIX.length).toString('ascii') == PROXY_PREFIX) {
					connAddress = data.subarray(0, end).toString('ascii').split(' ')[2] || connAddress;
					data = data.subarray(end + DELIM.length);
				}

				log('connected');

				if (!data.length) {
					return;
				}
			}

			try {

				lastSendReceiveAt = Date.now();

				// streaming: fan out to the listeners, and keep the stream account of itself
				if (client && client.isStreamer) {

					let listeners = this.listeners[client.mountPoint];

					if (listeners) {
						for (let listener of listeners) {
							listener.send(data);
						}
					}

					client.stats.push(data);

					return;
				}

				// a listener may send position reports, ignore
				if (client) {
					return;
				}

				if (bufferWriter.offset + data.length > MAX_HEADER_LENGTH) {
					throw ERR_HEADER_TOO_LONG;
				}

				// gather until the header ends
				if (!bufferWriter.push(data)) {
					return;
				}

				let headers = parseHeaders(bufferWriter.toString());

				bufferWriter = null;

				// source
				if (headers.source) {

					let [password, mountPoint] = headers.source;

					if (!mountPoint) {
						throw ERR_NO_MNT;
					}

					let record = this.record(mountPoint);

					if (record && record.password && password != record.password) {
						throw ERR_BAD_PASSWORD;
					}

					let current = this.streamers[mountPoint];

					// a source back before its old socket died takes the mount point over, once it has proven itself
					if (current) {

						if (!(record && record.password)) {
							throw ERR_MNT_CASTING;
						}

						log(`replacing streamer ${current.id} on "${mountPoint}"`);

						current.close();
					}

					client = new Client(Client.TYPES.STREAMER, connId, mountPoint, join(headers['source-agent']), connAddress);

					client.onSignal(Client.SIGNALS.CLOSE, () => conn.destroy());
					client.stats = new RtcmStats();

					this.streamers[mountPoint] = client;

					conn.write(ACK);

					log(`streaming on "${mountPoint}"`);

				// listener or discovery
				} else if (headers.get) {

					let [path] = headers.get;

					// sourcetable
					if (path == '/') {

						let body = '';

						for (let mountPoint of this.mountPoints ? this.mountPoints.keys() : Object.keys(this.streamers)) {
							body += this.sourceTableEntry(mountPoint) + DELIM;
						}

						body += 'ENDSOURCETABLE' + DELIM;

						// end, but do not destroy, the response has to flush first
						conn.end([
							'SOURCETABLE 200 OK',
							'Connection: close',
							'Content-Type: text/plain',
							'Content-Length: ' + Buffer.byteLength(body),
						].join(DELIM) + DELIM + DELIM + body);

					// listener
					} else if (path && path.length > 1) {

						let mountPoint = path;

						this.record(mountPoint);

						let listeners = this.listeners[mountPoint] || [];

						if (listeners.filter((listener) => listener.address == connAddress).length >= this.maxListenersPerIp) {
							throw ERR_TOO_MANY_LISTENERS;
						}

						listen(mountPoint, join(headers['user-agent']));

						conn.write(ACK);

					} else {
						throw ERR_INVALID_CLIENT;
					}

				} else {
					throw ERR_INVALID_CLIENT;
				}

			} catch (e) {

				log(e);

				try {

					if (e instanceof ClientError) {
						conn.write(`${ERR} ${e.message} ${e.extra}` + DELIM);
					} else {
						conn.write(ERR + DELIM);
					}

					conn.destroy();

				} catch (e) {
					log(e);
				}
			}
		});

		conn.on('close', () => {

			clearInterval(intervalRef);

			if (client) {

				// a replaced streamer finds its mount point already owned by its successor
				if (client.isStreamer) {

					if (this.streamers[client.mountPoint] === client) {
						delete this.streamers[client.mountPoint];
						log(`removed streamer from "${client.mountPoint}"`);
					}

				} else if (client.isListener) {

					let listeners = this.listeners[client.mountPoint];
					let index = listeners.indexOf(client);

					if (index != -1) {
						listeners.splice(index, 1);
						log(`removed listener from "${client.mountPoint}"`);
					}
				}

				client.destroy();
			}

			log('closed');
		});

		conn.on('error', (e) => {
			log(e);
		});
	}

	////////////////////////////////////////////////////////////////

	record(mountPoint) {

		if (!this.mountPoints) {
			return;
		}

		let record = this.mountPoints.get(mountPoint);

		if (!record) {
			throw ERR_MNT_DENIED;
		}

		return record;
	}

	fallbackMountPoint() {
		for (let [name, record] of this.mountPoints || []) {
			if (record.fallback) {
				return name;
			}
		}
	}

	sourceTableEntry(mountPoint) {
		let { identifier, country, latitude, longitude } = (this.mountPoints && this.mountPoints.get(mountPoint)) || MOUNT_POINT_DEFAULTS;
		return `STR;${mountPoint};${identifier};RTCM 3.2;1005(1),1074(1),1084(1),1094(1),1124(1),1230(1);;GPS+GLO+GAL+BDS;SNIP;${country};${latitude};${longitude};1;0;sNTRIP;none;B;N;4960;`;
	}

	log(id, address, msgOrError, ...args) {
		this.signal(NtripCaster.SIGNALS.LOG, id, address, msgOrError, ...args);
	}
}

////////////////////////////////////////////////////////////////

// true once the bytes so far hold a blank line, which ends an ntrip request header
function headerTerminator() {

	let index = 0;

	return (buffer, length) => {

		// lookback 3 bytes
		index = Math.max(0, index - 3);

		for (; index < length - 3; ++index) {
			if ((
				buffer[index + 0] == CHAR_CARRIAGE &&
				buffer[index + 1] == CHAR_NEWLINE &&
				buffer[index + 2] == CHAR_CARRIAGE &&
				buffer[index + 3] == CHAR_NEWLINE
			) || (
				buffer[index + 0] == CHAR_NEWLINE &&
				buffer[index + 1] == CHAR_NEWLINE
			)) {
				return true;
			}
		}

		return false;
	};
}

// keys lowercased, values as sent: a password or a mount point keeps its case
function parseHeaders(str) {

	let headers = {};

	for (let line of str.split(/\r?\n/)) {

		let [key, ...values] = line.trim().split(/\s+/);

		if (key) {
			headers[key.toLowerCase()] = values;
		}
	}

	return headers;
}

function join(values) {
	return values ? values.join(' ') : undefined;
}
