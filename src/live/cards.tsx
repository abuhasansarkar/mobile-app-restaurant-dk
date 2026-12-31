import { View } from 'react-native';
import { router } from 'expo-router';
import { type ImageSource } from 'expo-image';
import { Bike, Clock, Heart, Star, Store } from 'lucide-react-native';
import { useSession, type Entity } from '../api/client';
import { toggleFavorite, useFavorites } from '../api/favorites';
import { usePlatformImages } from '../api/images';
import { clock, day, dayKey } from '../logic/time';
import { useApp } from '../store';
import { C, Card, go, IconBtn, Pic, Row, T, Tag, Tap } from '../ui';
import { nameOf } from './common';
import { OfferTag } from './offer';

export type Shop = Entity['RestaurantCard'];
const photos: Record<string, number> = {
  pizza: require('../../assets/menu/43.jpg'),
  italian: require('../../assets/menu/51.jpg'),
  burger: require('../../assets/menu/16.jpg'),
  grill: require('../../assets/menu/39.jpg'),
  chicken: require('../../assets/menu/54.jpg'),
  sushi: require('../../assets/menu/31.jpg'),
  japanese: require('../../assets/menu/31.jpg'),
  thai: require('../../assets/menu/66.jpg'),
  chinese: require('../../assets/menu/66.jpg'),
  vietnamese: require('../../assets/menu/66.jpg'),
  salad: require('../../assets/menu/76.jpg'),
  vegan: require('../../assets/menu/76.jpg'),
  vegetarian: require('../../assets/menu/41.jpg'),
  bakery: require('../../assets/menu/15.jpg'),
  breakfast: require('../../assets/menu/48.jpg'),
  dessert: require('../../assets/menu/38.jpg'),
};
const everyday: number = require('../../assets/menu/41.jpg');
type Image = Entity['Image'];
type Covered = { cover?: Image; cuisines?: { code: string }[] } | null | undefined;
/** The restaurant's own photo, else the default administrators chose, else a built-in one for its kitchen. */
export function useCover() {
  const standard = usePlatformImages().restaurant_cover;
  return (shop: Covered, size: 'thumb' | 'card' = 'card') => coverOf(shop, size, standard);
}
function coverOf(shop: Covered, size: 'thumb' | 'card', standard: Image | undefined) {
  const own = (shop?.cover ?? standard)?.[size].webp;
  if (own) return { uri: own } satisfies ImageSource;
  const code = shop?.cuisines?.find((c) => photos[c.code])?.code;
  return code ? photos[code] : everyday;
}

export function Favorite({ id }: { id: string }) {
  const { t } = useApp(),
    user = useSession(),
    saved = useFavorites().has(id);
  return (
    <IconBtn
      icon={Heart}
      active={saved}
      label={saved ? t('Fjern favorit', 'Remove favourite') : t('Gem favorit', 'Save favourite')}
      on={() => (user ? void toggleFavorite(id).catch(() => undefined) : go('/login'))}
    />
  );
}
export function Rating({ value }: { value: { average: number; count: number } | null }) {
  const { t, lang } = useApp();
  if (!value) return <Tag text={t('Ny', 'New')} />;
  return (
    <Row style={{ gap: 4 }}>
      <Star color="#f5a524" fill="#f5a524" size={17} />
      <T b size={14}>
        {value.average.toFixed(1).replace('.', lang ? '.' : ',')}
      </T>
    </Row>
  );
}
export function useKroner() {
  const { lang, money } = useApp();
  return (ore: number) => (ore % 100 ? money(ore) : lang ? 'DKK ' + ore / 100 : ore / 100 + ' kr.');
}
export function Info({
  etaMin,
  etaMax,
  fee,
  pickup,
  style,
}: {
  etaMin: number | null;
  etaMax: number | null;
  fee: number | null;
  pickup: boolean;
  style: string;
}) {
  const { t } = useApp(),
    kr = useKroner();
  const parts = [
    etaMin != null && { icon: Clock, text: `${etaMin}–${etaMax} min` },
    pickup
      ? { icon: Store, text: t('Afhentning', 'Pickup') }
      : fee != null && { icon: Bike, text: fee ? kr(fee) : t('Gratis', 'Free') },
    !!style && { icon: null, text: style },
  ].filter((p) => !!p);
  return (
    <Row style={{ gap: 6, flexWrap: 'wrap' }}>
      {parts.map(({ icon: Icon, text }, i) => (
        <Row key={text} style={{ gap: 6 }}>
          {i > 0 && <T color={C.line}>│</T>}
          {Icon && <Icon size={16} color={C.muted} />}
          <T size={13} color={C.muted}>
            {text}
          </T>
        </Row>
      ))}
    </Row>
  );
}
/** "Åbner 16.00" today, "Åbner man. 28. dec. 16.00" later. */
export function useOpens() {
  const { t, lang } = useApp();
  return (next: string | null | undefined) =>
    next
      ? t('Åbner ', 'Opens ') + (dayKey(next) === dayKey(Date.now()) ? '' : day(next, lang) + ' ') + clock(next, lang)
      : t('Lukket', 'Closed');
}
export function ShopCard({ shop: s, pickup, note }: { shop: Shop; pickup: boolean; note?: string }) {
  const { t, lang } = useApp(),
    kr = useKroner(),
    opens = useOpens(),
    coverFor = useCover();
  const style = s.cuisines
    .slice(0, 2)
    .map((c) => nameOf(c, lang))
    .join(', ');
  const tag = !s.status.open
    ? opens(s.status.nextOpenAt)
    : !pickup && s.deliveryFeeOre === 0
      ? t('Gratis levering', 'Free delivery')
      : t('Åben', 'Open');
  const offer = s.badges.includes('offer');
  return (
    <Card style={{ padding: 0, overflow: 'hidden', gap: 0 }}>
      <Tap
        on={() => router.push({ pathname: '/restaurant', params: { slug: s.slug } })}
        label={[
          s.name,
          tag,
          offer && t('tilbud', 'offer'),
          s.rating && t('bedømt ', 'rated ') + s.rating.average,
          `${s.etaMin}–${s.etaMax} min`,
          !pickup && s.deliveryFeeOre != null && t('levering ', 'delivery ') + kr(s.deliveryFeeOre),
          style,
        ]
          .filter(Boolean)
          .join(', ')}
      >
        <View style={{ opacity: s.status.open ? 1 : 0.6 }}>
          <Pic src={coverFor(s)} h={167} r={0} />
        </View>
        <View style={{ padding: 15, gap: 6 }}>
          <Row>
            <T size={19} b style={{ flex: 1 }}>
              {s.name}
            </T>
            <Rating value={s.rating} />
          </Row>
          <Info etaMin={s.etaMin} etaMax={s.etaMax} fee={s.deliveryFeeOre} pickup={pickup} style={style} />
          {!pickup && !!s.minOrderOre && (
            <T size={12} color={C.muted}>
              Minimum {kr(s.minOrderOre)}
            </T>
          )}
          {note ? (
            <T size={13} color={C.accent} b lines={2}>
              {note}
            </T>
          ) : null}
        </View>
      </Tap>
      <View style={{ position: 'absolute', top: 11, right: 11 }}>
        <Favorite id={s.id} />
      </View>
      <View style={{ position: 'absolute', top: 13, left: 12, right: 66 }} pointerEvents="none">
        <Row style={{ gap: 6, flexWrap: 'wrap' }}>
          <Tag text={tag} ok={s.status.open} />
          {offer && <OfferTag />}
        </Row>
      </View>
    </Card>
  );
}
