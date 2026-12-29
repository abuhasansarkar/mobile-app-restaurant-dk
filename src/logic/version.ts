export type AppLimits = { minBuild: number; latestBuild: number; storeUrl: string | null };
/**
 * F35: must this copy of the app be updated? Without a readable build number (a browser, a
 * development build) nothing is ever blocked. 0 = no limit.
 */
export function versionState(build: string | null, app: AppLimits | undefined): 'ok' | 'newer' | 'blocked' {
  const mine = Number(build);
  if (!app || !build || !Number.isInteger(mine) || mine <= 0) return 'ok';
  if (app.minBuild > 0 && mine < app.minBuild) return 'blocked';
  return app.latestBuild > 0 && mine < app.latestBuild ? 'newer' : 'ok';
}
/** Only a real store page may be opened from the update screen. */
export const storeLink = (url: string | null | undefined) =>
  url && /^https:\/\/(play\.google\.com|apps\.apple\.com|itunes\.apple\.com)\//.test(url) ? url : null;
