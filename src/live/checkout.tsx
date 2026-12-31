import { useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Clock, CreditCard, Lock, MapPin, Smartphone, Wallet } from 'lucide-react-native';
import { seenCart } from '../api/cart';
import { api, ApiError, identity, isOffline, message, site, useGuest, useSession } from '../api/client';
import { clearAttempt, prepareAttempt, readAttempt, recoverAttempt, rememberGuestOrder } from '../api/attempt';
import { useAction, useResource } from '../api/hooks';
import { cartOfferEnd } from '../logic/offers';
import { METHOD } from '../logic/orders';
import { chooseMethod, effectiveMethod, isOnline, type Method } from '../logic/payment';
import { clock, day, dayKey } from '../logic/time';
import { useApp } from '../store';
import { Btn, C, Card, Chip, Choice, Field, go, Head, Page, Pic, Row, Split, T, Tag, Tap } from '../ui';
import { Issues } from './cart';
import {
  addressLine,
  EmptyLabel,
  ErrorText,
  ForName,
  lineDetails,
  nameOf,
  Notice,
  readCart,
  Result,
  Skeleton,
  type CartGroup,
} from './common';
import { LineOffer, Saving } from './offer';
import { PhoneCheck } from './phone';
import { RewardPick } from './rewards';

const readQuote = async (groups: CartGroup[], coupons: Record<string, string>) =>
  (
    await api.POST('/api/v1/checkouts/quote', {
      body: {
        groups: groups.map((g) => ({
          restaurantId: g.restaurant.id,
          fulfilment: g.fulfilment,
          scheduledFor: g.scheduledFor,
          couponCode: coupons[g.restaurant.id],
        })),
      },
    })
  ).data!;
type Quote = Awaited<ReturnType<typeof readQuote>>;

export function Checkout() {
  const { t, lang, money, coupons, setCoupons } = useApp(),
    user = useSession()?.user,
    guest = useGuest(),
    who = user?.id ?? 'guest',
    act = useAction(),
    [name, setName] = useState<string | null>(null),
    [note, setNote] = useState<string | null>(null),
    [methods, setMethods] = useState<Record<string, Method | undefined>>({}),
    [adult, setAdult] = useState(false),
    [done, setDone] = useState(false),
    recovered = useRef(false);

  async function open(id: string, pay = false) {
    setDone(true);
    await clearAttempt(who);
    if (!user) await rememberGuestOrder(id);
    setCoupons({});
    router.replace(pay ? { pathname: '/payment', params: { id, open: '1' } } : { pathname: '/tracking', params: { id } });
  }
  const state = useResource(async () => {
    if (!recovered.current) {
      const earlier = await readAttempt(who);
      const id = earlier && (await recoverAttempt(earlier.key));
      recovered.current = true;
      if (id) {
        await open(id);
        return null;
      }
    }
    const [cart, status] = await Promise.all([readCart(), api.GET('/api/v1/status').catch(() => null)]);
    return {
      cart,
      quote: cart.groups.length ? await readQuote(cart.groups, coupons) : null,
      maintenance: !!status?.data?.maintenance,
    };
  }, 'checkout/' + JSON.stringify(coupons), 0, (data) => cartOfferEnd(data?.cart));

  const cart = state.data?.cart,
    quote = state.data?.quote;
  if (done || state.data === null)
    return (
      <Page>
        <Skeleton h={150} rows={3} />
      </Page>
    );
  if (cart && !cart.groups.length)
    return (
      <Page>
        <Head title={t('Kasse', 'Checkout')} />
        <EmptyLabel
          title={t('Din kurv er tom', 'Your cart is empty')}
          text={t('Se hvad der er i nærheden.', 'See what’s nearby.')}
          action={t('Find mad', 'Find food')}
          on={() => go('/', undefined, true)}
        />
      </Page>
    );
  const fullName = user ? [user.firstName, user.lastName].filter(Boolean).join(' ') : '',
    contact = (name ?? fullName).trim(),
    phone = user ? (user.phoneVerified ? user.phone : null) : guest?.phone,
    delivery = cart?.groups.some((g) => g.fulfilment === 'delivery'),
    message0 = note ?? cart?.groups.find((g) => g.note)?.note ?? '';
  const allowed = Object.fromEntries((quote?.groups ?? []).map((g) => [g.restaurant.id, g.paymentMethods as Method[]]));
  const methodOf = (id: string) => effectiveMethod(methods[id], allowed[id] ?? []);
  const online = (quote?.groups ?? []).filter((g) => isOnline(methodOf(g.restaurant.id))).length;
  // The strictest age limit of everything in the cart.
  const minAge = Math.max(0, ...(quote?.groups ?? []).map((g) => g.minAge ?? 0));
  const reason = state.data?.maintenance
    ? t('Lukket for nye ordrer lige nu', 'Not taking orders right now')
    : delivery && !cart?.address
      ? t('Vælg adresse', 'Choose address')
      : !contact
        ? t('Skriv dit navn', 'Enter your name')
        : !phone
          ? t('Bekræft dit mobilnummer', 'Verify your number')
          : minAge && !adult
            ? t('Bekræft din alder', 'Confirm your age')
            : null;

  const place = () =>
    act.run(async () => {
      if (!quote || !cart || reason) return;
      const body = {
        contact: { name: contact },
        locale: lang ? ('en' as const) : ('da' as const),
        ...(minAge ? { ageConfirmed: adult } : {}),
        groups: quote.groups.map((q) => {
          const g = cart.groups.find((x) => x.restaurant.id === q.restaurant.id)!;
          return {
            restaurantId: q.restaurant.id,
            fulfilment: g.fulfilment,
            scheduledFor: g.scheduledFor,
            couponCode: q.coupon?.code,
            paymentMethod: methodOf(q.restaurant.id)!,
            note: message0.trim() || null,
            expectedTotalOre: q.totalOre,
          };
        }),
      };
      const earlier = await readAttempt(who);
      const existing = earlier && (await recoverAttempt(earlier.key));
      if (existing) return open(existing);
      const attempt = await prepareAttempt(who, [who, phone, body, cart.address, cart.groups.map((g) => g.lines.map((l) => [l.id, l.qty]))]);
      try {
        const { data } = await api.POST('/api/v1/checkouts', {
          params: { header: { 'idempotency-key': attempt.key } },
          body,
        });
        const placed = data as { id: string; paymentSession?: { url: string | null } | null };
        await open(placed.id, online > 0);
      } catch (error) {
        const unsure =
          isOffline(error) ||
          (error instanceof ApiError &&
            (error.status >= 500 || ['IDEMPOTENCY_IN_PROGRESS', 'SERVICE_UNAVAILABLE'].includes(error.code)) &&
            error.code !== 'MAINTENANCE');
        if (unsure) {
          // Keep the key: the order may have gone through although no answer arrived.
          const id = await recoverAttempt(attempt.key).catch(() => null);
          if (id) return open(id);
          throw error;
        }
        await clearAttempt(who);
        await state.reload(true);
        throw error;
      }
    });

  return (
    <Page
      refresh={() => state.reload(true)}
      footer={
        <>
          <ErrorText error={act.error} />
          {!!act.error && isOffline(act.error) && (
            <T size={13} color={C.muted}>
              {t(
                'Tryk igen, når du har forbindelse. Du bliver ikke opkrævet to gange.',
                'Tap again once you’re connected. You won’t be charged twice.',
              )}
            </T>
          )}
          <Btn
            busy={act.busy}
            disabled={!quote || !!reason || !quote.orderable || state.busy || !!state.error}
            title={
              reason ??
              (online
                ? t('Bestil og betal', 'Order and pay')
                : quote && quote.groups.length > 1
                  ? t(`Bestil ${quote.groups.length} ordrer`, `Place ${quote.groups.length} orders`)
                  : t('Bestil', 'Place order')) + (quote ? '   ·   ' + money(quote.totalOre) : '')
            }
            on={() => void place()}
          />
        </>
      }
    >
      <Head title={t('Kasse', 'Checkout')} />
      <Card>
        {user ? (
          <T b>{fullName || t('Din konto', 'Your account')}</T>
        ) : (
          <>
            <T b>{t('Bestil som gæst', 'Order as a guest')}</T>
            <Field
              title={t('Navn', 'Name')}
              autoComplete="name"
              autoCapitalize="words"
              value={name ?? ''}
              onChangeText={setName}
              maxLength={80}
            />
          </>
        )}
        {user && !fullName && (
          <Field title={t('Navn', 'Name')} autoComplete="name" value={name ?? ''} onChangeText={setName} maxLength={80} />
        )}
        {phone ? (
          <T size={14} color={C.muted}>
            {phone} · {t('Bekræftet', 'Verified')}
          </T>
        ) : (
          <PhoneCheck guest={!user} />
        )}
        {!user && guest && (
          <Tap on={() => void identity.clearGuest()}>
            <T b color={C.accent}>
              {t('Ret nummer', 'Change number')}
            </T>
          </Tap>
        )}
        {!user && <Choice link title={t('Log ind i stedet', 'Sign in instead')} on={() => router.push({ pathname: '/login', params: { next: 'checkout' } })} />}
      </Card>
      <Result state={state} loading={<Skeleton h={170} rows={3} />}>
        {(data) =>
          data?.quote ? (
            <>
              <Card>
                {delivery && (
                  <Choice
                    link
                    icon={MapPin}
                    title={data.cart.address ? addressLine(data.cart.address) : t('Vælg leveringsadresse', 'Choose a delivery address')}
                    on={() => go('/address?exact=1')}
                  />
                )}
                {data.cart.groups.map((g) => (
                  <Time
                    key={g.restaurant.id + g.fulfilment}
                    group={g}
                    title={data.cart.groups.length > 1 ? (g.restaurant.name ?? '') : t('Tidspunkt', 'Time')}
                    changed={() => state.reload(true)}
                  />
                ))}
                <Field
                  title={t('Besked (valgfri)', 'Note (optional)')}
                  placeholder={t('Fx ring på, når du er her', 'E.g. ring when you’re here')}
                  value={message0}
                  onChangeText={setNote}
                  maxLength={300}
                />
              </Card>
              <Card>
                <T b size={18}>
                  {t('Betaling', 'Payment')}
                </T>
                {data.quote.groups.map((g) => (
                  <View key={g.restaurant.id}>
                    {data.quote!.groups.length > 1 && (
                      <T size={13} b color={C.muted}>
                        {g.restaurant.name}
                      </T>
                    )}
                    {(g.paymentMethods as Method[]).map((m) => (
                      <Choice
                        key={m}
                        icon={m === 'online_card' ? CreditCard : m === 'online_mobilepay' ? Smartphone : Wallet}
                        title={t(...METHOD[m])}
                        selected={methodOf(g.restaurant.id) === m}
                        on={() => setMethods(chooseMethod(methods, allowed, g.restaurant.id, m))}
                      />
                    ))}
                    {!g.paymentMethods.length && (
                      <T color={C.red}>{t('Ingen betaling er mulig lige nu.', 'No payment method is available right now.')}</T>
                    )}
                  </View>
                ))}
              </Card>
              {online > 1 && (
                <T b color={C.accent}>
                  {t('Hver restaurant betales separat.', 'Each restaurant is paid separately.')}
                </T>
              )}
              {minAge > 0 && (
                <Card>
                  <Choice title={t(`Jeg er fyldt ${minAge} år`, `I am ${minAge} or older`)} selected={adult} on={() => setAdult(!adult)} />
                  <T size={13} color={C.muted}>
                    {t(
                      'Den, der modtager ordren, skal vise gyldigt ID. Ellers bliver varerne ikke udleveret.',
                      'The person receiving the order must show valid ID. Otherwise the items are not handed over.',
                    )}
                  </T>
                </Card>
              )}
              {data.cart.groupOrders
                .filter((g) => g.status === 'open' && data.quote!.groups.some((q) => q.restaurant.id === g.restaurantId))
                .map((g) => (
                  <OpenGroup key={g.restaurantId} restaurantId={g.restaurantId} changed={() => state.reload(true)} />
                ))}
              <RewardPick restaurants={data.quote.groups.map((g) => g.restaurant.id)} />
              {data.quote.groups.map((g) => (
                <Bill key={g.restaurant.id} group={g} cart={data.cart.groups.find((x) => x.restaurant.id === g.restaurant.id)} />
              ))}
              <Split name={t('Samlet beløb', 'Grand total')} value={money(data.quote.totalOre)} b />
              <Tap on={() => void WebBrowser.openBrowserAsync(site + (lang ? '/en' : '') + '/terms')}>
                <T size={13} color={C.muted}>
                  {t('Ved at bestille accepterer du ', 'By ordering you accept the ')}
                  <T size={13} b color={C.accent}>
                    {t('vilkårene', 'terms')}
                  </T>
                  .
                </T>
              </Tap>
            </>
          ) : null
        }
      </Result>
    </Page>
  );
}
/** Others can still change the cart of an open group order; closing it keeps the total still. */
function OpenGroup({ restaurantId, changed }: { restaurantId: string; changed: () => Promise<void> }) {
  const { t } = useApp(),
    act = useAction();
  return (
    <Notice text={t('Andre kan stadig tilføje mad til denne ordre.', 'Others can still add food to this order.')}>
      <ErrorText error={act.error} />
      <Btn
        alt
        busy={act.busy}
        icon={Lock}
        title={t('Luk listen', 'Close the list')}
        on={() =>
          void act.run(async () => {
            await api.PATCH('/api/v1/cart/restaurants/{restaurantId}/group', {
              params: { path: { restaurantId } },
              body: { status: 'locked' },
            });
            await changed();
          })
        }
      />
    </Notice>
  );
}
function Bill({ group: g, cart }: { group: Quote['groups'][number]; cart?: CartGroup }) {
  const { t, lang, money } = useApp(),
    pickup = g.fulfilment === 'pickup',
    vat = g.vatBreakdown.reduce((n, v) => n + v.vatOre, 0);
  return (
    <Card>
      <Row>
        <View style={{ flex: 1, gap: 3 }}>
          <T b size={18}>
            {g.restaurant.name}
          </T>
          <T size={13} color={C.muted}>
            {g.scheduledFor
              ? day(g.scheduledFor, lang) + ' ' + clock(g.scheduledFor, lang)
              : g.etaMin != null
                ? `${g.etaMin}–${g.etaMax} min`
                : ''}
          </T>
        </View>
        <Tag text={pickup ? t('Afhentning', 'Pickup') : t('Levering', 'Delivery')} />
      </Row>
      {g.lines.map((l) => {
        const image = cart?.lines.find((x) => x.id === l.lineId)?.image,
          details = lineDetails(l, lang);
        return (
          <Row key={l.lineId} style={{ alignItems: 'flex-start' }}>
            {image ? <Pic src={{ uri: image.thumb.webp }} h={60} w={60} /> : null}
            <View style={{ flex: 1, gap: 4 }}>
              <Split name={l.qty + ' × ' + nameOf(l, lang)} value={money(l.lineTotalOre)} />
              <LineOffer line={l} />
              <ForName name={cart?.lines.find((x) => x.id === l.lineId)?.forName} />
              {details ? (
                <T size={12} color={C.muted}>
                  {details}
                </T>
              ) : null}
            </View>
          </Row>
        );
      })}
      {!!g.discountOre && (
        <Split name={t('Rabat', 'Discount') + (g.coupon ? ' · ' + g.coupon.code : '')} value={'− ' + money(g.discountOre)} />
      )}
      {g.coupon?.offersExcluded && (
        <T size={12} color={C.muted}>
          {t('Koden gælder ikke for retterne på tilbud.', 'The code doesn’t apply to the dishes on offer.')}
        </T>
      )}
      {g.couponError && <Notice text={message(new ApiError(g.couponError.code, 409), t)} />}
      {!pickup && <Split name={t('Levering', 'Delivery')} value={money(g.deliveryFeeOre)} />}
      {!!g.serviceFeeOre && <Split name={t('Servicegebyr', 'Service fee')} value={money(g.serviceFeeOre)} />}
      <Split name={t('I alt', 'Total')} value={money(g.totalOre)} b />
      <Saving lines={g.lines} />
      {vat > 0 && (
        <T size={12} color={C.muted}>
          {t('Heraf moms ', 'Incl. VAT ')}
          {money(vat)}
        </T>
      )}
      {/* Reading the cart already took the notice about a changed price, so it comes from there. */}
      <Issues
        issues={[...g.issues.filter((i) => i.code !== 'PRICE_CHANGED'), ...(cart?.issues.filter((i) => i.code === 'PRICE_CHANGED') ?? [])]}
      />
      {g.issues.some((i) => i.code === 'BELOW_MIN_ORDER') && (
        <Btn
          alt
          title={t('Tilføj for ', 'Add ') + money(g.issues.find((i) => i.missingOre)?.missingOre ?? 0) + t(' mere', ' more')}
          on={() => g.restaurant.slug && router.push({ pathname: '/restaurant', params: { slug: g.restaurant.slug } })}
        />
      )}
    </Card>
  );
}
/** "As soon as possible", two quick times and every bookable time of the next days. */
function Time({ group: g, title, changed }: { group: CartGroup; title: string; changed: () => Promise<void> }) {
  const { t, lang } = useApp(),
    act = useAction(),
    [open, setOpen] = useState(false),
    [date, setDate] = useState('');
  const id = g.restaurant.id;
  const slots = useResource(
    async () =>
      (
        await api.GET('/api/v1/cart/restaurants/{restaurantId}/slots', {
          params: { path: { restaurantId: id }, query: { fulfilment: g.fulfilment } },
        })
      ).data!.items,
    ['slots', id, g.fulfilment].join('/'),
  );
  const { days, quick } = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const s of slots.data ?? []) map.set(dayKey(s), [...(map.get(dayKey(s)) ?? []), s]);
    const today = map.get(dayKey(new Date())) ?? [];
    return { days: map, quick: today.filter((s) => /:(00|30):/.test(s)).slice(1, 3) };
  }, [slots.data]);
  const pick = (scheduledFor: string | null) =>
    void act.run(async () => {
      if (scheduledFor !== g.scheduledFor) {
        const { data } = await api.PUT('/api/v1/cart/restaurants/{restaurantId}/prefs', {
          params: { path: { restaurantId: id } },
          body: { fulfilment: g.fulfilment, scheduledFor, note: g.note },
        });
        // Another time can have another price; the answer to this change is the one that says so.
        seenCart(data!);
        await changed();
      }
      setOpen(false);
    });
  const label = (s: string) => (dayKey(s) === dayKey(new Date()) ? '' : day(s, lang) + ' ') + clock(s, lang),
    chips = [...new Set([...(g.scheduledFor ? [new Date(g.scheduledFor).toISOString()] : []), ...quick])].sort(),
    current = days.has(date) ? date : [...days.keys()][0];
  return (
    <View style={{ gap: 10 }}>
      <Row>
        <Clock size={18} color={C.accent} />
        <T b>{title}</T>
      </Row>
      <Row style={{ flexWrap: 'wrap', opacity: act.busy ? 0.5 : 1 }}>
        <Chip label={t('Hurtigst muligt', 'As soon as possible')} active={!g.scheduledFor} on={() => pick(null)} />
        {chips.map((s) => (
          <Chip
            key={s}
            label={label(s)}
            active={!!g.scheduledFor && Date.parse(g.scheduledFor) === Date.parse(s)}
            on={() => pick(s)}
          />
        ))}
        {!!slots.data?.length && (
          <Chip label={t('Andet tidspunkt', 'Another time')} active={false} on={() => setOpen(!open)} />
        )}
      </Row>
      {open && current && (
        <View style={{ gap: 10, backgroundColor: C.soft, borderRadius: 16, padding: 10 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {[...days.keys()].map((d) => (
              <Chip key={d} label={day(days.get(d)![0], lang)} active={d === current} on={() => setDate(d)} />
            ))}
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {days.get(current)!.map((s) => (
              <Chip key={s} label={clock(s, lang)} active={g.scheduledFor === s} on={() => pick(s)} />
            ))}
          </ScrollView>
        </View>
      )}
      <ErrorText error={act.error} />
    </View>
  );
}
