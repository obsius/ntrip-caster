export default class ClientError extends Error {

	constructor(message, extra) {

		super(message);

		this.name = 'ClientError';
		this.extra = extra;
	}
}
