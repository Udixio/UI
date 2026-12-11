/**
 * Whether the development checks of `@udixio/motion` are on: the same test as the core's own checks. The default build
 * runs them where `process.env.NODE_ENV` is not `production` (a page with no bundler has no `process`, so they are off
 * there), and the `development` build, which a bundler's development mode selects, always runs them.
 *
 * The framework adapters pass it as the `development` option of the motions they bind, so that a misspelt name, an
 * invalid spec or an exit that holds focus is reported in development in every framework, as `connectMotion({ development:
 * true })` reports it in HTML.
 * @returns True in development.
 */
export function isMotionDevelopment(): boolean {
  return __MOTION_CHECKS__;
}

/**
 * Whether a development report is made, given the `development` option of its caller (already defaulted): only in a build that keeps
 * the development checks, so a production build never reports, and `development: false` silences the report.
 * @param development - The `development` option of the caller.
 * @returns True when the report is made.
 */
export function reportsIn(development: boolean): boolean {
  return __MOTION_CHECKS__ && development;
}
