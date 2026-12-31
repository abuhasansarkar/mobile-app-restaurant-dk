import { View } from 'react-native';
import { TicketPercent } from 'lucide-react-native';
import { beforeTotal, dishPrice, offerEnds, offerLater, saved } from '../logic/offers';
import { useApp } from '../store';
import { C, Row, T } from '../ui';
import { nameOf } from './common';

/*
 * Timed offers (F42) on the customer's screens. ⚖️ `Before` gets only a before price the API sent.
 */
type Name = { nameDa: string; nameEn: string | null };
type Dish = Parameters<typeof dishPrice>[0] & {
  offer?: Name & { endsAt: string };
  upcomingOffer?: Name & { startsAt: string; endsAt: string; priceOre: number };
};
/** The red tag: the offer's name, or just "Tilbud". */
export function OfferTag({ offer }: { offer?: Name }) {
  const { t, lang } = useApp();
  return (
    <Row
      style={{
        gap: 5,
        alignSelf: 'flex-start',
        flexShrink: 1,
        backgroundColor: C.red,
        borderRadius: 20,
        paddingHorizontal: 10,
        paddingVertical: 5,
      }}
    >
      <TicketPercent size={14} color={C.white} />
      <T b size={12} color={C.white} lines={1}>
        {offer ? nameOf(offer, lang) : t('Tilbud', 'Offer')}
      </T>
    </Row>
  );
}
export function Before({ ore }: { ore: number }) {
  const { money } = useApp();
  return (
    <T size={13} color={C.muted} style={{ textDecorationLine: 'line-through' }}>
      {money(ore)}
    </T>
  );
}
/** What a dish costs now, with its before price when there is one, and how long that lasts. */
export function useDishPrice() {
  const { t, lang, money } = useApp();
  return (d: Dish) => {
    const { ore, before, from } = dishPrice(d);
    return {
      price: (from ? t('Fra ', 'From ') : '') + money(ore),
      before,
      offer: d.offer,
      when: d.offer
        ? offerEnds(d.offer.endsAt, lang)
        : d.upcomingOffer
          ? offerLater(d.upcomingOffer, money(d.upcomingOffer.priceOre), lang)
          : undefined,
    };
  };
}
export function DishOffer({ dish }: { dish: Dish }) {
  const { price, before, when } = useDishPrice()(dish),
    { t, money } = useApp(),
    offer = dish.offer ?? dish.upcomingOffer;
  if (!offer) return null;
  return (
    <View style={{ gap: 6 }}>
      <OfferTag offer={offer} />
      {dish.offer && (
        <View accessible accessibilityLabel={price + (before ? ', ' + t('før ', 'before ') + money(before) : '')}>
          <Row style={{ alignItems: 'baseline', flexWrap: 'wrap' }}>
            <T b size={19} color={C.red}>
              {price}
            </T>
            {before ? <Before ore={before} /> : null}
          </Row>
        </View>
      )}
      <T size={13} b={!!dish.offer} color={dish.offer ? C.red : C.muted}>
        {when}
      </T>
    </View>
  );
}

type Line = Parameters<typeof saved>[0][number] & { offer: Name | null };
/** Under a line of a cart or an order: its offer and what the line cost before. */
export function LineOffer({ line }: { line: Line }) {
  const { t, money } = useApp(),
    before = beforeTotal(line);
  if (!line.offer) return null;
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <OfferTag offer={line.offer} />
      {before ? (
        <View accessible accessibilityLabel={t('Før ', 'Before ') + money(before)}>
          <Before ore={before} />
        </View>
      ) : null}
    </Row>
  );
}
/** Under the total, not among the amounts that make it up: the prices already are the lower ones. */
export function Saving({ lines, past = false }: { lines: Line[]; past?: boolean }) {
  const { t, money } = useApp(),
    ore = saved(lines);
  if (!ore) return null;
  return (
    <T size={13} b color={C.green}>
      {(past ? t('Du sparede ', 'You saved ') : t('Du sparer ', 'You save ')) + money(ore)}
    </T>
  );
}
