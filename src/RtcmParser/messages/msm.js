import { countBits, readBits } from '../utility/bits';

const HEADER = 3;

// bit offsets in the payload: type 12, station 12, epoch 30, multiple 1, iods 3, reserved 7, clock steering 2, ext clock 2, smoothing 1, interval 3
const EPOCH_OFFSET =          24;
const SATELLITE_MASK_OFFSET = 73;
const SATELLITE_MASK_WIDTH =  64;
const SIGNAL_MASK_WIDTH =     32;

// type ranges by constellation: 1071-1077 gps, and so on in steps of ten
const SYSTEMS = {
	107: 'gps',
	108: 'glonass',
	109: 'galileo',
	110: 'sbas',
	111: 'qzss',
	112: 'beidou',
	113: 'navic'
};

// multiple signal messages (msm1-7): one header shape for every constellation, the satellite mask says how many are tracked
export function decodeMsm(frame, type) {
	return {
		system: msmSystem(type),
		variant: type % 10,
		stationId: readBits(frame, HEADER, 12, 12),
		epoch: readBits(frame, HEADER, EPOCH_OFFSET, 30),
		satellites: countBits(frame, HEADER, SATELLITE_MASK_OFFSET, SATELLITE_MASK_WIDTH),
		signals: countBits(frame, HEADER, SATELLITE_MASK_OFFSET + SATELLITE_MASK_WIDTH, SIGNAL_MASK_WIDTH)
	};
}

export function msmSystem(type) {

	let system = SYSTEMS[Math.floor(type / 10)];
	let variant = type % 10;

	if (system && variant >= 1 && variant <= 7) {
		return system;
	}
}