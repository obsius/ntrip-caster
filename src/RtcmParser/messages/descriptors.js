import { readBits } from '../utility/bits';

const HEADER = 3;

// 1033: receiver and antenna descriptors, length-prefixed ascii fields after the 24-bit header
export function decodeDescriptors(frame) {

	let cursor = { frame, offset: HEADER + 3 };

	let antenna = readString(cursor);
	let antennaSetupId = readByte(cursor);
	let antennaSerial = readString(cursor);
	let receiver = readString(cursor);
	let firmware = readString(cursor);
	let receiverSerial = readString(cursor);

	return {
		stationId: readBits(frame, HEADER, 12, 12),
		antenna,
		antennaSetupId,
		antennaSerial,
		receiver,
		firmware,
		receiverSerial
	};
}

////////////////////////////////////////////////////////////////

// a length-prefixed ascii field at the cursor, which moves past it
function readString(cursor) {

	let length = readByte(cursor);
	let value = cursor.frame.subarray(cursor.offset, cursor.offset + length).toString('ascii');

	cursor.offset += length;

	return value;
}

function readByte(cursor) {
	return cursor.frame[cursor.offset++];
}
