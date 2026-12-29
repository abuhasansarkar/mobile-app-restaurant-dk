import { View } from 'react-native';
import { router } from 'expo-router';
import { Gift, Stamp } from 'lucide-react-native';
import { api, useSession } from '../api/client';
import { useResource } from '../api/hooks';
import { day } from '../logic/time';
import { useApp } from '../store';
import { Btn, C, Card, Choice, go, Head, Page, Row, T, Tap } from '../ui';
import { useKroner } from './cards';
import { EmptyLabel, Result, SignIn, Skeleton } from './common';

/** F40: stamp cards at restaurants, and the discounts earned with them. */
const readRewards = async () => (await api.GET('/api/v1/me/rewards')).data!;
type Reward = { type: 'fixed' | 'percent'; amountOre: number | null; percent: number | null; maxDiscountOre: number | null };
export type Loyalty = { ordersRequired: number; minOrderOre: number; reward: Reward };

/** "50 kr. rabat" / "20 % rabat (højst 75 kr.)" */
export function useRewardText() {
  const { t } = useApp(),
    kr = useKroner();
  return (r: Reward) =>
    r.type === 'fixed'
      ? t(`${kr(r.amountOre ?? 0)} rabat`, `${kr(r.amountOre ?? 0)} off`)
      : t(`${r.percent ?? 0} % rabat`, `${r.percent ?? 0}% off`) +
        (r.maxDiscountOre ? t(` (højst ${kr(r.maxDiscountOre)})`, ` (at most ${kr(r.maxDiscountOre)})`) : '');
}
export function useLoyaltyTerms() {
  const { t } = useApp(),
    kr = useKroner(),
    text = useRewardText();
  return (l: Loyalty) =>
    t(`Efter ${l.ordersRequired} ordrer får du ${text(l.reward)}.`, `After ${l.ordersRequired} orders you get ${text(l.reward)}.`) +
    (l.minOrderOre ? t(` Gælder ordrer på mindst ${kr(l.minOrderOre)}.`, ` For orders of at least ${kr(l.minOrderOre)}.`) : '');
}
function Stamps({ stamps, total }: { stamps: number; total: number }) {
  const { t } = useApp();
  return (
    <View style={{ gap: 8 }}>
      {total <= 12 ? (
        <Row style={{ flexWrap: 'wrap', gap: 7 }}>
          {Array.from({ length: total }, (_, i) => {
            const got = i < stamps,
              Icon = i === total - 1 ? Gift : Stamp;
            return (
              <View
                key={i}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  borderWidth: 2,
                  borderStyle: i === total - 1 && !got ? 'dashed' : 'solid',
                  borderColor: got || i === total - 1 ? C.orange : C.line,
                  backgroundColor: got ? C.orange : C.white,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon size={16} color={got ? C.white : i === total - 1 ? C.accent : '#a8a29e'} />
              </View>
            );
          })}
        </Row>
      ) : (
        <View style={{ height: 8, borderRadius: 4, backgroundColor: C.soft, overflow: 'hidden' }}>
          <View style={{ height: 8, width: `${Math.round((stamps / total) * 100)}%`, backgroundColor: C.orange }} />
        </View>
      )}
      <T b size={14}>
        {t(`${stamps} af ${total} stempler`, `${stamps} of ${total} stamps`)}
      </T>
    </View>
  );
}
export function Rewards() {
  const { t, lang } = useApp(),
    user = useSession(),
    text = useRewardText(),
    terms = useLoyaltyTerms();
  const state = useResource(async () => (user ? await readRewards() : { cards: [], rewards: [] }), 'rewards');
  const open = (slug: string) => router.push({ pathname: '/restaurant', params: { slug } });
  return (
    <Page refresh={() => state.reload(true)}>
      <Head title={t('Stempelkort', 'Stamp cards')} />
      {!user ? (
        <SignIn text={t('Saml stempler hos dine restauranter, og få rabat.', 'Collect stamps at your restaurants and get a discount.')} />
      ) : (
        <Result state={state} loading={<Skeleton h={150} rows={2} />}>
          {(d) =>
            !d.cards.length && !d.rewards.length ? (
              <EmptyLabel
                title={t('Ingen stempler endnu', 'No stamps yet')}
                text={t(
                  'Nogle restauranter giver et stempel for hver ordre. Du kan se det på restaurantens side.',
                  'Some restaurants give a stamp for every order. You can see it on the restaurant’s page.',
                )}
                action={t('Find mad', 'Find food')}
                on={() => go('/', undefined, true)}
              />
            ) : (
              <>
                {d.rewards.length > 0 && (
                  <T b size={22}>
                    {t('Klar til brug', 'Ready to use')}
                  </T>
                )}
                {d.rewards.map((r) => (
                  <Card key={r.id} style={{ backgroundColor: '#fff3ea', borderColor: C.orange }}>
                    <Row>
                      <Gift size={24} color={C.accent} />
                      <View style={{ flex: 1 }}>
                        <T b size={18}>
                          {text(r)}
                        </T>
                        <T>{r.restaurant.name}</T>
                      </View>
                    </Row>
                    <T size={13} color={C.muted}>
                      {(r.validUntil ? t('Gælder til ', 'Valid until ') + day(r.validUntil, lang) + ' · ' : '') +
                        t('Vælg den, når du bestiller.', 'Choose it when you order.')}
                    </T>
                    <Btn title={t('Bestil nu', 'Order now')} on={() => open(r.restaurant.slug)} />
                  </Card>
                ))}
                {d.cards.length > 0 && (
                  <T b size={22}>
                    {t('Dine kort', 'Your cards')}
                  </T>
                )}
                {d.cards.map((c) => (
                  <Tap key={c.restaurant.id} on={() => open(c.restaurant.slug)}>
                    <Card>
                      <T b size={18}>
                        {c.restaurant.name}
                      </T>
                      <Stamps stamps={c.stamps} total={c.ordersRequired} />
                      <T size={13} color={C.muted}>
                        {terms(c)}
                      </T>
                    </Card>
                  </Tap>
                ))}
              </>
            )
          }
        </Result>
      )}
    </Page>
  );
}
/** Rewards that fit the restaurants of this cart, one tap to use. A reward is a personal code. */
export function RewardPick({ restaurants }: { restaurants: string[] }) {
  const { t, coupons, setCoupons } = useApp(),
    user = useSession(),
    text = useRewardText();
  const state = useResource(async () => (user ? await readRewards() : { cards: [], rewards: [] }), 'rewards');
  const fits = state.data?.rewards.filter((r) => restaurants.includes(r.restaurant.id) && !coupons[r.restaurant.id]) ?? [];
  return fits.map((r) => (
    <Choice
      key={r.id}
      icon={Gift}
      title={t('Brug stempelkort: ', 'Use stamp card: ') + text(r) + (restaurants.length > 1 ? ' · ' + r.restaurant.name : '')}
      on={() => setCoupons({ ...coupons, [r.restaurant.id]: r.code })}
    />
  ));
}
/** On the restaurant's page: that it has a stamp card, and what it gives. */
export function LoyaltyBanner({ loyalty }: { loyalty: Loyalty }) {
  const { t } = useApp(),
    terms = useLoyaltyTerms();
  return (
    <Tap on={() => go('/rewards')} label={t('Stempelkort. ', 'Stamp card. ') + terms(loyalty)}>
      <Card style={{ backgroundColor: '#fff3ea', borderColor: '#f5cfae' }}>
        <Row>
          <Gift size={22} color={C.accent} />
          <View style={{ flex: 1 }}>
            <T b>{t('Stempelkort', 'Stamp card')}</T>
            <T size={13}>{terms(loyalty)}</T>
          </View>
        </Row>
      </Card>
    </Tap>
  );
}
