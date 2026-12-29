import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Send } from 'lucide-react-native';
import { api, ApiError, useGuest, useSession } from '../api/client';
import { useAction, useResource } from '../api/hooks';
import { useLive } from '../api/realtime';
import { dateTime } from '../logic/time';
import { useApp } from '../store';
import { C, Head, Page, Row, T, Tap } from '../ui';
import { EmptyLabel, ErrorText, Notice, Result, SignIn, Skeleton } from './common';

const MESSAGE_MAX = 1000;
/** F38: messages between the customer (or guest) and the restaurant about one order. */
export function Chat() {
  const { id = '', order: orderId = '', name } = useLocalSearchParams<{ id: string; order: string; name?: string }>(),
    { t, lang } = useApp(),
    user = useSession(),
    guest = useGuest(),
    act = useAction(),
    [text, setText] = useState('');
  const path = { params: { path: { orderId } } };
  const state = useResource(async () => (await api.GET('/api/v1/orders/{orderId}/messages', path)).data!, 'chat/' + orderId, 15000);
  useLive(['order.message'], () => void state.reload(true), 'checkout:' + id);
  const value = text.trim();
  const send = () =>
    void act.run(async () => {
      if (!value) return;
      try {
        const { data } = await api.POST('/api/v1/orders/{orderId}/messages', { ...path, body: { text: value } });
        setText('');
        if (data) state.mutate(data);
      } catch (error) {
        if (error instanceof ApiError && error.code === 'ORDER_CHAT_CLOSED') await state.reload(true);
        throw error;
      }
    });
  return (
    <Page
      toEnd
      refresh={() => state.reload(true)}
      footer={
        state.data?.open ? (
          <>
            <ErrorText error={act.error} />
            <Row style={{ alignItems: 'flex-end' }}>
              <TextInput
                accessibilityLabel={t('Besked', 'Message')}
                placeholder={t('Skriv en besked…', 'Write a message…')}
                placeholderTextColor="#6b5e52"
                value={text}
                onChangeText={setText}
                multiline
                maxLength={MESSAGE_MAX}
                style={{
                  flex: 1,
                  minHeight: 50,
                  maxHeight: 130,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: '#8c7e70',
                  backgroundColor: C.white,
                  paddingHorizontal: 13,
                  paddingVertical: 12,
                  fontFamily: 'Inter',
                  fontSize: 16,
                  color: C.ink,
                }}
              />
              <Tap
                label={t('Send', 'Send')}
                disabled={!value || act.busy}
                on={send}
                style={{ backgroundColor: C.orange, borderRadius: 14, minHeight: 50, minWidth: 50, alignItems: 'center' }}
              >
                <Send size={21} color="white" />
              </Tap>
            </Row>
          </>
        ) : undefined
      }
    >
      <Head title={name || t('Beskeder', 'Messages')} />
      {!user && !guest ? (
        <SignIn text={t('Log ind med den konto, du bestilte med.', 'Sign in with the account you ordered with.')} />
      ) : (
        <Result state={state} loading={<Skeleton h={60} rows={4} />}>
          {(d) => (
            <>
              {d.open && (
                <T size={14} color={C.muted}>
                  {t('Skriv til restauranten om din ordre. Haster det, så ring.', 'Write to the restaurant about your order. If it’s urgent, call.')}
                </T>
              )}
              {!d.items.length && (
                <EmptyLabel text={d.open ? t('Ingen beskeder endnu.', 'No messages yet.') : t('Der er ingen beskeder at vise.', 'There are no messages to show.')} />
              )}
              <View accessibilityLiveRegion="polite" style={{ gap: 12 }}>
                {d.items.map((m) => {
                  const mine = m.from === 'customer';
                  return (
                    <View key={m.id} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', alignItems: mine ? 'flex-end' : 'flex-start', maxWidth: '85%', gap: 3 }}>
                      <View
                        accessible
                        accessibilityLabel={(mine ? t('Dig: ', 'You: ') : t('Restauranten: ', 'Restaurant: ')) + m.text}
                        style={{
                          backgroundColor: mine ? C.orange : C.white,
                          borderWidth: 1,
                          borderColor: mine ? C.orange : C.line,
                          borderRadius: 16,
                          paddingHorizontal: 13,
                          paddingVertical: 9,
                        }}
                      >
                        <T color={mine ? C.white : C.ink}>{m.text}</T>
                      </View>
                      <T size={12} color={C.muted}>
                        {dateTime(m.sentAt, lang)}
                        {mine && m.readAt ? t(' · Læst', ' · Read') : ''}
                      </T>
                    </View>
                  );
                })}
              </View>
              {!d.open && (
                <Notice text={t('Beskeder lukker 24 timer efter, at ordren er afsluttet.', 'Messages close 24 hours after the order has ended.')} />
              )}
            </>
          )}
        </Result>
      )}
    </Page>
  );
}
