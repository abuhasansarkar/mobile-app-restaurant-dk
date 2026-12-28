import { appPath } from '../logic/links';

/** Web links, email links and restaurantdk:// links open the matching screen; anything else opens home. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    return appPath(path);
  } catch {
    return '/';
  }
}
