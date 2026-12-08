/**
 * Host half of the quick-actions bundle.
 *
 * The feature lives entirely in the browser: `client.js` registers one `/`
 * menu source. Nothing here reads files, registers tools, or changes the
 * prompt pipeline, so the Host row is a plain no-op that keeps the bundle
 * loadable as one package.
 */
export function apply() {}
