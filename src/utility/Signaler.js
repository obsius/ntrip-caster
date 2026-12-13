const CALLBACKS = Symbol('[signaler] callbacks');
const SIGNALS = Symbol('[signaler] signals');
const NEXT_ID = Symbol('[signaler] next id');

export default class Signaler {

	[CALLBACKS] = {};
	[SIGNALS] = {};

	[NEXT_ID] = 0;

	get SIGNALS() {
		return this.constructor.SIGNALS;
	}

	destroy() {
		this[CALLBACKS] = null;
		this[SIGNALS] = null;
	}

	onSignal(type, fn) {

		if (!this[SIGNALS]) { return; }

		if (!this[CALLBACKS][type]) {
			this[CALLBACKS][type] = {};
		}

		let id = this[NEXT_ID]++;

		this[CALLBACKS][type][id] = fn;

		return () => {

			if (!this[CALLBACKS] || !this[CALLBACKS][type]) { return; }

			delete this[CALLBACKS][type][id];

			if (!Object.keys(this[CALLBACKS][type]).length) {
				delete this[CALLBACKS][type];
			}
		};
	}

	onSignalOnce(type, fn) {
		let destroy = this.onSignal(type, (...args) => {
			fn(...args);
			destroy();
		});
	}

	onSignaled(type, fn) {

		if (!this[SIGNALS]) { return; }

		if (this.signalSent(type)) {
			fn(...this[SIGNALS][type]);
		}

		return this.onSignal(type, fn);
	}

	signal(type, ...args) {

		if (!this[SIGNALS]) { return; }

		this[SIGNALS][type] = args;

		if (!this[CALLBACKS][type]) { return; }

		for (let id in this[CALLBACKS][type]) {
			this[CALLBACKS][type][id](...args);
		}
	}

	signalSent(type) {
		return !!this[SIGNALS][type];
	}
}
