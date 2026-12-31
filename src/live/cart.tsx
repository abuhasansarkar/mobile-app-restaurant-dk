import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowRight, MapPin } from 'lucide-react-native';
import { seenCart } from '../api/cart';
import { api, ApiError, mergeCart, message, useSession } from '../api/client';
import { GROUP_POLL } from '../api/group';
import { useAction, useResource } from '../api/hooks';
import { Mode } from '../discovery';
import { cartOfferEnd } from '../logic/offers';
import { useApp } from '../store';
import { Btn, C, Card, Choice, Field, go, Head, Page, Pic, Qty, Row, Split, T, Tag } from '../ui';
import {
  addressLine,
  cartKey,
  EmptyLabel,
  ErrorText,
  ForName,
  lineDetails,
  nameOf,
  Notice,
  readCart,
  Result,
  Skeleton,
  type Cart as CartData,
  type CartGroup,
} from './common';
import { GroupChoice, type HostGroup } from './group';
import { LineOffer, Saving } from './offer';
import { RewardPick } from './rewards';

type Issue = Pick<CartGroup['issues'][number], 'blocking' | 'reason' | 'offer' | 'unitPriceOre'> & { code: string };
const ISSUES: Record<string, [string, string]> = {
  RESTAURANT_UNAVAILABLE: ['Restauranten tager ikke imod ordrer.', 'The restaurant isn’t taking orders.'],
  RESTAURANT_CLOSED: ['Restauranten er lukket nu. Vælg et senere tidspunkt i kassen.', 'The restaurant is closed now. Choose a later time at checkout.'],
  RESTAURANT_PAUSED: ['Restauranten holder pause. Vælg et senere tidspunkt i kassen.', 'The restaurant is paused. Choose a later time at checkout.'],
  DELIVERY_UNAVAILABLE: ['Levering er ikke mulig lige nu.', 'Delivery isn’t available right now.'],
  PICKUP_UNAVAILABLE: ['Afhentning er ikke mulig lige nu.', 'Pickup isn’t available right now.'],
  ADDRESS_REQUIRED: ['Vælg en leveringsadresse.', 'Choose a delivery address.'],
  OUTSIDE_DELIVERY_ZONE: ['Restauranten leverer ikke til din adresse.', 'The restaurant doesn’t deliver to your address.'],
  BELOW_MIN_ORDER: ['Minimumsordren er ikke nået.', 'The minimum order isn’t reached.'],
  SLOT_UNAVAILABLE: ['Det valgte tidspunkt er ikke længere ledigt.', 'The chosen time is no longer available.'],
  ITEM_UNAVAILABLE: ['En vare er udsolgt. Fjern den for at fortsætte.', 'An item is sold out. Remove it to continue.'],
  MODIFIER_INVALID: ['Et tilvalg findes ikke længere. Fjern varen, og læg den i igen.', 'An option no longer exists. Remove the item and add it again.'],
  PRICE_CHANGED: ['En pris er ændret, siden du lagde varen i kurven.', 'A price changed since you added the item.'],
};
export function Issues({ issues }: { issues: Issue[] }) {
  const { t, lang, money } = useApp();
  const text = (i: Issue) => {
    if (i.reason === 'OFFER_ENDED' && i.offer && i.unitPriceOre)
      return (
        t(`Tilbuddet ${nameOf(i.offer, lang)} er slut. Ny pris: `, `The offer ${nameOf(i.offer, lang)} is over. New price: `) +
        money(i.unitPriceOre)
      );
    return t(...(ISSUES[i.code] ?? ['Noget kan ikke bestilles lige nu.', 'Something can’t be ordered right now.']));
  };
  const texts = issues
    // The missing amount has its own button.
    .filter((i) => i.code !== 'BELOW_MIN_ORDER')
    .map((i) => ({ text: text(i), bad: i.blocking }));
  return (
    <>
      {texts
        .filter((i, n) => texts.findIndex((x) => x.text === i.text) === n)
        .map((i) => (
          <Notice key={i.text} bad={i.bad} text={i.text} />
        ))}
    </>
  );
}
/** These are settled in checkout or by choosing an address, so they do not stop the cart. */
const LATER = ['ADDRESS_REQUIRED', 'RESTAURANT_CLOSED', 'RESTAURANT_PAUSED', 'SLOT_UNAVAILABLE'];

function CartCard({
  group: g,
  sharing,
  discount,
  busy,
  edit,
}: {
  group: CartGroup;
  sharing?: HostGroup;
  discount: number;
  busy: boolean;
  edit: (save: () => Promise<{ data?: unknown }>) => void;
}) {
  const { t, lang, money } = useApp(),
    pickup = g.fulfilment === 'pickup',
    missing = g.issues.find((i) => i.code === 'BELOW_MIN_ORDER')?.missingOre;
  return (
    <Card>
      <Row>
        <View style={{ flex: 1, gap: 3 }}>
          <T b size={18}>
            {g.restaurant.name}
          </T>
          {g.etaMin != null && (
            <T size={13} color={C.muted}>
              {g.etaMin}–{g.etaMax} min
            </T>
          )}
        </View>
        <Tag text={pickup ? t('Afhentning', 'Pickup') : t('Levering', 'Delivery')} />
      </Row>
      <Mode
        value={pickup}
        on={(next) =>
          next !== pickup &&
          edit(() =>
            api.PUT('/api/v1/cart/restaurants/{restaurantId}/prefs', {
              params: { path: { restaurantId: g.restaurant.id } },
              body: { fulfilment: next ? 'pickup' : 'delivery', note: g.note },
            }),
          )
        }
      />
      {g.lines.map((l) => {
        const details = lineDetails(l, lang),
          params = { path: { lineId: l.id } };
        return (
          <Row key={l.id} style={{ alignItems: 'flex-start', opacity: l.available ? 1 : 0.55 }}>
            {l.image ? <Pic src={{ uri: l.image.thumb.webp }} h={60} w={60} /> : null}
            <View style={{ flex: 1, gap: 6 }}>
              <Split name={nameOf(l, lang)} value={money(l.lineTotalOre)} />
              <LineOffer line={l} />
              <ForName name={l.forName} />
              {details ? (
                <T size={12} color={C.muted}>
                  {details}
                </T>
              ) : null}
              <Qty
                n={l.qty}
                disabled={busy}
                set={(qty) =>
                  edit(() =>
                    qty
                      ? api.PATCH('/api/v1/cart/items/{lineId}', { params, body: { qty } })
                      : api.DELETE('/api/v1/cart/items/{lineId}', { params }),
                  )
                }
              />
            </View>
          </Row>
        );
      })}
      {!pickup && <Split name={t('Levering', 'Delivery')} value={money(g.deliveryFeeOre)} />}
      {discount > 0 && <Split name={t('Rabat', 'Discount')} value={'− ' + money(discount)} />}
      <Split name={t('I alt', 'Total')} value={money(g.totalOre - discount)} b />
      <Saving lines={g.lines} />
      <Issues issues={g.issues} />
      {!!missing && (
        <Btn
          alt
          title={t('Tilføj for ', 'Add ') + money(missing) + t(' mere', ' more')}
          on={() =>
            g.restaurant.slug && router.push({ pathname: '/restaurant', params: { slug: g.restaurant.slug } })
          }
        />
      )}
      <GroupChoice restaurantId={g.restaurant.id} name={g.restaurant.name ?? ''} group={sharing} />
    </Card>
  );
}
/** Codes belong to one restaurant. The server tells which of the cart's restaurants takes it. */
const quoteWith = async (cart: CartData, codeFor: (id: string) => string | undefined) =>
  (
    await api.POST('/api/v1/checkouts/quote', {
      body: {
        groups: cart.groups.map((g) => ({
          restaurantId: g.restaurant.id,
          fulfilment: g.fulfilment,
          scheduledFor: g.scheduledFor,
          couponCode: codeFor(g.restaurant.id),
        })),
      },
    })
  ).data!.groups;
type Quoted = Awaited<ReturnType<typeof quoteWith>>;
function Coupon({ cart, applied }: { cart: CartData; applied: Quoted | undefined }) {
  const { t, money, coupons, setCoupons } = useApp(),
    [code, setCode] = useState(''),
    act = useAction();
  const active = cart.groups.filter((g) => coupons[g.restaurant.id]);
  return (
    <Card>
      {active.map((g) => {
        const result = applied?.find((q) => q.restaurant.id === g.restaurant.id);
        return (
          <View key={g.restaurant.id} style={{ gap: 4 }}>
            <Choice
              selected
              title={
                coupons[g.restaurant.id] +
                (result?.coupon ? ' · − ' + money(result.coupon.discountOre) : '') +
                t(' · Fjern', ' · Remove')
              }
              on={() => {
                const next = { ...coupons };
                delete next[g.restaurant.id];
                setCoupons(next);
              }}
            />
            {result?.coupon?.offersExcluded && (
              <T size={13} color={C.muted}>
                {t('Koden gælder ikke for retterne på tilbud.', 'The code doesn’t apply to the dishes on offer.')}
              </T>
            )}
            {result?.couponError && (
              <T size={13} color={C.red}>
                {message(new ApiError(result.couponError.code, 409), t)}
              </T>
            )}
          </View>
        );
      })}
      <RewardPick restaurants={cart.groups.map((g) => g.restaurant.id)} />
      {active.length < cart.groups.length && (
        <>
          <Field
            value={code}
            onChangeText={(v) => {
              setCode(v);
              act.clear();
            }}
            title={t('Rabatkode', 'Promo code')}
            placeholder={t('Indtast kode', 'Enter code')}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={40}
          />
          <ErrorText error={act.error} />
          <Btn
            alt
            busy={act.busy}
            disabled={!code.trim()}
            title={t('Brug kode', 'Apply code')}
            on={() =>
              void act.run(async () => {
                const wanted = code.trim().toUpperCase();
                const result = await quoteWith(cart, (id) => coupons[id] ?? wanted);
                const hit = result.filter((g) => !coupons[g.restaurant.id] && g.coupon);
                if (!hit.length) {
                  const errors = result.filter((g) => !coupons[g.restaurant.id]).map((g) => g.couponError?.code);
                  throw new ApiError(errors.find((e) => e && e !== 'COUPON_NOT_FOUND') ?? 'COUPON_NOT_FOUND', 409);
                }
                setCoupons({ ...coupons, ...Object.fromEntries(hit.map((g) => [g.restaurant.id, g.coupon!.code])) });
                setCode('');
              })
            }
          />
        </>
      )}
    </Card>
  );
}
export function Cart() {
  const { merge, skipped } = useLocalSearchParams<{ merge?: string; skipped?: string }>(),
    [sharing, setSharing] = useState(false),
    // While others add food to a group order, the cart changes by itself.
    state = useResource(readCart, cartKey, sharing ? GROUP_POLL : 0, cartOfferEnd),
    act = useAction(),
    session = useSession(),
    { t, money, setCuisine, coupons, setCoupons } = useApp();
  const cart = state.data;
  const shared = !!cart?.groupOrders.some((g) => g.status === 'open');
  if (shared !== sharing) setSharing(shared);
  const coded = !!cart?.groups.some((g) => coupons[g.restaurant.id]);
  const applied = useResource(
    async () => (cart && coded ? await quoteWith(cart, (id) => coupons[id]) : []),
    'coupon/' + JSON.stringify(coded && [coupons, cart?.groups.map((g) => [g.restaurant.id, g.fulfilment, g.totalOre])]),
  );
  // A code for a restaurant that left the cart must not come back with it later.
  const present = cart?.groups.map((g) => g.restaurant.id).join();
  useEffect(() => {
    if (present === undefined) return;
    const stale = Object.keys(coupons).filter((id) => !present.includes(id));
    if (stale.length) setCoupons(Object.fromEntries(Object.entries(coupons).filter(([id]) => !stale.includes(id))));
  }, [present, coupons, setCoupons]);
  const edit = (save: () => Promise<{ data?: unknown }>) =>
    void act.run(async () => {
      try {
        const { data } = await save();
        if (data && typeof data === 'object' && 'groups' in data) state.mutate(seenCart(data as CartData));
        else await state.reload(true);
      } catch (error) {
        await state.reload(true);
        throw error;
      }
    });
  if (cart && !cart.groups.length && merge !== 'retry')
    return (
      <Page>
        <Head title={t('Din kurv', 'Your cart')} />
        {skipped ? <Skipped /> : null}
        <EmptyLabel
          title={t('Din kurv er tom', 'Your cart is empty')}
          text={t('Se hvad der er i nærheden.', 'See what’s nearby.')}
          action={t('Find mad', 'Find food')}
          on={() => go('/', undefined, true)}
        />
        {cart.groupOrders.map((g) => (
          <Card key={g.restaurantId}>
            <GroupChoice restaurantId={g.restaurantId} name="" group={g} />
          </Card>
        ))}
      </Page>
    );
  const discount = (id: string) => applied.data?.find((q) => q.restaurant.id === id)?.discountOre ?? 0;
  const delivery = cart?.groups.some((g) => g.fulfilment === 'delivery'),
    needsAddress = delivery && !cart?.address,
    stopped = cart?.groups.some((g) => g.issues.some((i) => i.blocking && !LATER.includes(i.code)));
  return (
    <Page
      refresh={() => state.reload(true)}
      footer={
        cart?.groups.length ? (
          needsAddress ? (
            <Btn icon={MapPin} title={t('Vælg adresse', 'Choose address')} on={() => go('/address?exact=1')} />
          ) : (
            <Btn
              title={t('Gå til kassen', 'Checkout') + '   ·   ' + money(cart.totalOre - cart.groups.reduce((n, g) => n + discount(g.restaurant.id), 0))}
              icon={ArrowRight}
              disabled={act.busy || stopped}
              on={() => go('/checkout')}
            />
          )
        ) : undefined
      }
    >
      <Head title={t('Din kurv', 'Your cart')} />
      {session && merge === 'partial' ? <Skipped /> : null}
      {skipped ? <Skipped /> : null}
      {session && merge === 'retry' && (
        <Notice bad text={t('Din gæstekurv er ikke flyttet til din konto endnu.', 'Your guest cart hasn’t moved to your account yet.')}>
          <Btn
            alt
            title={t('Prøv igen', 'Retry')}
            busy={act.busy}
            on={() =>
              void act.run(async () => {
                const left = await mergeCart();
                router.setParams({ merge: left ? 'partial' : '' });
                await state.reload();
              })
            }
          />
        </Notice>
      )}
      <Result state={state} loading={<Skeleton h={250} rows={2} />}>
        {(c) => (
          <>
            <ErrorText error={act.error} />
            {c.groups.map((g) => (
              <CartCard key={g.restaurant.id} group={g} sharing={c.groupOrders.find((x) => x.restaurantId === g.restaurant.id)} discount={discount(g.restaurant.id)} busy={act.busy} edit={edit} />
            ))}
            {delivery && c.address && (
              <Card>
                <Choice link icon={MapPin} title={addressLine(c.address)} on={() => go('/address?exact=1')} />
              </Card>
            )}
            {c.groups.length > 0 && c.groups.length < 3 && (
              <Btn
                alt
                title={t('Tilføj fra et andet sted', 'Add from another place')}
                on={() => {
                  setCuisine('');
                  router.dismissTo('/');
                }}
              />
            )}
            {c.groups.length > 0 && <Coupon cart={c} applied={applied.data} />}
          </>
        )}
      </Result>
    </Page>
  );
}
function Skipped() {
  const { t } = useApp();
  return (
    <Notice
      text={t(
        'Nogle varer kan ikke bestilles længere og er ikke lagt i kurven.',
        'Some items can no longer be ordered and were not added.',
      )}
    />
  );
}
