import crc24q from './utility/crc24q';
import { readBits } from './utility/bits';

const PREAMBLE =          0xd3;
const HEADER_LENGTH =     3;
const CRC_LENGTH =        3;

// a stream that never frames is junk, not a slow frame
const MAX_PENDING_BYTES = 65536;

/*
 * RTCM 3 frame
 *
 * | preamble |  reserved + length  |  payload  |  crc24q  |
 * |  1 byte  |       2 bytes       |   0-1023  |  3 bytes |
 *
 * frames a byte stream, verifies each frame's crc, and hands whole frames on
 * the static helpers read what introspection wants out of a frame
 */

export default class RtcmParser {

	static PREAMBLE = PREAMBLE;
	static HEADER_LENGTH = HEADER_LENGTH;
	static CRC_LENGTH = CRC_LENGTH;

	pending = Buffer.alloc(0);

	constructor(onFrame) {
		this.onFrame = onFrame;
	}

	push(data) {

		let buf = this.pending.length ? Buffer.concat([this.pending, data]) : data;
		let i = 0;

		while (buf.length - i >= HEADER_LENGTH + CRC_LENGTH) {

			if (buf[i] != PREAMBLE) {
				i++;
				continue;
			}

			let end = i + HEADER_LENGTH + RtcmParser.frameLength(buf, i) + CRC_LENGTH;

			// wait for the rest of the frame
			if (end > buf.length) {
				break;
			}

			let crc = (buf[end - 3] << 16) | (buf[end - 2] << 8) | buf[end - 1];

			if (crc24q(buf, i, end - CRC_LENGTH) != crc) {
				i++;
				continue;
			}

			this.onFrame(buf.subarray(i, end));
			i = end;
		}

		this.pending = ((buf.length - i) > MAX_PENDING_BYTES) ? Buffer.alloc(0) : buf.subarray(i);
	}

	reset() {
		this.pending = Buffer.alloc(0);
	}

	////////////////////////////////////////////////////////////////

	static frameLength(buf, offset = 0) {
		return ((buf[offset + 1] & 0x03) << 8) | buf[offset + 2];
	}

	static messageType(frame) {
		return readBits(frame, HEADER_LENGTH, 0, 12);
	}

	// a complete frame around a payload: header, payload, crc
	static frame(payload) {

		let frame = Buffer.alloc(HEADER_LENGTH + payload.length + CRC_LENGTH);

		frame[0] = PREAMBLE;
		frame[1] = (payload.length >> 8) & 0x03;
		frame[2] = payload.length & 0xff;

		payload.copy(frame, HEADER_LENGTH);

		let end = HEADER_LENGTH + payload.length;
		let crc = crc24q(frame, 0, end);

		frame[end] = (crc >> 16) & 0xff;
		frame[end + 1] = (crc >> 8) & 0xff;
		frame[end + 2] = crc & 0xff;

		return frame;
	}
}
