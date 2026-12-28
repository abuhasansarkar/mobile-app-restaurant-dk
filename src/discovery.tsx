import { View, ScrollView, TextInput } from 'react-native';
import { useState } from 'react';
import {
  Bike,
  Heart,
  Star,
  ChevronDown,
  Clock,
  Search,
  SlidersHorizontal,
  Plus,
  Store,
  MapPin,
  ArrowLeft,
} from 'lucide-react-native';
import {
  C,
  T,
  Tap,
  Row,
  Card,
  Btn,
  Page,
  Pic,
  Head,
  Field,
  Choice,
  Qty,
  Tag,
  Empty,
  IconBtn,
  go,
  back,
  useIdParam,
} from './ui';
import { shops, dishes, extraNames, cost, add } from './model';
import { useApp } from './store';

function Favorite({ id }: { id: number }) {
  const { fav, setFav, t } = useApp(),
    yes = fav.includes(id);
  return (
    <IconBtn
      label={yes ? t('Fjern favorit', 'Remove favourite') : t('Gem favorit', 'Save favourite')}
      icon={Heart}
      active={yes}
      on={() => setFav(yes ? fav.filter((a) => a !== id) : [...fav, id])}
    />
  );
}
function Rating({ id }: { id: number }) {
  const { lang } = useApp();
  return (
    <Row style={{ gap: 4 }}>
      <Star color="#f5a524" fill="#f5a524" size={17} />
      <T b size={14}>
        {shops[id].rating.toFixed(1).replace('.', lang ? '.' : ',')}
      </T>
    </Row>
  );
}
function Info({ id }: { id: number }) {
  const { t, lang, pickup } = useApp(),
    s = shops[id];
  return (
    <Row style={{ gap: 6, flexWrap: 'wrap' }}>
      <Clock size={15} color={C.muted} />
      <T size={13} color={C.muted}>
        {s.eta}–{s.eta + 10} min
      </T>
      <T color={C.line}>│</T>
      {pickup ? <Store size={16} color={C.muted} /> : <Bike size={16} color={C.muted} />}
      <T size={13} color={C.muted}>
        {pickup ? t('Afhentning', 'Pickup') : s.fee ? s.fee / 100 + ' kr.' : t('Gratis', 'Free')}
      </T>
      <T color={C.line}>│</T>
      <T size={13} color={C.muted}>
        {s.style[lang]}
      </T>
    </Row>
  );
}
function RestaurantCard({ id }: { id: number }) {
  const s = shops[id],
    { t, pickup } = useApp();
  return (
    <Card style={{ padding: 0, overflow: 'hidden', gap: 0 }}>
      <Tap
        on={() => go('/restaurant', id)}
        label={
          s.name +
          ', ' +
          s.rating +
          ', ' +
          s.eta +
          '–' +
          (s.eta + 10) +
          ' min, ' +
          (pickup ? 0 : s.fee / 100) +
          ' kr.'
        }
      >
        <Pic src={s.photo} h={167} r={0} />
        <View style={{ padding: 15, gap: 6 }}>
          <Row>
            <T size={19} b style={{ flex: 1 }}>
              {s.name}
            </T>
            <Rating id={id} />
          </Row>
          <Info id={id} />
          <T size={12} color={C.muted}>
            {t('Minimum', 'Minimum')} {s.min / 100} kr.
          </T>
        </View>
      </Tap>
      <View style={{ position: 'absolute', top: 11, right: 11 }}>
        <Favorite id={id} />
      </View>
      <View style={{ position: 'absolute', top: 13, left: 12 }} pointerEvents="none">
        <Tag text={s.fee === 0 && !pickup ? t('Gratis levering', 'Free delivery') : t('Åben', 'Open')} ok />
      </View>
    </Card>
  );
}
export function Mode({ value, on }: { value: boolean; on: (value: boolean) => void }) {
  const { t } = useApp();
  return (
    <Row style={{ gap: 2, backgroundColor: '#efe6dc', padding: 4, borderRadius: 17 }}>
      {[t('Levering', 'Delivery'), t('Afhentning', 'Pickup')].map((m, i) => {
        const active = value === !!i,
          Icon = i ? Store : Bike;
        return (
          <Tap
            key={m}
            selected={active}
            style={{ flex: 1, borderRadius: 13, backgroundColor: active ? C.white : undefined }}
            on={() => on(!!i)}
          >
            <Row style={{ gap: 6, justifyContent: 'center' }}>
              <Icon size={18} color={active ? C.accent : C.muted} />
              <T b size={14} color={active ? C.accent : C.muted}>
                {m}
              </T>
            </Row>
          </Tap>
        );
      })}
    </Row>
  );
}
export function Browse({ search = false, saved = false }: { search?: boolean; saved?: boolean }) {
  const { t, lang, address, pickup, setMode, fav, category, setCategory, query, setQuery, sort, setSort } =
    useApp();
  const [filters, toggle] = useState(false);
  const ids = shops
    .map((_, i) => i)
    .filter((i) =>
      saved
        ? fav.includes(i)
        : (category === -1 || category === i) &&
          (!search ||
            [
              shops[i].name,
              shops[i].type,
              shops[i].style[lang],
              ...dishes.filter((d) => d.shop === i).map((d) => d.name),
            ]
              .join(' ')
              .toLowerCase()
              .includes(query.trim().toLowerCase())),
    );
  if (sort) ids.sort((a, b) => (sort === 1 ? shops[a].eta - shops[b].eta : shops[a].fee - shops[b].fee));
  const placeholder = t('Søg mad eller restaurant', 'Search food or restaurants');
  return (
    <Page cart tab={saved ? undefined : search ? '/search' : '/'}>
      {saved ? (
        <Head title={t('Favoritter', 'Favourites')} />
      ) : (
        <>
          {!search ? (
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
                      {address.split(',')[0]}
                    </T>
                    <ChevronDown size={16} color={C.ink} />
                  </Row>
                </Tap>
                <IconBtn icon={Heart} on={() => go('/saved')} label={t('Favoritter', 'Favourites')} />
              </Row>
              <Mode value={pickup} on={setMode} />
            </>
          ) : (
            <T size={28} b>
              {t('Søg', 'Search')}
            </T>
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
                style={{ flex: 1, fontSize: 16, fontFamily: 'Inter', height: 52 }}
              />
            ) : (
              <Tap
                style={{ flex: 1, height: 52 }}
                on={() => {
                  setQuery('');
                  go('/search', undefined, true);
                }}
              >
                <T color={C.muted}>{placeholder}</T>
              </Tap>
            )}
            <IconBtn icon={SlidersHorizontal} label={t('Sortér', 'Sort')} on={() => toggle(!filters)} />
          </Row>
          {filters && (
            <Card>
              {[
                t('Anbefalet', 'Recommended'),
                t('Hurtigst', 'Fastest'),
                t('Laveste leveringsgebyr', 'Lowest delivery fee'),
              ].map((x, i) => (
                <Choice
                  key={x}
                  title={x}
                  selected={sort === i}
                  on={() => {
                    setSort(i);
                    toggle(false);
                  }}
                />
              ))}
            </Card>
          )}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {shops.map((s, i) => (
              <Tap
                key={s.name}
                on={() => setCategory(category === i ? -1 : i)}
                selected={category === i}
                style={{ alignItems: 'center', gap: 5 }}
              >
                <View
                  style={{
                    padding: 5,
                    backgroundColor: category === i ? C.peach : C.white,
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: category === i ? C.orange : C.line,
                  }}
                >
                  <Pic src={s.cat} w={48} h={48} r={16} transparent />
                </View>
                <T size={12} b color={category === i ? C.accent : C.ink}>
                  {lang ? ['Pizza', 'Burger', 'Greens', 'Dessert', 'Coffee'][i] : s.type}
                </T>
              </Tap>
            ))}
          </ScrollView>
          <Row style={{ justifyContent: 'space-between' }}>
            <T b size={23}>
              {search ? t('Resultater', 'Results') : t('Tæt på dig', 'Near you')}
            </T>
            <T color={C.muted} size={13}>
              {ids.length} {t('steder', 'places')}
            </T>
          </Row>
        </>
      )}
      {ids.map((i) => (
        <RestaurantCard key={i} id={i} />
      ))}
      {!ids.length && (
        <Empty
          title={saved ? t('Ingen favoritter endnu', 'No favourites yet') : t('Ingen resultater', 'No results')}
          subtitle={
            saved
              ? t('Tryk på hjertet for at gemme et sted.', 'Tap a heart to save a place.')
              : t('Prøv en anden ret.', 'Try another dish.')
          }
          action={t('Vis alle', 'Show all')}
          on={() => {
            setCategory(-1);
            setQuery('');
            if (saved) go('/');
          }}
        />
      )}
      <T size={12} color={C.muted}>
        {t('Demomenu · Ingen rigtige bestillinger', 'Demo menu · No real orders')}
      </T>
    </Page>
  );
}
export function Restaurant() {
  const id = useIdParam(),
    s = shops[id],
    { lang, t, money } = useApp();
  if (!s) return <Browse />;
  return (
    <Page cart>
      <View>
        <Pic src={s.photo} h={210} r={22} />
        <Row style={{ position: 'absolute', top: 12, left: 12, right: 12, justifyContent: 'space-between' }}>
          <IconBtn icon={ArrowLeft} label={t('Tilbage', 'Back')} on={() => back()} />
          <Favorite id={id} />
        </Row>
      </View>
      <Row>
        <T size={26} b style={{ flex: 1 }}>
          {s.name}
        </T>
        <Rating id={id} />
      </Row>
      <Info id={id} />
      <Row>
        <Tag text={t('Åben', 'Open')} ok />
        <T size={13} color={C.muted}>
          {s.street} · Min. {s.min / 100} kr.
        </T>
      </Row>
      <T size={22} b>
        {t('Populære retter', 'Popular picks')}
      </T>
      {dishes.map(
        (d, i) =>
          d.shop === id && (
            <Tap key={d.name} on={() => go('/item', i)}>
              <Card>
                <Row>
                  <View style={{ flex: 1, gap: 6 }}>
                    <T size={17} b>
                      {d.name}
                    </T>
                    <T size={13} color={C.muted}>
                      {d.desc[lang]}
                    </T>
                    <T b color={C.accent}>
                      {money(d.price)}
                    </T>
                  </View>
                  <View>
                    <Pic src={d.photo} h={102} w={96} />
                    <View
                      style={{
                        backgroundColor: C.white,
                        padding: 6,
                        position: 'absolute',
                        right: 5,
                        bottom: 5,
                        borderRadius: 20,
                      }}
                    >
                      <Plus size={20} color={C.accent} />
                    </View>
                  </View>
                </Row>
              </Card>
            </Tap>
          ),
      )}
    </Page>
  );
}
export function Item() {
  const id = useIdParam(),
    d = dishes[id],
    { lang, t, money, groups, setLines } = useApp(),
    [big, B] = useState(false),
    [extra, E] = useState(false),
    [qty, Q] = useState(1);
  if (!d) return <Browse />;
  const l = { id, big, extra, qty },
    full = groups.length >= 3 && !groups.some((g) => g.shop === d.shop);
  return (
    <Page
      footer={
        full ? (
          <Btn title={t('Maks. 3 steder · Se kurv', '3 places max · View cart')} on={() => go('/cart')} />
        ) : (
          <Btn
            title={t('Læg i kurv', 'Add to cart') + '   ·   ' + money(cost(l))}
            on={() => {
              setLines((old) => add(old, l));
              back();
            }}
          />
        )
      }
    >
      <Head title={shops[d.shop].name} />
      <Pic src={d.photo} h={214} r={20} />
      <T b size={27}>
        {d.name}
      </T>
      <T color={C.muted}>{d.desc[lang]}</T>
      <T size={13} b>
        {t('Allergener', 'Allergens')} · {d.allergy[lang]}
      </T>
      <Card>
        <T b size={18}>
          {t('Størrelse', 'Size')}
        </T>
        <Choice title={t('Almindelig', 'Regular')} selected={!big} on={() => B(false)} />
        <Choice title={t('Stor', 'Large') + '  + ' + money(2500)} selected={big} on={() => B(true)} />
      </Card>
      <Card>
        <T b size={18}>
          {t('Ekstra', 'Extras')}
        </T>
        <Choice title={extraNames[d.shop][lang] + '  + ' + money(800)} selected={extra} on={() => E(!extra)} />
      </Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <T b>{t('Antal', 'Quantity')}</T>
        <Qty n={qty} min={1} set={Q} />
      </Row>
    </Page>
  );
}
export function Address() {
  const { address, setAddress, t } = useApp();
  const [street, S] = useState(address.split(', ')[0]),
    [city, A] = useState(address.split(', ')[1] ?? ''),
    [door, D] = useState(address.split(', ')[2] ?? '');
  const valid = street.trim().length > 3 && /\d/.test(street) && /^\d{4}\s+\S+/.test(city.trim());
  return (
    <Page>
      <Head title={t('Din adresse', 'Your address')} />
      <Card>
        <Field title={t('Vej og husnummer', 'Street and number')} value={street} onChangeText={S} />
        <Field title={t('Postnummer og by', 'Postcode and city')} value={city} onChangeText={A} />
        <Field title={t('Etage og dør (valgfrit)', 'Floor and door (optional)')} value={door} onChangeText={D} />
        {!valid && (
          <T color={C.red}>
            {t('Angiv husnummer, fire cifre og by.', 'Include a street number, four digits and a city.')}
          </T>
        )}
        <Btn
          title={t('Brug adressen', 'Use address')}
          disabled={!valid}
          icon={MapPin}
          on={() => {
            setAddress([street.trim(), city.trim(), door.trim()].filter(Boolean).join(', '));
            back();
          }}
        />
      </Card>
      <T color={C.muted}>
        {t('Demo · Leveringszonen er ikke kontrolleret.', 'Demo · Delivery zone not verified.')}
      </T>
    </Page>
  );
}
