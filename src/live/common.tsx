import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Info, ShoppingBag, TriangleAlert, WifiOff } from 'lucide-react-native';
import { seenCart } from '../api/cart';
import { api, message } from '../api/client';
import { useResource, type Resource } from '../api/hooks';
import { cartOfferEnd } from '../logic/offers';
import { clock } from '../logic/time';
import { Btn, Card, C, Row, T, go } from '../ui';
import { useApp } from '../store';

export const href = (path: string) => path as Href;
export const readCart = async () => seenCart((await api.GET('/api/v1/cart')).data!);
export type Cart = Awaited<ReturnType<typeof readCart>>;
export type CartGroup = Cart['groups'][number];
export const cartKey = 'cart';

type Named = { nameDa: string | null; nameEn?: string | null };
export const nameOf = (n: Named, en: number) => (en && n.nameEn ? n.nameEn : (n.nameDa ?? ''));
export function addressLine(
  a: { street: string; houseNo: string; floor?: string | null; door?: string | null; postcode?: string; city?: string },
  short = false,
) {
  const home = `${a.street} ${a.houseNo}` + (a.floor ? `, ${a.floor}.` : '') + (a.door ? ` ${a.door}` : '');
  return short || !a.postcode ? home : `${home}, ${a.postcode} ${a.city ?? ''}`.trim();
}
/** Variant, options, combo parts and the kitchen note of a line, as one text. */
export function lineDetails(
  l: {
    variant: Named | null;
    options: Named[];
    combo?: { components: { nameDa: string | null; nameEn: string | null; variant: Named | null; qty: number }[] } | null;
    note?: string | null;
  },
  en: number,
) {
  return [
    l.variant && nameOf(l.variant, en),
    ...l.options.map((o) => nameOf(o, en)),
    ...(l.combo?.components ?? []).map(
      (c) => (c.qty > 1 ? c.qty + ' × ' : '') + nameOf(c, en) + (c.variant ? ` (${nameOf(c.variant, en)})` : ''),
    ),
    l.note && `“${l.note}”`,
  ]
    .filter(Boolean)
    .join(' · ');
}
/** On a line of a group order: whose food it is. */
export function ForName({ name }: { name: string | null | undefined }) {
  const { t } = useApp();
  return name ? (
    <T size={13} b color={C.accent}>
      {t('Til ', 'For ')}
      {name}
    </T>
  ) : null;
}
export function ErrorText({ error }: { error: unknown }) {
  const { t } = useApp();
  return error ? <Notice bad text={message(error, t)} /> : null;
}
export function Notice({
  text,
  title,
  bad = false,
  good = false,
  children,
}: {
  text?: string;
  title?: string;
  bad?: boolean;
  good?: boolean;
  children?: ReactNode;
}) {
  const Icon = bad ? TriangleAlert : Info,
    color = bad ? C.red : good ? C.green : C.accent;
  return (
    <View
      accessibilityRole={bad ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      style={{
        backgroundColor: bad ? '#fdecea' : good ? C.mint : '#fff3ea',
        borderRadius: 14,
        padding: 13,
        gap: 10,
      }}
    >
      <Row style={{ alignItems: 'flex-start' }}>
        <Icon size={19} color={color} />
        <View style={{ flex: 1, gap: 3 }}>
          {title ? <T b>{title}</T> : null}
          {text ? <T size={14}>{text}</T> : null}
        </View>
      </Row>
      {children}
    </View>
  );
}
/** Grey shapes in the layout of what is loading. Still for people who prefer less motion. */
export function Skeleton({ h = 120, rows = 1 }: { h?: number; rows?: number }) {
  const { t } = useApp();
  const [pulse] = useState(() => new Animated.Value(1));
  useEffect(() => {
    let loop: Animated.CompositeAnimation | undefined,
      live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (still || !live) return;
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 0.45, duration: 700, useNativeDriver: false }),
          Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: false }),
        ]),
      );
      loop.start();
    });
    return () => {
      live = false;
      loop?.stop();
    };
  }, [pulse]);
  return (
    <View accessible accessibilityLabel={t('Henter…', 'Loading…')} style={{ gap: 14 }}>
      {Array.from({ length: rows }, (_, i) => (
        <Animated.View key={i} style={{ height: h, borderRadius: 18, backgroundColor: '#eee5db', opacity: pulse }} />
      ))}
    </View>
  );
}
/** Loading, failure and "shown from earlier" states around one resource. */
export function Result<A>({
  state,
  children,
  loading,
}: {
  state: Resource<A>;
  children: (data: A) => ReactNode;
  loading?: ReactNode;
}) {
  const { t, lang } = useApp();
  if (state.data === undefined) {
    if (state.busy) return loading ?? <Skeleton h={130} rows={2} />;
    return (
      <Card>
        <Row>
          <WifiOff color={C.accent} size={22} />
          <T b size={18}>
            {t('Vi kunne ikke hente siden', 'We couldn’t load this')}
          </T>
        </Row>
        <T color={C.muted}>{message(state.error, t)}</T>
        <Btn alt title={t('Prøv igen', 'Retry')} on={() => void state.reload()} />
      </Card>
    );
  }
  return (
    <>
      {!!state.error && (
        <Notice
          bad
          text={
            message(state.error, t) + ' ' + t('Sidst opdateret kl. ', 'Last updated at ') + clock(state.at, lang) + '.'
          }
        />
      )}
      {children(state.data)}
    </>
  );
}
export function SignIn({ text }: { text?: string }) {
  const { t } = useApp();
  return (
    <Card>
      <T b size={20}>
        {t('Log ind for at fortsætte', 'Sign in to continue')}
      </T>
      {text ? <T color={C.muted}>{text}</T> : null}
      <Btn title={t('Log ind', 'Sign in')} on={() => go('/login')} />
      <Btn alt title={t('Opret konto', 'Create account')} on={() => go('/register')} />
    </Card>
  );
}
/** The sticky orange bar, once something is in the cart. */
export function CartButton() {
  const { t, money } = useApp();
  const state = useResource(readCart, cartKey, 0, cartOfferEnd);
  const count = state.data?.groups.reduce((n, g) => n + g.lines.reduce((a, l) => a + l.qty, 0), 0);
  if (!state.data || !count) return null;
  return (
    <Btn
      icon={ShoppingBag}
      title={`${t('Se kurv', 'View cart')} (${count})   ·   ${money(state.data.totalOre)}`}
      on={() => go('/cart')}
    />
  );
}
export function EmptyLabel({ title, text, action, on }: { title?: string; text: string; action?: string; on?: () => void }) {
  return (
    <Card style={{ paddingVertical: 24 }}>
      {title ? (
        <T b size={21}>
          {title}
        </T>
      ) : null}
      <T color={C.muted}>{text}</T>
      {action && on ? <Btn title={action} on={on} /> : null}
    </Card>
  );
}
/** An inline question before something that cannot be undone. */
export function Confirm({
  title,
  text,
  action,
  busy,
  on,
  cancel,
}: {
  title: string;
  text?: string;
  action: string;
  busy?: boolean;
  on: () => void;
  cancel: () => void;
}) {
  const { t } = useApp();
  return (
    <Card style={{ borderColor: C.orange }}>
      <T b size={18}>
        {title}
      </T>
      {text ? <T color={C.muted}>{text}</T> : null}
      <Btn title={action} busy={busy} on={on} />
      <Btn alt title={t('Fortryd', 'Go back')} disabled={busy} on={cancel} />
    </Card>
  );
}
export const openOrder = (id: string) => router.push({ pathname: '/tracking', params: { id } });
