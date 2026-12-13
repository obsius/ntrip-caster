import { readBits } from '../utility/bits';
import ecefToLonLatAlt from '../utility/ecefToLonLatAlt';

const HEADER = 3;

// 1005 and 1006: the reference station's antenna position, ecef in 0.0001 m; 1006 adds the antenna height
export function decodeStation(frame, type) {
	return {
		stationId: readBits(frame, HEADER, 12, 12),
		...position({
			x: readBits(frame, HEADER, 34, 38, true) * 1e-4,
			y: readBits(frame, HEADER, 74, 38, true) * 1e-4,
			z: readBits(frame, HEADER, 114, 38, true) * 1e-4
		}),
		antennaHeight: type == 1006 ? readBits(frame, HEADER, 152, 16) * 1e-4 : null
	};
}

////////////////////////////////////////////////////////////////

function position(ecef) {
	return { ecef, ...ecefToLonLatAlt(ecef) };
}
