// The four bundlers that the tree-shaking tests of the built package run on. Each is imported plainly, and this module is the only
// one of the scripts that names a bundler: a test takes its bundler from here, never from the package that installs it.
export { rollup } from 'rollup';
export { default as nodeResolve } from '@rollup/plugin-node-resolve';
export { rolldown } from 'rolldown';
export { default as webpack } from 'webpack';
export * as esbuild from 'esbuild';
