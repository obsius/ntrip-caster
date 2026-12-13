export default class BufferWriter {

	constructor(terminator, size = 1024) {

		this.terminator = terminator;
		this.buffer = Buffer.allocUnsafe(size);

		this.offset = 0;
	}

	push(buffer) {

		// grow by doubling, never past what is needed by more than that
		if (this.offset + buffer.length > this.buffer.length) {

			let newBuffer = Buffer.allocUnsafe(Math.max(this.buffer.length * 2, this.offset + buffer.length));

			this.buffer.copy(newBuffer, 0, 0, this.offset);
			this.buffer = newBuffer;
		}

		// append
		this.offset += buffer.copy(this.buffer, this.offset, 0, buffer.length);

		// check for termination
		if (this.terminator) {
			return this.terminator(buffer, this.offset);
		}
	}

	toString(encoding = 'utf8') {
		return this.buffer.subarray(0, this.offset).toString(encoding);
	}
};
