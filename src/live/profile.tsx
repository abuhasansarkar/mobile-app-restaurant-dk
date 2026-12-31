import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import {
  Bell,
  Bike,
  Gift,
  Headphones,
  Heart,
  Mail,
  MapPin,
  Pencil,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Store,
  UserRound,
} from 'lucide-react-native';
import { clearArea, useArea } from '../api/area';
import { api, identity, isDriver, useSession, type Account } from '../api/client';
import { useAction, useResource } from '../api/hooks';
import { push } from '../api/push';
import { useLive } from '../api/realtime';
import { appPath } from '../logic/links';
import { dateTime } from '../logic/time';
import { useWelcome } from '../auth/startup';
import { useApp } from '../store';
import { Btn, C, Card, Choice, go, Head, Page, Row, T, Tag, Tap } from '../ui';
import { Flag } from '../flag';
import { addressLine, cartKey, EmptyLabel, ErrorText, href, readCart, Result, SignIn, Skeleton } from './common';

/** Messages on this phone: on only after the person chose it and the phone allowed it. */
export function PushChoice({ title }: { title: string }) {
  const { lang } = useApp(),
    act = useAction(),
    [on, set] = useState(false);
  useEffect(() => {
    void push.isOn().then(set);
  }, []);
  return (
    <>
      <Choice
        icon={Bell}
        title={title}
        selected={on}
        on={() =>
          void act.run(async () => {
            if (on) await push.disable();
            else await push.enable(lang ? 'en' : 'da');
            set(!on);
          })
        }
      />
      <ErrorText error={act.error} />
    </>
  );
}
const ROLES: Record<string, [string, string]> = {
  owner: ['Ejer', 'Owner'],
  manager: ['Manager', 'Manager'],
  cashier: ['Kasse', 'Cashier'],
  kitchen: ['Køkken', 'Kitchen'],
  driver: ['Bud', 'Driver'],
};
/** For staff and owners: which restaurant they work at and as what. Customers see nothing. */
function Work({ session }: { session: Account | null }) {
  const { t } = useApp();
  const places = (session?.memberships ?? []).flatMap((m) =>
    m.restaurants.map((r) => ({ ...r, roles: m.isOwner ? ['owner'] : r.roles })),
  );
  if (!places.length) return null;
  return (
    <Card>
      <T b size={20}>
        {t('Her arbejder du', 'Where you work')}
      </T>
      {places.map((r) => (
        <Row key={r.id}>
          <Store size={20} color={C.accent} />
          <View style={{ flex: 1 }}>
            <T b>{r.name}</T>
            <T color={C.muted}>{r.roles.map((x) => (ROLES[x] ? t(...ROLES[x]) : x)).join(', ')}</T>
          </View>
        </Row>
      ))}
    </Card>
  );
}
export function Profile() {
  const { t, lang, setQuery, setMode, setCoupons } = useApp(),
    { language } = useWelcome(),
    session = useSession(),
    user = session?.user,
    act = useAction();
  const cart = useResource(readCart, cartKey),
    area = useArea();
  const inbox = useResource(async () => (user ? (await api.GET('/api/v1/me/notifications')).data!.unread : 0), 'unread');
  useLive(['notification.created'], () => void inbox.reload(true));
  const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ');
  return (
    <Page tab="/account">
      <T b size={28}>
        {t('Konto', 'Account')}
      </T>
      <Card>
        <T b size={22}>
          {user ? name || t('Din konto', 'Your account') : t('Gæst', 'Guest')}
        </T>
        <T color={C.muted}>
          {user
            ? [user.email, user.phoneVerified && user.phone].filter(Boolean).join(' · ')
            : t('Log ind for at gemme adresser, favoritter og ordrer.', 'Sign in to save addresses, favourites and orders.')}
        </T>
        {user && !user.emailVerified && (
          <Choice link icon={Mail} title={t('Bekræft e-mail', 'Verify email')} on={() => go('/verify')} />
        )}
        {user && !user.phoneVerified && (
          <Choice link icon={Phone} title={t('Bekræft mobilnummer', 'Verify phone')} on={() => go('/phone')} />
        )}
        {user && (
          <Choice
            link
            icon={Pencil}
            title={user.pendingEmail ? t('Bekræft din nye e-mail', 'Confirm your new email') : t('Ret navn og e-mail', 'Change name and email')}
            on={() => go('/details')}
          />
        )}
        <ErrorText error={act.error} />
        <Btn
          icon={UserRound}
          alt={!!user}
          busy={act.busy}
          title={user ? t('Log ud', 'Sign out') : t('Log ind', 'Sign in')}
          on={() =>
            user
              ? void act.run(async () => {
                  setQuery('');
                  setMode(false);
                  setCoupons({});
                  await identity.logout();
                  clearArea();
                })
              : go('/login')
          }
        />
        {!user && <Btn alt title={t('Opret konto', 'Create account')} on={() => go('/register')} />}
      </Card>
      <Work session={session} />
      <Card>
        <Choice
          icon={MapPin}
          title={cart.data?.address ? addressLine(cart.data.address) : area ? area.text : t('Vælg adresse', 'Choose address')}
          link
          on={() => go('/address')}
        />
        <Choice icon={Heart} title={t('Favoritter', 'Favourites')} link on={() => go('/saved')} />
        <Choice icon={ShoppingBag} title={t('Din kurv', 'Your cart')} link on={() => go('/cart')} />
        <Choice icon={Gift} title={t('Stempelkort', 'Stamp cards')} link on={() => go('/rewards')} />
        {user && (
          <>
            <Choice
              icon={Mail}
              title={t('Beskeder', 'Inbox') + (inbox.data ? ` · ${inbox.data} ${t('nye', 'new')}` : '')}
              link
              on={() => go('/inbox')}
            />
            <PushChoice title={t('Ordrebeskeder', 'Order notifications')} />
          </>
        )}
        <Choice
          leading={<Flag lang={lang ? 'da' : 'en'} size={15} />}
          title={lang ? 'Language · English → Dansk' : 'Sprog · Dansk → English'}
          link
          on={() => language(lang ? 0 : 1)}
        />
      </Card>
      <Card>
        <Choice icon={Headphones} title={t('Hjælp', 'Help')} link on={() => go('/support')} />
        <Choice icon={ShieldCheck} title={t('Privatliv', 'Privacy')} link on={() => go('/privacy')} />
        {isDriver(session) && (
          <Choice icon={Bike} title={t('Åbn budappen', 'Open the driver app')} link on={() => go('/driver')} />
        )}
      </Card>
    </Page>
  );
}
export function Inbox() {
  const { t, lang } = useApp(),
    user = useSession(),
    act = useAction();
  const state = useResource(
    async () => (user ? (await api.GET('/api/v1/me/notifications')).data! : { items: [], unread: 0, nextCursor: null }),
    'inbox',
  );
  useLive(['notification.created'], () => void state.reload(true));
  const read = (body: { ids: string[] } | { all: true }) => api.POST('/api/v1/me/notifications/read', { body });
  return (
    <Page refresh={() => state.reload(true)}>
      <Head title={t('Beskeder', 'Inbox')} />
      {!user ? (
        <SignIn />
      ) : (
        <Result state={state} loading={<Skeleton h={90} rows={4} />}>
          {(data) => (
            <>
              {data.unread > 0 && (
                <Btn
                  alt
                  busy={act.busy}
                  title={t('Markér alle som læst', 'Mark all read')}
                  on={() =>
                    void act.run(async () => {
                      await read({ all: true });
                      await state.reload(true);
                    })
                  }
                />
              )}
              <ErrorText error={act.error} />
              {!data.items.length && (
                <EmptyLabel text={t('Her får du besked om dine ordrer.', 'Updates about your orders show up here.')} />
              )}
              {data.items.map((n) => {
                const path = n.url ? appPath(n.url) : '/';
                return (
                  <Tap
                    key={n.id}
                    on={() => {
                      if (!n.readAt) void read({ ids: [n.id] }).then(() => state.reload(true)).catch(() => undefined);
                      if (path !== '/') router.push(href(path));
                    }}
                  >
                    <Card>
                      <Row>
                        <T b style={{ flex: 1 }}>
                          {n.title}
                        </T>
                        {!n.readAt && <Tag text={t('Ny', 'New')} />}
                      </Row>
                      <T>{n.body}</T>
                      <T size={12} color={C.muted}>
                        {dateTime(n.createdAt, lang)}
                      </T>
                    </Card>
                  </Tap>
                );
              })}
              {data.nextCursor && (
                <Btn
                  alt
                  busy={act.busy}
                  title={t('Vis flere', 'Show more')}
                  on={() =>
                    void act.run(async () => {
                      const page = (
                        await api.GET('/api/v1/me/notifications', { params: { query: { cursor: data.nextCursor! } } })
                      ).data!;
                      state.mutate({ ...page, items: [...data.items, ...page.items] });
                    })
                  }
                />
              )}
            </>
          )}
        </Result>
      )}
    </Page>
  );
}
