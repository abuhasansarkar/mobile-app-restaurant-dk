import { useState } from 'react';
import { Linking, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Clock, Phone, Plus, Star, Users } from 'lucide-react-native';
import { currentArea } from '../api/area';
import { seenCart } from '../api/cart';
import { api, type Entity } from '../api/client';
import { addToGroup, type NewLine } from '../api/group';
import { useAction, useResource } from '../api/hooks';
import { useAgeBlocked } from '../api/status';
import { comboChoices, comboPrice, comboReady, initialPicks, setPick, slotCount } from '../logic/combo';
import { day } from '../logic/time';
import { useApp } from '../store';
import { back, Btn, C, Card, Chip, Choice, go, Head, IconBtn, Page, Pic, Qty, Row, T, Tag, Tap } from '../ui';
import { Favorite, Info, Rating, useCover, useKroner, useOpens } from './cards';
import { CartButton, EmptyLabel, ErrorText, nameOf, Notice, readCart, Result, Skeleton } from './common';
import { GroupChoice } from './group';
import { CENTER } from './home';
import { Before, DishOffer, OfferTag, useDishPrice } from './offer';
import { LoyaltyBanner, type Loyalty } from './rewards';

type Menu = Entity['PublicMenu'];
type Dish = Menu['categories'][number]['items'][number];
type Combo = NonNullable<Menu['combos']>[number];

async function loadShop(slug: string) {
  const { address, groupOrders } = await readCart();
  const area = address ? null : currentArea();
  const point = (address ?? area)?.location ?? CENTER;
  const [shop, menu] = await Promise.all([
    api.GET('/api/v1/restaurants/{slug}', { params: { path: { slug }, query: { lat: point.lat, lng: point.lng } } }),
    api.GET('/api/v1/restaurants/{slug}/menu', { params: { path: { slug } } }),
  ]);
  return {
    shop: shop.data!,
    loyalty: shop.data!.loyalty as Loyalty | null,
    menu: menu.data!,
    hasAddress: !!address,
    area,
    sharing: groupOrders.find((g) => g.restaurantId === shop.data!.id),
  };
}
/** The menu follows its prices: it is loaded again when an offer starts or ends. */
const useShop = (slug: string) => useResource(() => loadShop(slug), 'shop/' + slug, 0, (data) => data.menu.nextPriceChangeAt);
const description = (d: { descriptionDa: string | null; descriptionEn: string | null }, en: number) =>
  (en && d.descriptionEn) || d.descriptionDa || '';

function Overlay({ cover, id }: { cover: ReturnType<ReturnType<typeof useCover>>; id?: string }) {
  const { t } = useApp();
  return (
    <View>
      <Pic src={cover} h={210} r={22} />
      <Row style={{ position: 'absolute', top: 12, left: 12, right: 12, justifyContent: 'space-between' }}>
        <IconBtn icon={ArrowLeft} label={t('Tilbage', 'Back')} on={() => back()} />
        {id ? <Favorite id={id} /> : null}
      </Row>
    </View>
  );
}
function DishCard({
  name,
  text,
  price,
  image,
  off,
  minAge,
  offer,
  before,
  when,
  on,
}: {
  name: string;
  text: string;
  price: string;
  /** F42: the offer that runs now, the price it replaces when that may be shown, and until or from when. */
  offer?: { nameDa: string; nameEn: string | null };
  before?: number | null;
  when?: string;
  image?: string;
  off?: string;
  minAge?: number | null;
  on: () => void;
}) {
  const { t, lang, money } = useApp();
  const said = [
    name,
    minAge && t(`aldersgrænse ${minAge} år`, `age limit ${minAge}`),
    text,
    offer && nameOf(offer, lang),
    price,
    before && t('før ', 'before ') + money(before),
    when,
    off,
  ];
  const plus = (
    <View
      style={{
        backgroundColor: image ? C.white : C.peach,
        padding: 6,
        borderRadius: 20,
        ...(image ? ({ position: 'absolute', right: 5, bottom: 5 } as const) : {}),
      }}
    >
      <Plus size={20} color={C.accent} />
    </View>
  );
  return (
    <Tap on={on} disabled={!!off} label={said.filter(Boolean).join(', ')}>
      <Card>
        <Row>
          <View style={{ flex: 1, gap: 6 }}>
            <T size={17} b>
              {name}
            </T>
            {minAge ? <Tag text={minAge + '+'} /> : null}
            {text ? (
              <T size={13} color={C.muted} lines={3}>
                {text}
              </T>
            ) : null}
            {offer ? <OfferTag offer={offer} /> : null}
            <Row style={{ alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
              <T b color={offer ? C.red : C.accent}>
                {price}
              </T>
              {before ? <Before ore={before} /> : null}
            </Row>
            {when ? (
              <T size={13} color={offer ? C.red : C.muted}>
                {when}
              </T>
            ) : null}
            {off ? (
              <T size={13} color={C.red}>
                {off}
              </T>
            ) : null}
          </View>
          {image ? (
            <View>
              <Pic src={{ uri: image }} h={102} w={96} />
              {plus}
            </View>
          ) : (
            plus
          )}
        </Row>
      </Card>
    </Tap>
  );
}
export function Restaurant() {
  // With `group` the food goes to someone else's group order instead of the own cart.
  const { slug = '', group } = useLocalSearchParams<{ slug: string; group?: string }>(),
    blocked = useAgeBlocked(),
    { t, lang, money, pickup, setMode } = useApp(),
    kr = useKroner(),
    opens = useOpens(),
    coverFor = useCover(),
    priceOf = useDishPrice(),
    [section, setSection] = useState('');
  const state = useShop(slug);
  const missing = !!state.error && !state.data && (state.error as { status?: number }).status === 404;
  return (
    <Page
      footer={
        group ? (
          <Btn icon={Users} title={t('Til fællesordren', 'To the group order')} on={() => router.dismissTo({ pathname: '/group', params: { token: group } })} />
        ) : (
          <CartButton />
        )
      }
      refresh={() => state.reload(true)}>
      {missing ? (
        <>
          <Head title={t('Restaurant', 'Restaurant')} />
          <EmptyLabel
            title={t('Restauranten findes ikke', 'Restaurant not found')}
            text={t('Den er måske lukket eller flyttet.', 'It may have closed or moved.')}
            action={t('Find mad', 'Find food')}
            on={() => go('/', undefined, true)}
          />
        </>
      ) : (
        <Result
          state={state}
          loading={
            <>
              <Skeleton h={210} />
              <Skeleton h={110} rows={3} />
            </>
          }
        >
          {({ shop, loyalty, menu, hasAddress, area, sharing }) => {
            const now = pickup ? shop.status.pickup : shop.status.delivery,
              open = !!now?.open && shop.status.state === 'open',
              d = shop.eligibility?.delivery,
              p = shop.eligibility?.pickup,
              offered = pickup ? shop.pickupEnabled : shop.deliveryEnabled,
              outside = !pickup && (hasAddress || !!area) && d?.reason === 'OUT_OF_AREA';
            const dish = (item: Dish) => (
              <DishCard
                key={item.id}
                name={nameOf(item, lang)}
                text={description(item, lang)}
                {...priceOf(item)}
                image={item.image?.card.webp}
                minAge={item.minAge}
                off={
                  blocked(item.minAge)
                    ? t('Kan kun købes i restauranten', 'Only sold in the restaurant')
                    : group || (pickup ? item.pickupAllowed : item.deliveryAllowed)
                    ? undefined
                    : pickup
                      ? t('Kan ikke afhentes', 'Not available for pickup')
                      : t('Kan ikke leveres', 'Not available for delivery')
                }
                on={() => router.push({ pathname: '/item', params: { slug, id: item.id, ...(group ? { group } : {}) } })}
              />
            );
            const every = menu.categories.flatMap((c) => c.items).filter((i, n, all) => all.findIndex((x) => x.id === i.id) === n),
              popular = every.filter((i) => menu.popular?.includes(i.id)),
              // With the whole menu on offer, only the first dishes are shown on top.
              offers = every.filter((i) => i.offer).slice(0, 8);
            const combos = menu.combos ?? [];
            const names = [
              ...(combos.length ? [{ id: 'combos', label: t('Menuer', 'Meal deals') }] : []),
              ...menu.categories.map((c) => ({ id: c.id, label: nameOf(c, lang) })),
            ];
            const show = (id: string) => !section || section === id || !names.some((n) => n.id === section);
            return (
              <>
                <Overlay cover={coverFor(shop)} id={shop.id} />
                <Row>
                  <T size={26} b style={{ flex: 1 }}>
                    {shop.name}
                  </T>
                  <Rating value={shop.rating} />
                </Row>
                <Info
                  etaMin={(pickup ? p?.etaMin : d?.etaMin) ?? null}
                  etaMax={(pickup ? p?.etaMax : d?.etaMax) ?? null}
                  fee={d?.ok ? d.deliveryFeeOre : null}
                  pickup={pickup}
                  style={shop.cuisines.map((c) => nameOf(c, lang)).join(', ')}
                />
                <Row>
                  <Tag
                    text={
                      open
                        ? t('Åben', 'Open')
                        : shop.status.state === 'paused'
                          ? t('Holder pause', 'Paused')
                          : opens(now?.nextOpenAt ?? shop.status.nextOpenAt)
                    }
                    ok={open}
                  />
                  <T size={13} color={C.muted}>
                    {[
                      shop.address?.street,
                      !pickup && d?.ok && !!d.minOrderOre && 'Min. ' + kr(d.minOrderOre),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </T>
                </Row>
                {!group && loyalty && <LoyaltyBanner loyalty={loyalty} />}
                {!group && offered && <GroupChoice restaurantId={shop.id} name={shop.name} group={sharing} />}
                {!group && (!offered || outside) && (
                  <Notice
                    text={
                      !offered
                        ? pickup
                          ? t('Restauranten tilbyder ikke afhentning.', 'This restaurant doesn’t offer pickup.')
                          : t('Restauranten leverer ikke.', 'This restaurant doesn’t deliver.')
                        : area
                          ? t(
                              `Restauranten leverer ikke til midten af ${area.text}. Vælg din adresse for at se, om de leverer til dig.`,
                              `The restaurant doesn’t deliver to the middle of ${area.text}. Choose your address to see if they deliver to you.`,
                            )
                          : t('Restauranten leverer ikke til din adresse.', 'The restaurant doesn’t deliver to your address.')
                    }
                  >
                    {offered && area && (
                      <Btn alt title={t('Vælg adresse', 'Choose address')} on={() => go('/address?exact=1')} />
                    )}
                    {(pickup ? shop.deliveryEnabled : shop.pickupEnabled) && (
                      <Btn
                        alt
                        title={pickup ? t('Vælg levering', 'Choose delivery') : t('Vælg afhentning', 'Choose pickup')}
                        on={() => setMode(!pickup)}
                      />
                    )}
                  </Notice>
                )}
                {!group && offered && !outside && !open && !!(now?.nextOpenAt ?? shop.status.nextOpenAt) && (
                  <Notice
                    text={t(
                      'Du kan bestille nu og vælge et senere tidspunkt i kassen.',
                      'You can order now and choose a later time at checkout.',
                    )}
                  />
                )}
                {names.length > 1 && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={{ marginHorizontal: -18, flexGrow: 0 }}
                    contentContainerStyle={{ gap: 8, paddingHorizontal: 18 }}
                  >
                    <Chip label={t('Alle', 'All')} active={!section} on={() => setSection('')} />
                    {names.map((n) => (
                      <Chip key={n.id} label={n.label} active={section === n.id} on={() => setSection(n.id)} />
                    ))}
                  </ScrollView>
                )}
                {!section && offers.length > 0 && (
                  <>
                    <T size={22} b>
                      {t('Tilbud lige nu', 'Offers right now')}
                    </T>
                    {offers.map(dish)}
                  </>
                )}
                {!section && popular.length > 0 && (
                  <>
                    <T size={22} b>
                      {t('Populære retter', 'Popular picks')}
                    </T>
                    {popular.map(dish)}
                  </>
                )}
                {combos.length > 0 && show('combos') && (
                  <>
                    <T size={22} b>
                      {t('Menuer', 'Meal deals')}
                    </T>
                    {combos.map((c) => (
                      <DishCard
                        key={c.id}
                        name={nameOf(c, lang)}
                        text={description(c, lang) || c.slots.map((s) => nameOf(s, lang)).join(' + ')}
                        price={
                          (c.slots.some((s) => s.choices.some((x) => x.supplementOre > 0)) ? t('Fra ', 'From ') : '') +
                          money(c.fromPriceOre)
                        }
                        image={c.image?.card.webp}
                        minAge={c.minAge}
                        off={blocked(c.minAge) ? t('Kan kun købes i restauranten', 'Only sold in the restaurant') : undefined}
                        on={() => router.push({ pathname: '/item', params: { slug, combo: c.id, ...(group ? { group } : {}) } })}
                      />
                    ))}
                  </>
                )}
                {menu.categories
                  .filter((c) => show(c.id))
                  .map((c) => (
                    <View key={c.id} style={{ gap: 16 }}>
                      <View style={{ gap: 3 }}>
                        <T size={22} b>
                          {nameOf(c, lang)}
                        </T>
                        {description(c, lang) ? (
                          <T size={13} color={C.muted}>
                            {description(c, lang)}
                          </T>
                        ) : null}
                      </View>
                      {c.items.map(dish)}
                    </View>
                  ))}
                {!menu.categories.length && !combos.length && (
                  <EmptyLabel text={t('Menukortet er tomt lige nu.', 'The menu is empty right now.')} />
                )}
                {menu.notice && (
                  <T size={13} color={C.muted}>
                    {lang ? menu.notice.en : menu.notice.da}
                  </T>
                )}
                <About shop={shop} />
              </>
            );
          }}
        </Result>
      )}
    </Page>
  );
}
function About({ shop }: { shop: Entity['PublicRestaurant'] }) {
  const { t, lang } = useApp(),
    [hours, setHours] = useState(false),
    [reviews, setReviews] = useState<Entity['Review'][] | null>(null),
    act = useAction();
  const days = lang ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør', 'Søn'];
  const service = { all: '', delivery: t(' (levering)', ' (delivery)'), pickup: t(' (afhentning)', ' (pickup)') };
  const about = description(shop, lang);
  return (
    <Card>
      <T b size={18}>
        {t('Om stedet', 'About')}
      </T>
      {about ? <T color={C.muted}>{about}</T> : null}
      {shop.address ? (
        <T size={14}>
          {shop.address.street}, {shop.address.postcode} {shop.address.city}
        </T>
      ) : null}
      {shop.phone ? (
        <Choice
          link
          icon={Phone}
          title={t('Ring til restauranten', 'Call the restaurant')}
          on={() => void Linking.openURL('tel:' + shop.phone)}
        />
      ) : null}
      {shop.openingHours.length > 0 && (
        <Choice link icon={Clock} title={t('Åbningstider', 'Opening hours')} on={() => setHours(!hours)} />
      )}
      {hours &&
        days.map((name, i) => {
          const list = shop.openingHours.filter((h) => h.weekday === i + 1);
          return (
            <Row key={name} style={{ alignItems: 'flex-start' }}>
              <T b size={14} style={{ width: 48 }}>
                {name}
              </T>
              <T size={14} color={C.muted} style={{ flex: 1 }}>
                {list.length
                  ? list
                      .map((h) => h.opensAt.slice(0, 5) + '–' + h.closesAt.slice(0, 5) + service[h.service])
                      .join(', ')
                  : t('Lukket', 'Closed')}
              </T>
            </Row>
          );
        })}
      {!!shop.rating?.count && (
        <Choice
          link
          icon={Star}
          title={`${t('Anmeldelser', 'Reviews')} (${shop.rating.count})`}
          on={() =>
            void act.run(async () => {
              if (reviews) return setReviews(null);
              const { data } = await api.GET('/api/v1/restaurants/{slug}/reviews', {
                params: { path: { slug: shop.slug }, query: { limit: 10 } },
              });
              setReviews(data!.items);
            })
          }
        />
      )}
      <ErrorText error={act.error} />
      {reviews?.map((r) => (
        <View key={r.id} style={{ gap: 3, borderTopWidth: 1, borderColor: C.line, paddingTop: 10 }}>
          <T b size={14}>
            {'★'.repeat(r.rating)} · {r.author} · {day(r.createdAt, lang)}
          </T>
          {r.comment ? <T size={14}>{r.comment}</T> : null}
          {r.reply ? (
            <T size={13} color={C.muted}>
              {shop.name}: {r.reply.text}
            </T>
          ) : null}
        </View>
      ))}
    </Card>
  );
}
/** Restaurants often name a group "Vælg dressing" themselves. */
const choose = (name: string, t: (da: string, en: string) => string) =>
  /^(vælg|choose|pick)\b/i.test(name) ? name : t('Vælg ', 'Choose ') + name;
export function Item() {
  const { slug = '', id, combo, group } = useLocalSearchParams<{ slug: string; id?: string; combo?: string; group?: string }>(),
    { t } = useApp();
  const state = useShop(slug);
  const dish = state.data?.menu.categories.flatMap((c) => c.items).find((i) => i.id === id),
    deal = state.data?.menu.combos?.find((c) => c.id === combo);
  if (state.data && dish) return <Options key={dish.id} dish={dish} group={group} title={state.data.shop.name} />;
  if (state.data && deal) return <Deal key={deal.id} deal={deal} group={group} title={state.data.shop.name} />;
  return (
    <Page>
      <Head title={state.data?.shop.name ?? t('Din ret', 'Your dish')} />
      <Result
        state={state}
        loading={
          <>
            <Skeleton h={214} />
            <Skeleton h={120} rows={2} />
          </>
        }
      >
        {() => (
          <EmptyLabel
            title={t('Retten er udsolgt', 'Sold out')}
            text={t('Den er ikke på menukortet lige nu.', 'It’s not on the menu right now.')}
            action={t('Tilbage til menukortet', 'Back to the menu')}
            on={() => back()}
          />
        )}
      </Result>
    </Page>
  );
}
/** Adds to the cart, and lets a new restaurant in the cart follow the chosen delivery/pickup. */
async function addToCart(body: NewLine, pickup: boolean, groupToken?: string) {
  if (groupToken) return addToGroup(groupToken, body);
  const data = seenCart((await api.POST('/api/v1/cart/items', { body })).data!);
  const wanted = pickup ? 'pickup' : 'delivery';
  const group = data.groups.find((g) =>
    g.lines.some((l) => (body.comboId ? l.comboId === body.comboId : l.itemId === body.itemId)),
  );
  if (group && group.lines.length === 1 && group.fulfilment !== wanted)
    // The dish is in the cart either way; the cart shows the mode and lets the customer switch.
    await api
      .PUT('/api/v1/cart/restaurants/{restaurantId}/prefs', {
        params: { path: { restaurantId: group.restaurant.id } },
        body: { fulfilment: wanted },
      })
      .then((changed) => seenCart(changed.data!))
      .catch(() => undefined);
}
function Allergens({ list, open }: { list: Dish['allergens']; open?: boolean }) {
  const { t, lang } = useApp();
  const of = (level: string) =>
    list
      .filter((a) => a.level === level)
      .map((a) => nameOf(a, lang))
      .join(', ');
  const sure = of('contains'),
    may = of('may_contain');
  return (
    <T size={13} b>
      {t('Allergener', 'Allergens')} · {sure || t('Ingen oplyst', 'None declared')}
      {may ? t('. Kan indeholde ', '. May contain ') + may : ''}
      {open ? t('. Afhænger af dine valg', '. Depends on your choices') : ''}
    </T>
  );
}
function rule(min: number, max: number, t: (da: string, en: string) => string) {
  if (min === max) return t(`Vælg ${min}`, `Choose ${min}`);
  return min ? t(`Vælg ${min}–${max}`, `Choose ${min}–${max}`) : t(`Vælg op til ${max}`, `Choose up to ${max}`);
}
function AgeNotice({ minAge }: { minAge: number | null }) {
  const { t } = useApp(),
    blocked = useAgeBlocked();
  if (!minAge) return null;
  return (
    <Notice
      text={
        blocked(minAge)
          ? t(
              `Denne vare har en aldersgrænse på ${minAge} år og kan kun købes i restauranten.`,
              `This item has an age limit of ${minAge} and can only be bought in the restaurant.`,
            )
          : t(
              `Aldersgrænse ${minAge} år. Vis gyldigt ID, når du får maden.`,
              `Age limit ${minAge}. Show valid ID when you receive the food.`,
            )
      }
    />
  );
}
function Options({ dish: d, title, group }: { dish: Dish; title: string; group?: string }) {
  const { t, lang, pickup, money } = useApp(),
    blocked = useAgeBlocked(),
    [qty, setQty] = useState(1),
    [variantId, setVariant] = useState((d.variants.find((v) => v.isDefault) ?? d.variants[0])?.id),
    [options, setOptions] = useState<string[]>([]),
    act = useAction();
  const variant = d.variants.find((v) => v.id === variantId) ?? d.variants[0];
  const all = d.modifierGroups.flatMap((g) => g.options);
  const chosen = all.filter((o) => options.includes(o.id));
  const count = (g: Dish['modifierGroups'][number]) => g.options.filter((o) => options.includes(o.id)).length;
  const missing = d.modifierGroups.find((g) => count(g) < g.minSelect);
  const allowed = !blocked(d.minAge) && (!!group || (pickup ? d.pickupAllowed : d.deliveryAllowed));
  const price = ((variant?.priceOre ?? d.priceOre) + chosen.reduce((n, o) => n + o.priceDeltaOre, 0)) * qty;
  const text = description(d, lang);
  function pick(g: Dish['modifierGroups'][number], id: string) {
    if (options.includes(id)) return setOptions(options.filter((o) => o !== id));
    if (g.maxSelect === 1) return setOptions([...options.filter((o) => !g.options.some((x) => x.id === o)), id]);
    if (count(g) < g.maxSelect) setOptions([...options, id]);
  }
  return (
    <Page
      footer={
        <>
          <ErrorText error={act.error} />
          <Btn
            busy={act.busy}
            disabled={!!missing || !allowed}
            title={
              missing
                ? choose(nameOf(missing, lang), t)
                : allowed
                  ? t('Læg i kurv', 'Add to cart') + '   ·   ' + money(price)
                  : t('Ikke tilgængelig', 'Not available')
            }
            on={() =>
              void act.run(async () => {
                await addToCart(
                  { itemId: d.id, variantId: variant?.id, optionIds: chosen.map((o) => o.id), qty },
                  pickup,
                  group,
                );
                back();
              })
            }
          />
        </>
      }
    >
      <Head title={title} />
      {d.image ? <Pic src={{ uri: d.image.full.webp }} h={214} r={20} /> : null}
      <T b size={27}>
        {nameOf(d, lang)}
      </T>
      {text ? <T color={C.muted}>{text}</T> : null}
      <DishOffer dish={d} />
      <AgeNotice minAge={d.minAge} />
      <Allergens list={d.allergens} />
      {d.variants.length > 0 && (
        <Card>
          <T b size={18}>
            {t('Størrelse', 'Size')}
          </T>
          {d.variants.map((v) => (
            <Choice
              key={v.id}
              title={nameOf(v, lang) + '   ' + money(v.priceOre)}
              was={v.beforePriceOre ? money(v.beforePriceOre) : undefined}
              selected={variant?.id === v.id}
              on={() => setVariant(v.id)}
            />
          ))}
        </Card>
      )}
      {d.modifierGroups.map((g) => (
        <Card key={g.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T b size={18}>
              {nameOf(g, lang)}
            </T>
            <T size={13} color={count(g) < g.minSelect ? C.accent : C.muted}>
              {rule(g.minSelect, g.maxSelect, t)}
            </T>
          </Row>
          {g.options.map((o) => (
            <Choice
              key={o.id}
              title={nameOf(o, lang) + (o.priceDeltaOre ? '   + ' + money(o.priceDeltaOre) : '')}
              selected={options.includes(o.id)}
              on={() => pick(g, o.id)}
            />
          ))}
        </Card>
      ))}
      <Row style={{ justifyContent: 'space-between' }}>
        <T b>{t('Antal', 'Quantity')}</T>
        <Qty n={qty} min={1} set={setQty} />
      </Row>
    </Page>
  );
}
function Deal({ deal: d, title, group }: { deal: Combo; title: string; group?: string }) {
  const { t, lang, pickup, money } = useApp(),
    blocked = useAgeBlocked()(d.minAge),
    [qty, setQty] = useState(1),
    [picks, setPicks] = useState(() => initialPicks(d)),
    act = useAction();
  const missing = d.slots.find((s) => slotCount(picks, s.id) < s.minSelect);
  const text = description(d, lang);
  return (
    <Page
      footer={
        <>
          <ErrorText error={act.error} />
          <Btn
            busy={act.busy}
            disabled={!comboReady(d, picks) || blocked}
            title={
              missing
                ? choose(nameOf(missing, lang), t)
                : t('Læg i kurv', 'Add to cart') + '   ·   ' + money(comboPrice(d, picks) * qty)
            }
            on={() =>
              void act.run(async () => {
                await addToCart({ comboId: d.id, choices: comboChoices(d, picks), qty }, pickup, group);
                back();
              })
            }
          />
        </>
      }
    >
      <Head title={title} />
      {d.image ? <Pic src={{ uri: d.image.full.webp }} h={214} r={20} /> : null}
      <T b size={27}>
        {nameOf(d, lang)}
      </T>
      {text ? <T color={C.muted}>{text}</T> : null}
      <AgeNotice minAge={d.minAge} />
      <Allergens list={d.allergens as Dish['allergens']} open={d.allergensDependOnChoices} />
      {d.slots.map((s) => (
        <Card key={s.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T b size={18}>
              {nameOf(s, lang)}
            </T>
            <T size={13} color={slotCount(picks, s.id) < s.minSelect ? C.accent : C.muted}>
              {rule(s.minSelect, s.maxSelect, t)}
            </T>
          </Row>
          {s.choices.map((c) => {
            const n = picks[s.id]?.[c.id] ?? 0,
              label =
                nameOf(c, lang) +
                (c.variant ? ` (${nameOf(c.variant, lang)})` : '') +
                (c.supplementOre ? '   + ' + money(c.supplementOre) : '');
            return s.allowRepeat && s.maxSelect > 1 ? (
              <Row key={c.id} style={{ justifyContent: 'space-between' }}>
                <T style={{ flex: 1 }} b={n > 0}>
                  {label}
                </T>
                <Qty
                  n={n}
                  max={n + s.maxSelect - slotCount(picks, s.id)}
                  set={(v) => setPicks(setPick(picks, s, c.id, v))}
                />
              </Row>
            ) : (
              <Choice
                key={c.id}
                title={label}
                selected={n > 0}
                on={() => setPicks(setPick(picks, s, c.id, n ? 0 : 1))}
              />
            );
          })}
        </Card>
      ))}
      <Row style={{ justifyContent: 'space-between' }}>
        <T b>{t('Antal', 'Quantity')}</T>
        <Qty n={qty} min={1} set={setQty} />
      </Row>
    </Page>
  );
}
