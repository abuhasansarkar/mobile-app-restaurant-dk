import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import createClient from 'openapi-fetch';
import { useSyncExternalStore } from 'react';
import { seenCart } from './cart';
import { ApiError } from './errors';
import type { components, paths } from './schema';

export { ApiError, isOffline, message } from './errors';
export type Entity = components['schemas'];
export type Account = Entity['Session'];
export type Guest = { phone: string; token: string };
export const preview = process.env.EXPO_PUBLIC_DESIGN_PREVIEW === 'true';

const local = Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';
/** Release builds must name their API (eas.json); only a development build falls back to this computer. */
export const origin = (process.env.EXPO_PUBLIC_API_URL || (__DEV__ ? local : '')).replace(/\/+$/, '');
/** The website with terms, privacy policy and order links. In production it shares the API's address. */
export const site = (process.env.EXPO_PUBLIC_SITE_URL || origin.replace(/:4000$/, ':3000')).replace(/\/+$/, '');
const usable =
  /^https:\/\//i.test(origin) ||
  (!!origin && (__DEV__ || /^http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2)(:\d+)?$/.test(origin)));

const secure = Platform.OS !== 'web';
const scope = 'rdk.' + origin.replace(/[^a-zA-Z0-9]/g, '_') + '.';
const volatile = new Map<string, string>();
// The web build keeps secrets in memory only. Never write session secrets to browser storage.
export const vault = {
  read: (key: string) =>
    secure ? SecureStore.getItemAsync(scope + key) : Promise.resolve(volatile.get(key) ?? null),
  async write(key: string, v: string | null) {
    if (!secure) {
      if (v) volatile.set(key, v);
      else volatile.delete(key);
      return;
    }
    if (v) await SecureStore.setItemAsync(scope + key, v);
    else await SecureStore.deleteItemAsync(scope + key);
  },
};

let session: Account | null = null,
  guest: Guest | null = null,
  token = '',
  cart = '',
  expires = 0,
  epoch = 0;
const listeners = new Set<() => void>();
export const onIdentity = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const notify = () => listeners.forEach((fn) => fn());
export const currentSession = () => session;
export const currentGuest = () => guest;
function publish(next: Account | null) {
  session = next;
  notify();
}
export const useSession = () => useSyncExternalStore(onIdentity, currentSession, currentSession);
/** The phone a guest verified with a text message; it is what lets them order and follow the order. */
export const useGuest = () => useSyncExternalStore(onIdentity, currentGuest, currentGuest);
async function setGuest(next: Guest | null) {
  guest = next;
  await vault.write('guest', next && JSON.stringify(next));
  notify();
}

async function transport(req: Request) {
  if (!usable) throw new ApiError('CONFIG');
  const abort = new AbortController(),
    timer = setTimeout(() => abort.abort(), 15000);
  try {
    const response = await fetch(req, { credentials: 'omit', signal: abort.signal });
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new ApiError(body?.code ?? 'SERVER_ERROR', response.status, body ?? {});
    }
    return response;
  } finally {
    clearTimeout(timer);
  }
}
const config = { baseUrl: origin, credentials: 'omit' as const, headers: { 'X-RDK-Client': 'native' } };
const publicApi = createClient<paths>({ ...config, fetch: transport });
const header = { params: { header: { 'x-rdk-client': 'native' as const } } };
async function accept(data: Entity['NativeSession'], version: number) {
  if (version !== epoch) throw new ApiError('SESSION_INVALID');
  await vault.write('refresh', data.refreshToken);
  if (version !== epoch) throw new ApiError('SESSION_INVALID');
  token = data.accessToken;
  expires = Date.now() + data.expiresIn * 1000;
  publish({ user: data.user, admin: data.admin, memberships: data.memberships });
}
let flight: Promise<void> | undefined;
function renew() {
  const version = epoch;
  return (flight ??= (async () => {
    const refreshToken = await vault.read('refresh');
    if (!refreshToken) throw new ApiError('SESSION_INVALID', 401);
    const result = await publicApi.POST('/api/v1/mobile/auth/refresh', { ...header, body: { refreshToken } });
    await accept(result.data!, version);
  })()
    .catch(async (error) => {
      if (version === epoch && error instanceof ApiError && error.status === 401) {
        token = '';
        publish(null);
        await vault.write('refresh', null);
      }
      throw error;
    })
    .finally(() => {
      flight = undefined;
    }));
}
/** Credentials for the live connection. */
export async function socketAuth(): Promise<{ token: string } | { guestToken: string } | null> {
  if (session) {
    if (!token || Date.now() + 30000 >= expires) await renew();
    return { token };
  }
  return guest ? { guestToken: guest.token } : null;
}
export const api = createClient<paths>({
  ...config,
  fetch: async (request) => {
    const version = epoch;
    if (token && Date.now() + 30000 >= expires) await renew();
    if (version !== epoch) throw new ApiError('SESSION_INVALID');
    const used = token,
      asGuest = used ? null : guest;
    if (used) request.headers.set('Authorization', 'Bearer ' + used);
    if (asGuest) request.headers.set('X-Guest-Token', asGuest.token);
    if (cart && (!used || request.url.endsWith('/cart/merge'))) request.headers.set('X-Cart-Token', cart);
    const retry = used ? request.clone() : undefined;
    let response: Response;
    try {
      response = await transport(request);
    } catch (error) {
      const denied = error instanceof ApiError && error.status === 401;
      if (denied && asGuest && guest === asGuest && /\/(checkouts|orders)(\/|$|\?)/.test(request.url)) {
        await setGuest(null);
        throw new ApiError('GUEST_EXPIRED', 401);
      }
      if (!(denied && retry && version === epoch)) throw error;
      if (token === used) await renew();
      if (!token || version !== epoch) throw new ApiError('SESSION_INVALID');
      retry.headers.set('Authorization', 'Bearer ' + token);
      response = await transport(retry);
    }
    if (version !== epoch) throw new ApiError('SESSION_INVALID');
    const next = response.headers.get('x-cart-token');
    if (!used && next) {
      await vault.write('cart', next);
      cart = next;
    }
    return response;
  },
});
let boot: Promise<void> | undefined;
export function restore() {
  return (boot ??= (async () => {
    cart = (await vault.read('cart')) ?? '';
    const saved = await vault.read('guest');
    if (saved) {
      try {
        guest = JSON.parse(saved) as Guest;
      } catch {
        await vault.write('guest', null);
      }
    }
    if (await vault.read('refresh')) await renew();
  })().catch((e) => {
    boot = undefined;
    if (e instanceof ApiError && e.status === 401) return;
    throw e;
  }));
}
export async function mergeCart() {
  if (!cart || !token) return 0;
  const result = await api.POST('/api/v1/cart/merge');
  cart = '';
  await vault.write('cart', null);
  if (result.data) seenCart(result.data);
  return result.data?.merge.skipped.length ?? 0;
}
const base64url = (v: string) => v.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
/** Google opens in the system browser; only this device holds the verifier for the one-time code. */
export async function googleStart(locale: 'da' | 'en') {
  const verifier = (Crypto.randomUUID() + Crypto.randomUUID()).replaceAll('-', '');
  const challenge = base64url(
    await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
      encoding: Crypto.CryptoEncoding.BASE64,
    }),
  );
  return { verifier, url: `${origin}/api/v1/auth/google/start?locale=${locale}&mobileChallenge=${challenge}` };
}
export const identity = {
  async login(email: string, password: string) {
    const version = ++epoch;
    const r = await publicApi.POST('/api/v1/mobile/auth/login', {
      ...header,
      body: { email, password, portal: 'customer' },
    });
    if (!r.data || !('accessToken' in r.data)) throw new ApiError('WRONG_PORTAL');
    await accept(r.data, version);
  },
  providers: async () => (await publicApi.GET('/api/v1/auth/providers')).data!,
  async google(code: string, verifier: string) {
    const version = ++epoch;
    const r = await publicApi.POST('/api/v1/mobile/auth/google/exchange', { ...header, body: { code, verifier } });
    await accept(r.data!, version);
  },
  /** Sign in with Apple on the iPhone: iOS signs the nonce's SHA-256, the server checks the raw value. */
  async apple(
    proof: { identityToken: string; nonce: string; authorizationCode?: string; firstName?: string | null; lastName?: string | null },
    locale: 'da' | 'en',
  ) {
    const version = ++epoch;
    const r = await publicApi.POST('/api/v1/mobile/auth/apple', { ...header, body: { ...proof, locale } });
    await accept(r.data!, version);
  },
  async rename(firstName: string, lastName: string) {
    const { data } = await api.PATCH('/api/v1/me/profile', { body: { firstName, lastName } });
    if (data) publish(data);
  },
  /** The new address counts once the code sent to it is entered. */
  async changeEmail(email: string, password: string) {
    await api.POST('/api/v1/me/email/change', { body: { email, password } });
    await identity.sync();
  },
  async confirmEmail(code: string) {
    const { data } = await api.POST('/api/v1/me/email/confirm', { body: { code } });
    if (data) publish(data);
  },
  async cancelEmail() {
    await api.DELETE('/api/v1/me/email/change');
    await identity.sync();
  },
  register: (email: string, password: string, firstName: string, lastName: string, locale: 'da' | 'en') =>
    publicApi.POST('/api/v1/auth/register', { body: { email, password, firstName, lastName, locale } }),
  verify: (email: string, code: string) =>
    publicApi.POST('/api/v1/auth/verify-email/code', { body: { email, code } }),
  verifyLink: (link: string) => publicApi.POST('/api/v1/auth/verify-email', { body: { token: link } }),
  resend: (email: string) => publicApi.POST('/api/v1/auth/verify-email/resend', { body: { email } }),
  forgot: (email: string) => publicApi.POST('/api/v1/auth/password/forgot', { body: { email } }),
  reset: (link: string, password: string) =>
    publicApi.POST('/api/v1/auth/password/reset', { body: { token: link, password } }),
  async sync() {
    const { data } = await api.GET('/api/v1/me/session');
    if (data) publish(data);
  },
  /** Forget everything on this phone, also when the server cannot be reached. */
  async forget() {
    ++epoch;
    token = '';
    guest = null;
    publish(null);
    await flight?.catch(() => undefined);
    await vault.write('refresh', null);
    await vault.write('guest', null);
  },
  async logout() {
    const refreshToken = await vault.read('refresh');
    await identity.forget();
    if (refreshToken)
      await publicApi
        .POST('/api/v1/mobile/auth/logout', { ...header, body: { refreshToken } })
        .catch(() => undefined);
  },
  /** Sends the text message. False = no code is needed (a local server with DEV_SKIP_PHONE_OTP). */
  async requestPhone(phone: string, locale: 'da' | 'en', purpose: 'verify_phone' | 'guest_checkout' | 'reauth') {
    const { data } = await api.POST('/api/v1/auth/otp/request', { body: { purpose, phone, locale } });
    return data?.codeRequired !== false;
  },
  async verifyPhone(phone: string, code: string) {
    await api.POST('/api/v1/mobile/auth/otp/verify', { ...header, body: { phone, code, purpose: 'verify_phone' } });
    await identity.sync();
  },
  async verifyGuest(phone: string, code: string) {
    const { data } = await publicApi.POST('/api/v1/mobile/auth/otp/verify', {
      ...header,
      body: { phone, code, purpose: 'guest_checkout' },
    });
    if (!data || !('guestToken' in data)) throw new ApiError('OTP_INVALID', 400);
    await setGuest({ phone: data.guest.phone, token: data.guestToken });
  },
  clearGuest: () => setGuest(null),
};
/** The restaurants this person drives for. */
export const drivesFor = (s: Account | null) =>
  (s?.memberships ?? []).flatMap((m) => m.restaurants).filter((r) => r.roles.includes('driver'));
export const isDriver = (s: Account | null) => drivesFor(s).length > 0;
