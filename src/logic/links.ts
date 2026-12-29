/**
 * Maps a web link, push link or app-scheme link to a screen of this app.
 * Only known paths are accepted, so a link can never open anything else.
 */
const ID = '[A-Za-z0-9-]{8,64}';
const clean = (v: string | null) => (v && /^[\w.~-]{1,512}$/.test(v) ? encodeURIComponent(v) : null);

export function appPath(input: string | null | undefined): string {
  if (!input) return '/';
  const rest = input
    .replace(/^restaurantdk:\/\/\/?/i, '/')
    .replace(/^https?:\/\/[^/?#]+/i, '')
    .replace(/^\/en(?=[/?#]|$)/, '');
  const [, rawPath = '', query = ''] = /^([^?#]*)(?:\?([^#]*))?/.exec(rest) ?? [];
  const path = '/' + rawPath.replace(/^\/+|\/+$/g, '');
  const params = new URLSearchParams(query);

  const order = new RegExp(`^/orders/(${ID})$`).exec(path);
  if (order) return `/tracking?id=${order[1]}`;
  const task = new RegExp(`^/delivery/task/(${ID})$`).exec(path);
  if (task) return `/task?id=${task[1]}`;
  if (path === '/delivery') return '/driver';
  const shop = /^\/r\/([a-z0-9-]{1,120})$/.exec(path);
  if (shop) return `/restaurant?slug=${shop[1]}`;
  const group = /^\/group\/([\w-]{8,128})$/.exec(path);
  if (group) return `/group?token=${group[1]}`;
  if (path === '/group') {
    const token = clean(params.get('token'));
    return token ? `/group?token=${token}` : '/';
  }
  if (path === '/reset' || path === '/verify') {
    const token = clean(params.get('token'));
    return token ? `${path}?token=${token}` : path === '/reset' ? '/login' : '/verify';
  }
  // The sign-in screen that started Google reads the code itself; a stray return just opens sign-in.
  if (path === '/login/google' || path === '/google') return '/login';
  if (path === '/tracking' || path === '/payment' || path === '/task') {
    const id = clean(params.get('id'));
    return id ? `${path}?id=${id}` : '/';
  }
  if (path === '/restaurant') {
    const slug = clean(params.get('slug'));
    return slug ? `${path}?slug=${slug}` : '/';
  }
  if (path === '/account/orders') return '/orders';
  if (path === '/account/rewards') return '/rewards';
  if (path === '/account/privacy') return '/privacy';
  if (path === '/restaurants') return '/';
  return ['/search', '/orders', '/account', '/cart', '/login', '/register', '/driver', '/privacy', '/inbox', '/rewards'].includes(path)
    ? path
    : '/';
}
