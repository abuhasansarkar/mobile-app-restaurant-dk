import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { CreditCard } from 'lucide-react-native';
import { api, ApiError } from '../api/client';
import { useAction, useResource } from '../api/hooks';
import { useLive } from '../api/realtime';
import { PAYMENT_STATUS } from '../logic/orders';
import { isOnline, paymentOutcome, safePaymentUrl } from '../logic/payment';
import { useApp } from '../store';
import { Btn, C, Card, go, Head, Page, Split, T, Tag } from '../ui';
import { ErrorText, Notice, Result, Skeleton } from './common';

export const readPayment = async (checkoutId: string) =>
  (await api.GET('/api/v1/checkouts/{checkoutId}/payment-status', { params: { path: { checkoutId } } })).data!;

/** The provider's own page, in the system browser: this app never sees a card number. */
export async function openPayment(url: string | null) {
  const safe = safePaymentUrl(url);
  if (!safe) throw new ApiError('PAYMENT_PROVIDER_ERROR', 503);
  if (Platform.OS === 'web') window.location.assign(safe);
  // Closes by itself when the website's return page links back to the app.
  else await WebBrowser.openAuthSessionAsync(safe, 'restaurantdk://');
}
/** Payment (design 17). The browser coming back proves nothing: the server's answer decides. */
export function Payment() {
  const { id = '', open } = useLocalSearchParams<{ id: string; open?: string }>(),
    { t, money } = useApp(),
    act = useAction(),
    [asked, setAsked] = useState(0),
    [now, tick] = useState(0),
    started = useRef(false);
  const waiting = asked > 0 && now - asked < 60_000;
  const state = useResource(() => readPayment(id), 'payment/' + id, waiting ? 2000 : 15000);
  useLive(['order.updated'], () => void state.reload(true), 'checkout:' + id);
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => tick(Date.now()), 5000);
    return () => clearInterval(timer);
  }, [waiting]);
  const outcome = state.data && paymentOutcome(state.data);
  const pay = (url: string | null) =>
    void act.run(async () => {
      await openPayment(url);
      const at = Date.now();
      setAsked(at);
      tick(at);
      await state.reload(true);
    });
  const url = outcome?.url ?? null;
  // Straight from "order and pay": open the payment page once.
  useEffect(() => {
    if (open !== '1' || started.current || !url || AppState.currentState !== 'active') return;
    started.current = true;
    router.setParams({ open: '' });
    pay(url);
  });
  const orders = state.data?.orders.filter((o) => isOnline(o.paymentMethod)) ?? [],
    left = orders.filter((o) => ['pending', 'failed', 'unpaid'].includes(o.paymentStatus) && o.orderStatus === 'awaiting_payment'),
    next = left[0]?.orderId;
  const follow = () => router.replace({ pathname: '/tracking', params: { id } });
  return (
    <Page refresh={() => state.reload(true)}>
      <Head title={t('Betaling', 'Payment')} on={() => go('/orders', undefined, true)} />
      <Result state={state} loading={<Skeleton h={120} rows={3} />}>
        {() => (
          <>
            {left.length > 0 ? (
              <T size={26} b>
                {t('Til betaling', 'Remaining')} · {money(left.reduce((n, o) => n + o.amountOre, 0))}
              </T>
            ) : (
              <T size={26} b>
                {outcome?.kind === 'paid' ? t('Betalingen er gennemført', 'Payment complete') : t('Betaling', 'Payment')}
              </T>
            )}
            {outcome?.kind === 'waiting' && waiting && (
              <Notice text={t('Vi venter på, at betalingen bliver bekræftet …', 'Waiting for the payment to be confirmed …')} />
            )}
            {outcome?.kind === 'failed' && (
              <Notice
                bad
                title={t('Betalingen gik ikke igennem', 'The payment didn’t go through')}
                text={
                  outcome.url
                    ? t('Der er ikke trukket penge. Prøv igen.', 'You haven’t been charged. Try again.')
                    : t('Der er ikke trukket penge. Bestil igen for at betale på en anden måde.', 'You haven’t been charged. Order again to pay another way.')
                }
              />
            )}
            {outcome?.kind === 'expired' && (
              <Notice
                bad
                title={t('Tiden til betaling er udløbet', 'The time to pay has run out')}
                text={t('Bestillingen er annulleret, og der er ikke trukket penge.', 'The order was cancelled and you haven’t been charged.')}
              />
            )}
            {outcome?.kind === 'partial' && (
              <Notice
                title={t('Kun nogle betalinger gik igennem', 'Only some payments went through')}
                text={t('De betalte ordrer er sendt til restauranterne.', 'The paid orders have gone to the restaurants.')}
              />
            )}
            {orders.map((o) => (
              <Card key={o.orderId}>
                <Split b name={o.restaurantName} value={money(o.amountOre)} />
                {o.paymentStatus === 'paid' ? (
                  <Tag text={t('Betalt', 'Paid')} ok />
                ) : o.orderId === next && outcome?.url ? (
                  <Btn icon={CreditCard} busy={act.busy} title={t('Gå til betaling', 'Go to payment')} on={() => pay(outcome.url)} />
                ) : (
                  <Tag
                    text={
                      o.orderStatus === 'awaiting_payment' && left.length > 1
                        ? t('Betales bagefter', 'Paid next')
                        : t(...(PAYMENT_STATUS[o.paymentStatus] ?? ['Afventer', 'Pending']))
                    }
                  />
                )}
              </Card>
            ))}
            <ErrorText error={act.error} />
            {left.length > 0 && (
              <T size={13} color={C.muted}>
                {t(
                  'Restauranten får først ordren, når den er betalt. Ubetalte ordrer annulleres automatisk.',
                  'The restaurant gets the order once it’s paid. Unpaid orders are cancelled automatically.',
                )}
              </T>
            )}
            <Btn
              alt={left.length > 0}
              title={left.length ? t('Fortsæt senere', 'Continue later') : t('Følg ordre', 'Track order')}
              on={() => (left.length ? go('/orders', undefined, true) : follow())}
            />
          </>
        )}
      </Result>
    </Page>
  );
}
