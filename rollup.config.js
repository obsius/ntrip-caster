import nodeResolve from '@rollup/plugin-node-resolve';
import babel from 'rollup-plugin-babel';

export default {
	external: [
		'net',
		'stream'
	],
	input: 'src/index.js',
	output: {
		exports: 'auto',
		file: 'lib/index.js',
		format: 'cjs'
	},
	plugins: [
		nodeResolve(),
		babel({
			exclude: 'node_modules/**'
		})
	]
};