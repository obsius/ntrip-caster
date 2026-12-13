// big-endian bit fields, offsets relative to a byte offset; widths up to 53 bits

export function readBits(buf, byteOffset, bitOffset, width, signed = false) {

	let val = 0;

	for (let i = 0; i < width; i++) {
		let bit = bitOffset + i;
		val = (val * 2) + ((buf[byteOffset + (bit >> 3)] >> (7 - (bit & 7))) & 1);
	}

	if (signed && val >= 2 ** (width - 1)) {
		val -= 2 ** width;
	}

	return val;
}

export function writeBits(buf, byteOffset, bitOffset, width, value) {

	// two's complement for a negative value
	if (value < 0) {
		value += 2 ** width;
	}

	for (let i = 0; i < width; i++) {

		let bit = bitOffset + i;
		let index = byteOffset + (bit >> 3);
		let mask = 1 << (7 - (bit & 7));
		let set = Math.floor(value / (2 ** (width - 1 - i))) % 2;

		buf[index] = set ? (buf[index] | mask) : (buf[index] & ~mask);
	}
}

// set bits in a field, for the satellite and signal masks
export function countBits(buf, byteOffset, bitOffset, width) {

	let count = 0;

	for (let i = 0; i < width; i++) {
		let bit = bitOffset + i;
		count += (buf[byteOffset + (bit >> 3)] >> (7 - (bit & 7))) & 1;
	}

	return count;
}
