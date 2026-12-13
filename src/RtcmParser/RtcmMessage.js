import { decodeDescriptors } from './messages/descriptors';
import { decodeMsm, msmSystem } from './messages/msm';
import { decodeStation } from './messages/station';
import RtcmParser from './index';

// one framed rtcm message: its type, the frame it came in, and the decoded fields for the types worth decoding
export default class RtcmMessage {

	get isStation() {
		return this.type == 1005 || this.type == 1006;
	}

	get isDescriptors() {
		return this.type == 1033;
	}

	get isMsm() {
		return msmSystem(this.type) != null;
	}

	constructor(type, frame, data = null) {
		this.type = type;
		this.frame = frame;
		this.data = data;
	}

	////////////////////////////////////////////////////////////////

	static decode(frame) {

		let type = RtcmParser.messageType(frame);

		switch (type) {

			case 1005:
			case 1006:
				return new RtcmMessage(type, frame, decodeStation(frame, type));

			case 1033:
				return new RtcmMessage(type, frame, decodeDescriptors(frame));

			default:
				return new RtcmMessage(type, frame, msmSystem(type) ? decodeMsm(frame, type) : null);
		}
	}
}
