const A =  6378137;
const F =  1 / 298.257223563;
const E2 = F * (2 - F);

// wgs84 ecef (meters) to longitude, latitude (degrees) and ellipsoidal height (meters)
export default function ecefToLonLatAlt({ x, y, z }) {

	let lon = Math.atan2(y, x);
	let p = Math.hypot(x, y);

	// iterate the latitude; converges in a few passes anywhere off the poles
	let lat = Math.atan2(z, p * (1 - E2));
	let n = A;

	for (let i = 0; i < 8; i++) {
		n = A / Math.sqrt(1 - (E2 * Math.sin(lat) ** 2));
		lat = Math.atan2(z + (E2 * n * Math.sin(lat)), p);
	}

	let alt = (p / Math.cos(lat)) - n;

	return {
		lon: lon * (180 / Math.PI),
		lat: lat * (180 / Math.PI),
		alt
	};
}
