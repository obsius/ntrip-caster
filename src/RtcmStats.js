import RtcmParser from './RtcmParser';
import RtcmMessage from './RtcmParser/RtcmMessage';

// what a stream has been saying: message types and rates, the station's position, the satellites in the latest epoch

export default class RtcmStats {

	startedAt = Date.now();
	lastFrameAt = 0;

	bytes = 0;
	frames = 0;

	// type -> count
	messages = {};

	// from 1005/1006: stationId, ecef, lon, lat, alt, antennaHeight
	station = null;

	// from 1033: antenna, receiver, firmware, serials
	descriptors = null;

	// from the msm headers: system -> satellites in the latest epoch
	satellites = {};
	epoch = null;

	constructor() {
		this.parser = new RtcmParser((frame) => this.frame(frame));
	}

	push(data) {
		this.bytes += data.length;
		this.parser.push(data);
	}

	// one line for a log
	get summary() {

		let seconds = Math.max(1, (Date.now() - this.startedAt) / 1000);
		let sats = Object.entries(this.satellites).map(([system, count]) => `${system}=${count}`).join(' ');
		let types = Object.entries(this.messages).map(([type, count]) => `${type}:${count}`).join(' ');
		let position = this.station ? `${this.station.lat.toFixed(6)},${this.station.lon.toFixed(6)} ${this.station.alt.toFixed(1)}m` : 'unknown';

		return `${(this.bytes / seconds).toFixed(0)} B/s, ${this.frames} frames [${types}], station ${position}, satellites ${sats || 'none'}`;
	}

	////////////////////////////////////////////////////////////////

	frame(frame) {

		let message = RtcmMessage.decode(frame);

		this.frames++;
		this.lastFrameAt = Date.now();
		this.messages[message.type] = (this.messages[message.type] || 0) + 1;

		if (message.isStation) {
			this.station = message.data;

		} else if (message.isDescriptors) {
			this.descriptors = message.data;

		} else if (message.isMsm) {
			this.satellites[message.data.system] = message.data.satellites;
			this.epoch = message.data.epoch;
		}
	}
}
