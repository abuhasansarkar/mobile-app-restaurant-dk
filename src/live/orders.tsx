import { useEffect, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowRight, Check, CreditCard, MessageCircle, Navigation, Phone, ShoppingBag } from 'lucide-react-native';
import { api, useGuest, useSession } from '../api/client';
import { guestOrders } from '../api/attempt';
import { useAction, useResource } from '../api/hooks';
import { useLive } from '../api/realtime';
import { canCancel, chatVisible, isDone, isFinal, METHOD, PAYMENT_STATUS, statusText, timeline } from '../logic/orders';
import { isOnline } from '../logic/payment';
import { clock, dateTime, day, eta } from '../logic/time';
import { useApp } from '../store';
import { Btn, C, Card, Choice, go, Head, Page, Pic, Row, Split, T, Tag, Tap } from '../ui';
import { useCover, type Shop } from './cards';
import { addressLine, Confirm, EmptyLabel, ErrorText, ForName, lineDetails, nameOf, Notice, openOrder, Result, SignIn, Skeleton } from './common';
import { PinMap } from './map';
import { LineOffer, Saving } from './offer';

export const readCheckout = async (checkoutId: string) =>
  (await api.GET('/api/v1/checkouts/{checkoutId}', { params: { path: { checkoutId } } })).data!;
export type Checkout = Awaited<ReturnType<typeof readCheckout>>;
export type Order = Checkout['orders'][number];

const covers = new Map<string, Pick<Shop, 'cover' | 'cuisines'>>();
/** Orders carry no photo; the restaurant's page does. */
export function ShopPhoto({ slug, size }: { slug: string | null; size: number }) {
  const coverFor = useCover(),
    [shop, set] = useState(covers.get(slug ?? ''));
  useEffect(() => {
    if (!slug || covers.has(slug)) return;
    let live = true;
    api.GET('/api/v1/restaurants/{slug}', { params: { path: { slug } } }).then(
      (r) => {
        covers.set(slug, r.data!);
        if (live) set(r.data!);
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [slug]);
  return <Pic src={coverFor(shop, 'thumb')} h={size} w={size} />;
}
export function Orders() {
  const { t, lang, money } = useApp(),
    user = useSession(),
    guest = useGuest(),
    more = useAction();
  const state = useResource(async () => {
    if (user) return (await api.GET('/api/v1/me/orders')).data!;
    const found = guest ? await Promise.all((await guestOrders()).map((id) => readCheckout(id).catch(() => null))) : [];
    return { items: found.filter((c) => c !== null), nextCursor: null };
  }, 'orders');
  useLive(['notification.created', 'order.updated'], () => void state.reload(true));
  return (
    <Page tab="/orders" refresh={() => state.reload(true)}>
      <T b size={28}>
        {t('Ordrer', 'Orders')}
      </T>
      {!user && !guest ? (
        <SignIn text={t('Se dine ordrer, og bestil igen med ét tryk.', 'See your orders and reorder with one tap.')} />
      ) : (
        <Result state={state} loading={<Skeleton h={130} rows={3} />}>
          {(d) => (
            <>
              {d.items.map((c) => (
                <Tap key={c.id} on={() => openOrder(c.id)}>
                  <Card>
                    <Split
                      b
                      name={c.orders.length === 1 ? '#' + c.orders[0].orderNumber : t(`${c.orders.length} ordrer`, `${c.orders.length} orders`)}
                      value={money(c.totalOre)}
                    />
                    <T size={13} color={C.muted}>
                      {dateTime(c.createdAt, lang)}
                    </T>
                    {c.orders.map((o) => (
                      <Row key={o.id}>
                        <ShopPhoto slug={o.restaurant.slug} size={54} />
                        <View style={{ flex: 1 }}>
                          <T b>{o.restaurant.name}</T>
                          <T color={isFinal(o.status) && !isDone(o.status) ? C.red : C.accent} size={14}>
                            {t(...statusText(o))}
                          </T>
                        </View>
                        <ArrowRight size={19} color={C.muted} />
                      </Row>
                    ))}
                  </Card>
                </Tap>
              ))}
              {!d.items.length && (
                <EmptyLabel
                  title={t('Ingen ordrer endnu', 'No orders yet')}
                  text={t('Din første ordre dukker op her.', 'Your first order will show up here.')}
                  action={t('Find mad', 'Find food')}
                  on={() => go('/', undefined, true)}
                />
              )}
              <ErrorText error={more.error} />
              {d.nextCursor && (
                <Btn
                  alt
                  busy={more.busy}
                  title={t('Vis flere', 'Show more')}
                  on={() =>
                    void more.run(async () => {
                      const page = (await api.GET('/api/v1/me/orders', { params: { query: { cursor: d.nextCursor! } } })).data!;
                      state.mutate({ items: [...d.items, ...page.items], nextCursor: page.nextCursor });
                    })
                  }
                />
              )}
              {!user && (
                <Btn alt title={t('Log ind for at se alle ordrer', 'Sign in to see all orders')} on={() => go('/login')} />
              )}
            </>
          )}
        </Result>
      )}
    </Page>
  );
}
/** Confirmation and live tracking (designs 06 and 21). */
export function Tracking() {
  const { id = '' } = useLocalSearchParams<{ id: string }>(),
    { t, lang } = useApp(),
    user = useSession(),
    guest = useGuest(),
    state = useResource(() => readCheckout(id), 'checkout-view/' + id, 30000);
  const c = state.data;
  const active = !c || c.orders.some((o) => !isFinal(o.status) || chatVisible(o));
  useLive(['order.updated', 'order.message'], () => void state.reload(true), 'checkout:' + id, active);
  const status = (state.error as { status?: number } | undefined)?.status;
  if (!c && (status === 404 || status === 401 || (!user && !guest)))
    return (
      <Page>
        <Head title={t('Din ordre', 'Your order')} on={() => go('/orders', undefined, true)} />
        {user ? (
          <EmptyLabel
            title={t('Ordren findes ikke', 'Order not found')}
            text={t('Log ind med den konto, du bestilte med.', 'Sign in with the account you ordered with.')}
            action={t('Mine ordrer', 'My orders')}
            on={() => go('/orders', undefined, true)}
          />
        ) : (
          <SignIn text={t('Log ind med den konto, du bestilte med.', 'Sign in with the account you ordered with.')} />
        )}
      </Page>
    );
  return (
    <Page refresh={() => state.reload(true)}>
      <Head
        title={c ? (c.orders.length === 1 ? '#' + c.orders[0].orderNumber : t('Dine ordrer', 'Your orders')) : t('Din ordre', 'Your order')}
        on={() => go('/orders', undefined, true)}
      />
      <Result
        state={state}
        loading={
          <>
            <Skeleton h={420} />
            <Skeleton h={52} rows={2} />
          </>
        }
      >
        {(checkout) => (
          <>
            {checkout.orders.some((o) => o.status === 'awaiting_payment') && (
              <Btn
                icon={CreditCard}
                title={t('Fortsæt betaling', 'Resume payment')}
                on={() => router.push({ pathname: '/payment', params: { id } })}
              />
            )}
            {checkout.orders.map((o) => (
              <OrderCard key={o.id} order={o} many={checkout.orders.length > 1} checkoutId={checkout.id} changed={() => state.reload(true)} />
            ))}
            {!user && (
              <Notice text={t('Opret en konto for at gemme dine oplysninger til næste gang.', 'Create an account to save your details for next time.')}>
                <Btn alt title={t('Opret konto', 'Create account')} on={() => go('/register')} />
              </Notice>
            )}
            <T size={13} color={C.muted}>
              {t('Bestilt ', 'Ordered ')}
              {dateTime(checkout.createdAt, lang)}
            </T>
          </>
        )}
      </Result>
    </Page>
  );
}
function OrderCard({ order: o, many, checkoutId, changed }: { order: Order; many: boolean; checkoutId: string; changed: () => Promise<void> }) {
  const { t, lang, money } = useApp(),
    user = useSession(),
    act = useAction(),
    [asking, ask] = useState(false);
  const pickup = o.fulfilment === 'pickup',
    { steps, index } = timeline(o),
    final = isFinal(o.status),
    a = o.restaurant.address,
    street = a.street ? `${a.street}, ${a.postcode ?? ''} ${a.city ?? ''}`.trim() : null,
    when = o.scheduledFor ? day(o.scheduledFor, lang) + ' ' + clock(o.scheduledFor, lang) : eta(o.createdAt, o.etaMin, o.etaMax, lang);
  return (
    <>
      <Card>
        <Row>
          <ShopPhoto slug={o.restaurant.slug} size={60} />
          <View style={{ flex: 1 }}>
            <T b size={17}>
              {o.restaurant.name}
              {many ? ' · #' + o.orderNumber : ''}
            </T>
            <T size={14} color={C.muted}>
              {pickup ? street : o.address && addressLine(o.address)}
            </T>
          </View>
        </Row>
        <View accessibilityLiveRegion="polite">
          <T size={23} b color={final && !isDone(o.status) ? C.red : C.ink}>
            {t(...statusText(o))}
          </T>
        </View>
        {o.status === 'out_for_delivery' && !pickup && <DriverMap order={o} />}
        {index >= 0 && (
          <>
            {!final && index < 3 && when ? (
              <Tag ok text={(o.scheduledFor ? t('Planlagt til ', 'Scheduled for ') : t('Forventet ', 'Expected ')) + when} />
            ) : null}
            {steps.map((s, i) => (
              <Row key={s[0]}>
                <View
                  style={{
                    backgroundColor: i <= index ? C.green : C.soft,
                    width: 25,
                    height: 25,
                    borderRadius: 15,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {i <= index && <Check size={15} color="white" />}
                </View>
                <T b={i === index} color={i === index ? C.ink : C.muted}>
                  {t(...s)}
                </T>
              </Row>
            ))}
          </>
        )}
        {o.deliveryPin && !final && o.status !== 'awaiting_payment' ? (
          <View accessible style={{ backgroundColor: '#fff3ea', borderRadius: 14, padding: 14, gap: 4 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T b style={{ flex: 1 }}>
                {t('Din kode til buddet', 'Your code for the courier')}
              </T>
              <T b size={30} style={{ letterSpacing: 6, flexShrink: 0 }}>
                {o.deliveryPin}
              </T>
            </Row>
            <T size={13} color={C.muted}>
              {t(
                'Vis eller sig koden, når du har fået maden. Giv den ikke til andre.',
                'Show or say the code once you have your food. Don’t give it to anyone else.',
              )}
            </T>
          </View>
        ) : null}
        {o.minAge && !final ? (
          <Notice text={t(`Aldersgrænse ${o.minAge} år. Vis gyldigt ID, når du får maden.`, `Age limit ${o.minAge}. Show valid ID when you receive the food.`)} />
        ) : null}
        <Changes order={o} />
        {chatVisible(o) && (
          <Btn
            alt={!o.unreadMessages}
            icon={MessageCircle}
            title={t('Skriv til restauranten', 'Message the restaurant') + (o.unreadMessages ? ` · ${o.unreadMessages} ${t('nye', 'new')}` : '')}
            on={() => router.push({ pathname: '/chat', params: { id: checkoutId, order: o.id, name: o.restaurant.name } })}
          />
        )}
        {o.items.map((l) => {
          const details = lineDetails(l, lang);
          return (
            <View key={l.id}>
              <Split name={l.qty + ' × ' + nameOf(l, lang)} value={money(l.lineTotalOre)} />
              <LineOffer line={l} />
              <ForName name={l.forName} />
              {details ? (
                <T size={12} color={C.muted}>
                  {details}
                </T>
              ) : null}
            </View>
          );
        })}
        {!!o.discountOre && <Split name={t('Rabat', 'Discount')} value={'− ' + money(o.discountOre)} />}
        {!pickup && <Split name={t('Levering', 'Delivery')} value={money(o.deliveryFeeOre)} />}
        {!!o.serviceFeeOre && <Split name={t('Servicegebyr', 'Service fee')} value={money(o.serviceFeeOre)} />}
        <Split name={pickup ? t('I alt', 'Total') : t('I alt inkl. levering', 'Total with delivery')} value={money(o.totalOre)} b />
        <Saving lines={o.items} past />
        {o.payment && (
          <T size={14} color={C.muted}>
            {t(...METHOD[o.payment.method])} · {t(...(PAYMENT_STATUS[o.payment.status] ?? ['Afventer', 'Pending']))}
            {['unpaid', 'pending'].includes(o.payment.status) && !isOnline(o.payment.method) && !final
              ? ' · ' + money(o.payment.amountDueOre)
              : ''}
          </T>
        )}
        {!final && o.restaurant.phone && (
          <Choice
            link
            icon={Phone}
            title={t('Ring til restauranten', 'Call the restaurant')}
            on={() => void Linking.openURL('tel:' + o.restaurant.phone)}
          />
        )}
        {!final && pickup && street && (
          <Choice
            link
            icon={Navigation}
            title={t('Vis vej', 'Directions')}
            on={() =>
              void Linking.openURL(
                (Platform.OS === 'ios' ? 'https://maps.apple.com/?daddr=' : 'https://www.google.com/maps/dir/?api=1&destination=') +
                  encodeURIComponent(street),
              )
            }
          />
        )}
      </Card>
      <ErrorText error={act.error} />
      {canCancel(o.status) &&
        (asking ? (
          <Confirm
            title={t('Annuller ordren?', 'Cancel the order?')}
            text={t(
              'Restauranten har ikke accepteret den endnu, så det er gratis.',
              'The restaurant hasn’t accepted it yet, so it’s free of charge.',
            )}
            action={t('Annuller ordre', 'Cancel order')}
            busy={act.busy}
            cancel={() => ask(false)}
            on={() =>
              void act.run(async () => {
                try {
                  await api.POST('/api/v1/orders/{orderId}/cancel', { params: { path: { orderId: o.id } }, body: {} });
                } finally {
                  ask(false);
                  await changed();
                }
              })
            }
          />
        ) : (
          <Btn alt title={t('Annuller ordre', 'Cancel order')} on={() => ask(true)} />
        ))}
      {user && (final || o.status === 'picked_up') && (
        <Btn
          title={t('Bestil igen', 'Reorder')}
          icon={ShoppingBag}
          busy={act.busy}
          on={() =>
            void act.run(async () => {
              const { data } = await api.POST('/api/v1/orders/{orderId}/reorder', { params: { path: { orderId: o.id } } });
              const skipped = data?.reorder.skipped.length ?? 0;
              router.push({ pathname: '/cart', params: skipped ? { skipped: String(skipped) } : {} });
            })
          }
        />
      )}
      <Choice
        link
        title={t('Hjælp og anmeldelse', 'Help and review')}
        on={() => router.push({ pathname: '/support', params: { id: checkoutId, order: o.id } })}
      />
    </>
  );
}
/** F34: what the restaurant took off, lowered or replaced, and what the customer saves. */
function Changes({ order: o }: { order: Order }) {
  const { t, lang, money } = useApp();
  if (!o.changes.length) return null;
  const online = !!o.payment && isOnline(o.payment.method),
    saved = o.changes.reduce((n, c) => n + (online ? c.refundOre : c.amountOre), 0);
  return (
    <Notice title={t('Restauranten har ændret din ordre', 'The restaurant changed your order')}>
      {o.changes.flatMap((c) =>
        c.lines.map((l, i) => {
          const item = nameOf(l, lang);
          return (
            <T key={c.id + i} size={14}>
              {l.kind === 'replaced' && l.replacement
                ? t(`${item} er byttet til ${nameOf(l.replacement, lang)}`, `${item} was replaced by ${nameOf(l.replacement, lang)}`)
                : l.kind === 'reduced'
                  ? t(`${item}: ${l.qtyAfter} i stedet for ${l.qtyBefore}`, `${item}: ${l.qtyAfter} instead of ${l.qtyBefore}`)
                  : t(`${item} er fjernet`, `${item} was removed`)}
            </T>
          );
        }),
      )}
      {saved > 0 && (
        <T b size={14}>
          {online
            ? t(`${money(saved)} føres tilbage til dit kort.`, `${money(saved)} goes back to your card.`)
            : t(`Du betaler ${money(saved)} mindre.`, `You pay ${money(saved)} less.`)}
        </T>
      )}
    </Notice>
  );
}
/** Shown only while the driver shares a fresh position; an old one disappears after 90 seconds. */
function DriverMap({ order }: { order: Order }) {
  const { t, lang } = useApp();
  const state = useResource(
    async () => (await api.GET('/api/v1/orders/{orderId}/tracking', { params: { path: { orderId: order.id } } })).data!,
    'position/' + order.id,
    15000,
  );
  const [now, tick] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 10000);
    return () => clearInterval(timer);
  }, []);
  const p = state.error ? null : state.data?.position;
  if (!p || now - Date.parse(p.at) > 90_000)
    return (
      <T size={14} color={C.muted}>
        {!state.error && state.data?.lastUpdate
          ? t('Buddets position blev sidst opdateret kl. ', 'The driver’s position was last updated at ') + clock(state.data.lastUpdate, lang)
          : t('Buddet er på vej til dig.', 'Your driver is on the way.')}
      </T>
    );
  const home = order.address?.location;
  return (
    <View style={{ gap: 6 }}>
      <PinMap
        label={t('Kort', 'Map')}
        pins={[
          { kind: 'driver', lat: p.lat, lng: p.lng, label: t('buddet', 'the driver') },
          ...(home ? [{ kind: 'home' as const, ...home, label: t('din adresse', 'your address') }] : []),
        ]}
      />
      <T size={13} color={C.muted}>
        {t('Opdateret kl. ', 'Updated at ')}
        {clock(p.at, lang)}
        {state.data?.eta ? t(' · Fremme ca. ', ' · Arrives around ') + clock(state.data.eta, lang) : ''}
      </T>
    </View>
  );
}
