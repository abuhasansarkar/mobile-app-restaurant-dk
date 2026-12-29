import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { CircleHelp, ImagePlus, Phone, Star, X } from 'lucide-react-native';
import { api, message, site, useSession } from '../api/client';
import { useAction, useResource } from '../api/hooks';
import { PHOTOS_MAX, pickPhotos, uploadComplaintPhoto } from '../api/photos';
import { isDone, reportable } from '../logic/orders';
import { dateTime } from '../logic/time';
import { useApp } from '../store';
import { Btn, C, Card, Chip, Choice, Field, go, Head, IconBtn, Page, Pic, Row, T, Tag, Tap } from '../ui';
import { EmptyLabel, ErrorText, Notice, Result, Skeleton } from './common';
import { readCheckout } from './orders';

type Text = [da: string, en: string];
type Category = 'missing_item' | 'wrong_order' | 'late' | 'quality' | 'payment' | 'driver' | 'restaurant' | 'other';
const CATEGORIES: Record<Category, Text> = {
  missing_item: ['Manglende vare', 'Missing item'],
  wrong_order: ['Forkert ordre', 'Wrong order'],
  late: ['Forsinket', 'Late'],
  quality: ['Kvalitet', 'Quality'],
  payment: ['Betaling', 'Payment'],
  driver: ['Bud', 'Driver'],
  restaurant: ['Restaurant', 'Restaurant'],
  other: ['Andet', 'Other'],
};
const CASE: Record<'open' | 'in_progress' | 'resolved', Text> = {
  open: ['Åben', 'Open'],
  in_progress: ['Under behandling', 'In progress'],
  resolved: ['Løst', 'Resolved'],
};

export function Support() {
  const { id, order: orderId } = useLocalSearchParams<{ id?: string; order?: string }>(),
    { t, lang } = useApp();
  if (!id || !orderId)
    return (
      <Page>
        <Head title={t('Hjælp', 'Help')} />
        <Card>
          <T b size={20}>
            {t('Hvad skal jeg betale?', 'What will I pay?')}
          </T>
          <T>
            {t(
              'Mad, levering og eventuelle gebyrer vises for hvert sted, før du bestiller.',
              'Food, delivery and any fees are listed for each restaurant before you order.',
            )}
          </T>
          <T b size={20}>
            {t('Er der noget galt med en ordre?', 'Is something wrong with an order?')}
          </T>
          <T>
            {t(
              'Vælg ordren, og skriv til os. Haster det, så ring til restauranten.',
              'Choose the order and write to us. If it’s urgent, call the restaurant.',
            )}
          </T>
          <Btn title={t('Vælg en ordre', 'Choose an order')} on={() => go('/orders')} />
          <Choice
            link
            icon={CircleHelp}
            title={t('Alle spørgsmål og svar', 'All questions and answers')}
            on={() => void WebBrowser.openBrowserAsync(site + (lang ? '/en' : '') + '/help')}
          />
        </Card>
      </Page>
    );
  return <OrderHelp key={orderId} checkoutId={id} orderId={orderId} />;
}
function OrderHelp({ checkoutId, orderId }: { checkoutId: string; orderId: string }) {
  const { t, lang } = useApp(),
    user = useSession();
  const state = useResource(async () => {
    const path = { params: { path: { orderId } } };
    const [checkout, cases, reviews] = await Promise.all([
      readCheckout(checkoutId),
      api.GET('/api/v1/orders/{orderId}/complaints', path),
      user ? api.GET('/api/v1/me/reviews') : null,
    ]);
    return {
      order: checkout.orders.find((o) => o.id === orderId) ?? null,
      cases: cases.data!.items,
      review: reviews?.data?.items.find((r) => r.orderId === orderId),
    };
  }, 'help/' + orderId);
  const reload = () => state.reload(true);
  return (
    <Page refresh={reload}>
      <Head title={t('Hjælp', 'Help')} />
      <Result state={state} loading={<Skeleton h={220} rows={2} />}>
        {({ order: o, cases, review }) =>
          o ? (
            <>
              <Tag text={o.restaurant.name + ' · #' + o.orderNumber} />
              {o.restaurant.phone && (
                <Card>
                  <Choice
                    link
                    icon={Phone}
                    title={t('Haster det? Ring til restauranten', 'Urgent? Call the restaurant')}
                    on={() => void Linking.openURL('tel:' + o.restaurant.phone)}
                  />
                </Card>
              )}
              {user && isDone(o.status) && !review && <Review orderId={orderId} done={reload} />}
              {review && (
                <Card>
                  <T b size={18}>
                    {t('Din anmeldelse', 'Your review')}
                  </T>
                  <T color={C.accent}>{'★'.repeat(review.rating)}</T>
                  {review.comment ? <T>{review.comment}</T> : null}
                  {review.status === 'pending' && <Tag text={t('Tjekkes, før den vises', 'Checked before it’s shown')} />}
                  {review.reply ? (
                    <T size={14} color={C.muted}>
                      {o.restaurant.name}: {review.reply.text}
                    </T>
                  ) : null}
                </Card>
              )}
              {cases.map((c) => (
                <Notice
                  key={c.id}
                  good={c.status === 'resolved'}
                  title={t(...CATEGORIES[c.category]) + ' · ' + t(...CASE[c.status])}
                  text={t('Sendt ', 'Sent ') + dateTime(c.createdAt, lang)}
                />
              ))}
              {reportable(o) && !cases.some((c) => c.status !== 'resolved') && <Report orderId={orderId} done={reload} />}
              {!reportable(o) && !cases.length && !isDone(o.status) && (
                <EmptyLabel
                  text={t(
                    'Når restauranten har accepteret ordren, kan du rapportere et problem her.',
                    'Once the restaurant accepts the order you can report a problem here.',
                  )}
                />
              )}
            </>
          ) : (
            <EmptyLabel text={t('Ordren findes ikke.', 'Order not found.')} />
          )
        }
      </Result>
    </Page>
  );
}
function Review({ orderId, done }: { orderId: string; done: () => Promise<void> }) {
  const { t } = useApp(),
    act = useAction(),
    [stars, setStars] = useState(0),
    [text, setText] = useState('');
  return (
    <Card>
      <T b size={18}>
        {t('Hvordan var maden?', 'How was the food?')}
      </T>
      <Row style={{ gap: 3 }}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Tap key={i} label={i + t(' ud af 5 stjerner', ' out of 5 stars')} selected={stars === i} on={() => setStars(i)}>
            <Star size={30} color={stars >= i ? C.accent : C.muted} fill={stars >= i ? '#f5a524' : 'none'} />
          </Tap>
        ))}
      </Row>
      <Field title={t('Din anmeldelse (valgfri)', 'Your review (optional)')} value={text} onChangeText={setText} multiline maxLength={1000} />
      <ErrorText error={act.error} />
      <Btn
        title={t('Send anmeldelse', 'Send review')}
        disabled={!stars}
        busy={act.busy}
        on={() =>
          void act.run(async () => {
            await api.POST('/api/v1/orders/{orderId}/review', {
              params: { path: { orderId } },
              body: { rating: stars, comment: text.trim() || undefined },
            });
            await done();
          })
        }
      />
    </Card>
  );
}
type Photo = { key: number; uri: string; state: 'sending' | 'done' | 'failed'; id?: string; error?: unknown };
/** F32: up to three photos. Each is sent at once, so sending the report itself is quick. */
function Photos({
  orderId,
  photos,
  change,
}: {
  orderId: string;
  photos: Photo[];
  change: (update: (old: Photo[]) => Photo[]) => void;
}) {
  const { t } = useApp(),
    act = useAction(),
    next = useRef(0),
    room = PHOTOS_MAX - photos.length;
  const add = () =>
    void act.run(async () => {
      const picked = (await pickPhotos(room)).map((asset) => ({ asset, key: next.current++ }));
      change((old) => [...old, ...picked.map(({ asset, key }) => ({ key, uri: asset.uri, state: 'sending' as const }))]);
      for (const { asset, key } of picked) {
        const patch = (p: Partial<Photo>) => change((old) => old.map((x) => (x.key === key ? { ...x, ...p } : x)));
        try {
          patch({ id: await uploadComplaintPhoto(orderId, asset), state: 'done' });
        } catch (error) {
          patch({ state: 'failed', error });
        }
      }
    });
  return (
    <View style={{ gap: 10 }}>
      <T b size={14}>
        {t('Billeder (valgfri)', 'Photos (optional)')}
      </T>
      {photos.length > 0 && (
        <Row style={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
          {photos.map((p, i) => (
            <View key={p.key} style={{ width: 96, gap: 4 }}>
              <View style={{ opacity: p.state === 'done' ? 1 : 0.5 }}>
                <Pic src={{ uri: p.uri }} h={96} w={96} />
              </View>
              {p.state === 'sending' && (
                <View
                  accessible
                  accessibilityLabel={t('Sender billedet…', 'Sending the photo…')}
                  style={{ position: 'absolute', top: 38, left: 38 }}
                >
                  <ActivityIndicator color={C.accent} />
                </View>
              )}
              <View style={{ position: 'absolute', top: 2, right: 2 }}>
                <IconBtn
                  icon={X}
                  label={t(`Fjern billede ${i + 1}`, `Remove photo ${i + 1}`)}
                  on={() => change((old) => old.filter((x) => x.key !== p.key))}
                />
              </View>
              {p.error ? (
                <T size={12} color={C.red}>
                  {message(p.error, t)}
                </T>
              ) : null}
            </View>
          ))}
        </Row>
      )}
      <ErrorText error={act.error} />
      {room > 0 && <Btn alt icon={ImagePlus} busy={act.busy} title={t('Tilføj billede', 'Add photo')} on={add} />}
      <T size={13} color={C.muted}>
        {t('Højst 3 billeder. Kun vores support kan se dem.', 'At most 3 photos. Only our support can see them.')}
      </T>
    </View>
  );
}
function Report({ orderId, done }: { orderId: string; done: () => Promise<void> }) {
  const { t } = useApp(),
    act = useAction(),
    [open, setOpen] = useState(false),
    [photos, setPhotos] = useState<Photo[]>([]),
    [category, setCategory] = useState<Category | null>(null),
    [text, setText] = useState('');
  const short = text.trim().length < 10;
  return (
    <Card>
      <Choice title={t('Rapportér et problem', 'Report a problem')} selected={open} on={() => setOpen(!open)} />
      {open && (
        <>
          <Row style={{ flexWrap: 'wrap' }}>
            {(Object.keys(CATEGORIES) as Category[]).map((c) => (
              <Chip key={c} label={t(...CATEGORIES[c])} active={category === c} on={() => setCategory(c)} />
            ))}
          </Row>
          <Field title={t('Din besked', 'Your message')} value={text} onChangeText={setText} multiline maxLength={2000} />
          <T size={13} color={C.muted}>
            {t('Skriv mindst 10 tegn. Vi svarer på e-mail eller SMS.', 'Write at least 10 characters. We reply by email or text.')}
          </T>
          <Photos orderId={orderId} photos={photos} change={setPhotos} />
          <ErrorText error={act.error} />
          <Btn
            title={t('Send', 'Send')}
            disabled={!category || short || photos.some((p) => p.state === 'sending')}
            busy={act.busy}
            on={() =>
              void act.run(async () => {
                await api.POST('/api/v1/orders/{orderId}/complaints', {
                  params: { path: { orderId } },
                  body: { category: category!, message: text.trim(), photoIds: photos.flatMap((p) => (p.id ? [p.id] : [])) },
                });
                await done();
              })
            }
          />
        </>
      )}
    </Card>
  );
}
