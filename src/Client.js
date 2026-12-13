import Signaler from './utility/Signaler';

export default class Client extends Signaler {

	static SIGNALS = {
		SEND: 'send',
		CLOSE: 'close'
	};

	static TYPES = {
		LISTENER: 'listener',
		STREAMER: 'streamer'
	};

	constructor(type, id, mountPoint, userAgent, address) {

		super();

		this.type = type;
		this.id = id;
		this.mountPoint = mountPoint;
		this.userAgent = userAgent;
		this.address = address;
	}

	get isListener() {
		return this.type == Client.TYPES.LISTENER;
	}

	get isStreamer() {
		return this.type == Client.TYPES.STREAMER;
	}

	send(data) {
		this.signal(Client.SIGNALS.SEND, data);
	}

	// asks whoever owns the socket to drop it
	close() {
		this.signal(Client.SIGNALS.CLOSE);
	}
};
