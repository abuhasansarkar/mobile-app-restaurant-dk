import { useEffect, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ChevronDown, Heart, Search, SlidersHorizontal } from 'lucide-react-native';
import { currentArea, useArea } from '../api/area';
import { seenCart } from '../api/cart';
import { api, useSession, type Entity } from '../api/client';
import { rememberFavorites } from '../api/favorites';
import { useAction, useResource } from '../api/hooks';
import { appPath } from '../logic/links';
import { Mode } from '../discovery';
import { useApp } from '../store';
import { Btn, C, Card, Choice, go, Head, IconBtn, Page, Pic, Row, T, Tap } from '../ui';
import { ShopCard, useKroner, type Shop } from './cards';
import { NewVersion } from './update';
import { CartButton, EmptyLabel, ErrorText, href, nameOf, Notice, readCart, Result, SignIn, Skeleton } from './common';

type Cuisine = Entity['CuisineListItem'];
const icons: Record<string, number> = {
  pizza: require('../../assets/menu/Pizza.png'),
  burger: require('../../assets/menu/Burgers.png'),
  salad: require('../../assets/menu/Healthy.png'),
  dessert: require('../../assets/menu/Dessert.png'),
  bakery: require('../../assets/menu/Coffee.png'),
};
const plates: Record<string, number> = {
  sushi: require('../../assets/menu/31.jpg'),
  thai: require('../../assets/menu/66.jpg'),
  chicken: require('../../assets/menu/54.jpg'),
  grill: require('../../assets/menu/39.jpg'),
  italian: require('../../assets/menu/51.jpg'),
  breakfast: require('../../assets/menu/48.jpg'),
  vegetarian: require('../../assets/menu/41.jpg'),
  vegan: require('../../assets/menu/76.jpg'),
};
/** The designed categories first, then the ones with a photo (built in or chosen by administrators). Search finds the rest. */
const shown = (all: Cuisine[]) => {
  const designed = [...Object.keys(icons), ...Object.keys(plates)];
  return [
    ...designed.flatMap((code) => all.filter((c) => c.code === code)),
    ...all.filter((c) => c.image && !designed.includes(c.code)),
  ];
};

export function useDelayed(text: string) {
  const [term, set] = useState(text.trim());
  useEffect(() => {
    const id = setTimeout(() => set(text.trim()), 350);
    return () => clearTimeout(id);
  }, [text]);
  return term;
}
export const CENTER = { lat: 55.6761, lng: 12.5683 };
type Sort = 'recommended' | 'eta' | 'delivery_fee' | 'rating';

let tried = '';
/**
 * The cart's address decides the area, then the postcode the customer chose. A signed-in person
 * without either starts at their default address.
 */
async function whereTo(user: string | undefined) {
  const cart = await readCart();
  if (cart.address || currentArea() || !user || tried === user) return cart.address;
  tried = user;
  const saved = (await api.GET('/api/v1/me/addresses')).data?.items.find((a) => a.isDefault);
  if (!saved) return null;
  return seenCart((await api.PUT('/api/v1/cart/address', { body: { addressId: saved.id } })).data!).address;
}
export function Catalog({ search = false }: { search?: boolean }) {
  const { t, lang, pickup, setMode, query, setQuery, cuisine, setCuisine } = useApp(),
    user = useSession()?.user.id,
    kr = useKroner(),
    term = useDelayed(search ? query : ''),
    searching = term.length >= 2,
    [filters, toggle] = useState(false),
    [sort, setSort] = useState<Sort>('recommended'),
    [openNow, setOpen] = useState(false),
    [free, setFree] = useState(false),
    chosen = useArea(),
    more = useAction();
  const extras = useResource(async () => {
    const [c, s] = await Promise.all([
      api.GET('/api/v1/cuisines'),
      api.GET('/api/v1/status').catch(() => null),
    ]);
    return { cuisines: c.data!.items, maintenance: !!s?.data?.maintenance, app: s?.data?.app };
  }, 'extras');
  const load = async (cursor?: string) => {
    const address = await whereTo(user);
    const area = address ? null : currentArea();
    const point = (address ?? area)?.location ?? CENTER;
    const at = {
      lat: point.lat,
      lng: point.lng,
      postcode: (address ?? area)?.postcode,
      mode: pickup ? ('pickup' as const) : ('delivery' as const),
    };
    if (searching) {
      const found = (await api.GET('/api/v1/search', { params: { query: { ...at, q: term } } })).data!;
      const notes = Object.fromEntries(
        found.items.map((i) => [
          i.restaurant.id,
          i.dishes
            .map(
              (d) =>
                `${nameOf(d, lang)} ${d.hasSizes ? t('fra ', 'from ') : ''}${kr(d.fromPriceOre)}` +
                (d.onOffer ? t(' (tilbud)', ' (offer)') : ''),
            )
            .join(' · '),
        ]),
      );
      const items: Shop[] = found.items.map((i) => i.restaurant);
      return { address, items, notes, total: found.total, next: null as string | null, suggestPickup: false };
    }
    const list = (
      await api.GET('/api/v1/restaurants', {
        params: {
          query: {
            ...at,
            sort,
            cuisine: cuisine || undefined,
            openNow: openNow ? 'true' : undefined,
            freeDelivery: free && !pickup ? 'true' : undefined,
            cursor,
          },
        },
      })
    ).data!;
    const notes: Record<string, string> = {};
    return {
      address,
      items: list.items,
      notes,
      total: list.total,
      next: list.nextCursor,
      suggestPickup: !!list.suggestPickup,
    };
  };
  const data = useResource(
    () => load(),
    ['shops', chosen?.postcode, search, pickup, sort, cuisine, openNow, free, searching ? term : '', lang].join('/'),
  );
  const address = data.data?.address,
    area = address ? null : chosen,
    city = (address ?? area)?.city;
  // Banners can be for one city only, so they follow the address.
  const banners = useResource(
    async () =>
      search ? [] : (await api.GET('/api/v1/banners', { params: { query: city ? { city } : {} } })).data!.items.slice(0, 5),
    ['banners', search, city].join('/'),
  );
  const placeholder = t('Søg mad eller restaurant', 'Search food or restaurants');
  const filtered = !!cuisine || openNow || free || searching;
  return (
    <Page tab={search ? '/search' : '/'} footer={<CartButton />} refresh={() => data.reload(true)}>
      {search ? (
        <T size={28} b>
          {t('Søg', 'Search')}
        </T>
      ) : (
        <>
          <Row>
            <View
              style={{
                backgroundColor: '#ff6b1a',
                width: 43,
                height: 43,
                borderRadius: 14,
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              <T size={24} b color="white">
                R
              </T>
            </View>
            <Tap on={() => go('/address')} style={{ flex: 1 }}>
              <T size={11} color={C.accent} b style={{ letterSpacing: 1.3 }}>
                {pickup ? t('I NÆRHEDEN AF', 'NEAR') : t('LEVERING TIL', 'DELIVER TO')}
              </T>
              <Row style={{ gap: 5 }}>
                <T size={17} lines={1} b>
                  {address ? `${address.street} ${address.houseNo}` : area ? area.text : t('Vælg adresse', 'Choose address')}
                </T>
                <ChevronDown size={16} color={C.ink} />
              </Row>
            </Tap>
            <IconBtn icon={Heart} on={() => go('/saved')} label={t('Favoritter', 'Favourites')} />
          </Row>
          <Mode value={pickup} on={setMode} />
        </>
      )}
      <Row
        style={{
          backgroundColor: C.white,
          borderWidth: 1,
          borderColor: C.line,
          paddingLeft: 14,
          borderRadius: 16,
          paddingRight: 4,
        }}
      >
        <Search size={20} color={C.muted} />
        {search ? (
          <TextInput
            accessibilityLabel={placeholder}
            value={query}
            onChangeText={setQuery}
            placeholder={placeholder}
            placeholderTextColor={C.muted}
            maxLength={60}
            autoCorrect={false}
            returnKeyType="search"
            style={{ flex: 1, minWidth: 0, fontSize: 16, fontFamily: 'Inter', color: C.ink, height: 52 }}
          />
        ) : (
          <Tap
            style={{ flex: 1, height: 52 }}
            on={() => {
              setQuery('');
              go('/search', undefined, true);
            }}
          >
            <T color={C.muted} lines={1}>
              {placeholder}
            </T>
          </Tap>
        )}
        <IconBtn
          icon={SlidersHorizontal}
          active={filters || openNow || free || sort !== 'recommended'}
          label={t('Sortér og filtrér', 'Sort and filter')}
          on={() => toggle(!filters)}
        />
      </Row>
      {filters && (
        <Card>
          {(
            [
              ['recommended', t('Anbefalet', 'Recommended')],
              ['eta', t('Hurtigst', 'Fastest')],
              ['delivery_fee', t('Laveste leveringsgebyr', 'Lowest delivery fee')],
              ['rating', t('Bedst bedømt', 'Top rated')],
            ] as [Sort, string][]
          )
            .filter(([v]) => !(pickup && v === 'delivery_fee'))
            .map(([value, title]) => (
              <Choice key={value} title={title} selected={sort === value} on={() => setSort(value)} />
            ))}
          <View style={{ height: 1, backgroundColor: C.line }} />
          <Choice title={t('Åbent nu', 'Open now')} selected={openNow} on={() => setOpen(!openNow)} />
          {!pickup && (
            <Choice title={t('Gratis levering', 'Free delivery')} selected={free} on={() => setFree(!free)} />
          )}
          <Btn alt title={t('Vis resultater', 'Show results')} on={() => toggle(false)} />
        </Card>
      )}
      {!searching && !!extras.data?.cuisines.length && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -18, flexGrow: 0 }}
          contentContainerStyle={{ gap: 10, paddingHorizontal: 18 }}
        >
          {shown(extras.data.cuisines).map((c) => {
            const active = cuisine === c.code,
              photo = c.image?.thumb.webp,
              icon = photo ? undefined : icons[c.code];
            return (
              <Tap
                key={c.code}
                label={nameOf(c, lang)}
                on={() => setCuisine(active ? '' : c.code)}
                selected={active}
                style={{ alignItems: 'center', gap: 5 }}
              >
                <View
                  style={{
                    padding: 5,
                    backgroundColor: active ? C.peach : C.white,
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: active ? C.orange : C.line,
                  }}
                >
                  <Pic src={photo ? { uri: photo } : (icon ?? plates[c.code])} w={48} h={48} r={16} transparent={!!icon} />
                </View>
                <T size={12} b lines={1} color={active ? C.accent : C.ink}>
                  {nameOf(c, lang).split(' & ')[0]}
                </T>
              </Tap>
            );
          })}
        </ScrollView>
      )}
      {!search && <NewVersion app={extras.data?.app} />}
      {extras.data?.maintenance && (
        <Notice
          text={t(
            'Vi tager ikke imod nye ordrer lige nu. Du kan stadig se menuer og følge dine ordrer.',
            'We’re not taking new orders right now. You can still browse menus and follow your orders.',
          )}
        />
      )}
      {!search && !filtered && !!banners.data?.length && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -18, flexGrow: 0 }}
          contentContainerStyle={{ gap: 12, paddingHorizontal: 18 }}
        >
          {banners.data.map((b) => (
            <Banner key={b.id} banner={b} title={(lang && b.titleEn) || b.title} />
          ))}
        </ScrollView>
      )}
      <Row style={{ justifyContent: 'space-between' }}>
        <T b size={23}>
          {search ? t('Resultater', 'Results') : t('Tæt på dig', 'Near you')}
        </T>
        {data.data && (
          <T color={C.muted} size={13}>
            {data.data.total} {data.data.total === 1 ? t('sted', 'place') : t('steder', 'places')}
          </T>
        )}
      </Row>
      <Result state={data} loading={<Skeleton h={270} rows={2} />}>
        {(d) => (
          <>
            {!search && !d.address && !area && (
              <Notice
                text={t(
                  'Viser steder i København. Vælg din adresse for at se, hvem der leverer til dig.',
                  'Showing places in Copenhagen. Choose your address to see who delivers to you.',
                )}
              >
                <Btn alt title={t('Vælg adresse', 'Choose address')} on={() => go('/address')} />
              </Notice>
            )}
            {d.items.map((s) => (
              <ShopCard key={s.id} shop={s} pickup={pickup} note={d.notes[s.id]} />
            ))}
            {!d.items.length &&
              (filtered ? (
                <EmptyLabel
                  title={t('Ingen resultater', 'No results')}
                  text={t('Prøv en anden ret eller fjern filtrene.', 'Try another dish or clear the filters.')}
                  action={t('Vis alle', 'Show all')}
                  on={() => {
                    setCuisine('');
                    setQuery('');
                    setOpen(false);
                    setFree(false);
                  }}
                />
              ) : (
                <EmptyLabel
                  title={t('Ingen steder her endnu', 'No places here yet')}
                  text={
                    d.suggestPickup
                      ? t('Ingen leverer til adressen, men du kan hente selv.', 'Nobody delivers here, but you can pick up.')
                      : t('Prøv en anden adresse.', 'Try another address.')
                  }
                  action={d.suggestPickup ? t('Se afhentning', 'Show pickup') : t('Skift adresse', 'Change address')}
                  on={() => (d.suggestPickup ? setMode(true) : go('/address'))}
                />
              ))}
            <ErrorText error={more.error} />
            {d.next && (
              <Btn
                alt
                busy={more.busy}
                title={t('Vis flere', 'Show more')}
                on={() =>
                  void more.run(async () => {
                    const page = await load(d.next!);
                    const known = new Set(d.items.map((s) => s.id));
                    data.mutate({ ...page, items: [...d.items, ...page.items.filter((s) => !known.has(s.id))] });
                  })
                }
              />
            )}
          </>
        )}
      </Result>
    </Page>
  );
}
type BannerData = { imageUrl: string; linkUrl: string | null };
/** A picture with its title; it is a button only when it leads somewhere. */
function Banner({ banner: b, title }: { banner: BannerData; title: string }) {
  const content = (
    <>
      <Image
        source={{ uri: b.imageUrl }}
        contentFit="cover"
        style={{ width: 290, height: 163, borderRadius: 18, backgroundColor: C.soft }}
      />
      <LinearGradient
        colors={['transparent', 'rgba(19,10,3,.8)']}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 90,
          borderBottomLeftRadius: 18,
          borderBottomRightRadius: 18,
        }}
      />
      <T b size={16} color="white" lines={2} style={{ position: 'absolute', left: 14, right: 14, bottom: 12 }}>
        {title}
      </T>
    </>
  );
  return b.linkUrl ? (
    <Tap label={title} on={() => openBanner(b.linkUrl)}>
      {content}
    </Tap>
  ) : (
    <View>{content}</View>
  );
}
function openBanner(url: string | null) {
  if (!url) return;
  const path = appPath(url);
  if (path !== '/') router.push(href(path));
  else if (url.startsWith('https://')) void WebBrowser.openBrowserAsync(url);
}
/** Favourites (design 15): the same cards as home, with today's fee and time for the address. */
export function Saved() {
  const { t, pickup } = useApp(),
    user = useSession();
  const state = useResource(async () => {
    if (!user) return [];
    const [saved, cart] = await Promise.all([api.GET('/api/v1/me/favorites'), readCart()]);
    rememberFavorites(saved.data!.items);
    const point = (cart.address ?? currentArea())?.location ?? CENTER;
    return Promise.all(
      saved.data!.items.map(async (f): Promise<{ id: string; card: Shop | null; name: string }> => {
        const shop = await api
          .GET('/api/v1/restaurants/{slug}', { params: { path: { slug: f.slug }, query: { lat: point.lat, lng: point.lng } } })
          .catch(() => null);
        const r = shop?.data;
        if (!r) return { id: f.restaurantId, card: null, name: f.name };
        const now = pickup ? r.status.pickup : r.status.delivery;
        const d = r.eligibility?.delivery,
          p = r.eligibility?.pickup;
        return {
          id: f.restaurantId,
          name: f.name,
          card: {
            ...r,
            logo: f.logo,
            cover: f.cover,
            distanceM: p?.distanceM ?? 0,
            status: { open: !!now?.open, closesAt: now?.closesAt ?? null, nextOpenAt: now?.nextOpenAt ?? r.status.nextOpenAt },
            mode: pickup ? 'pickup' : 'delivery',
            modes: { delivery: r.deliveryEnabled, pickup: r.pickupEnabled },
            deliveryFeeOre: d?.ok ? d.deliveryFeeOre : null,
            minOrderOre: d?.ok ? d.minOrderOre : null,
            etaMin: (pickup ? p?.etaMin : d?.etaMin) ?? r.prepMinutes,
            etaMax: (pickup ? p?.etaMax : d?.etaMax) ?? r.prepMinutes + 10,
            badges: [],
          },
        };
      }),
    );
  }, 'saved/' + pickup);
  return (
    <Page footer={<CartButton />} refresh={() => state.reload(true)}>
      <Head title={t('Favoritter', 'Favourites')} />
      {!user ? (
        <SignIn text={t('Så gemmer vi dine favoritter på din konto.', 'We keep your favourites on your account.')} />
      ) : (
        <Result state={state} loading={<Skeleton h={270} rows={2} />}>
          {(items) =>
            items.length ? (
              items.map((i) =>
                i.card ? (
                  <ShopCard key={i.id} shop={i.card} pickup={pickup} />
                ) : (
                  <EmptyLabel
                    key={i.id}
                    title={i.name}
                    text={t('Restauranten kan ikke bestilles lige nu.', 'This restaurant isn’t available right now.')}
                  />
                ),
              )
            ) : (
              <EmptyLabel
                title={t('Ingen favoritter endnu', 'No favourites yet')}
                text={t('Tryk på hjertet for at gemme et sted.', 'Tap a heart to save a place.')}
                action={t('Vis alle', 'Show all')}
                on={() => go('/', undefined, true)}
              />
            )
          }
        </Result>
      )}
    </Page>
  );
}
