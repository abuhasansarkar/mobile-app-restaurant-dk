import { useState } from 'react';
import { Share, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Lock, LockOpen, Share2, Users, Utensils, X } from 'lucide-react-native';
import { api, site, useSession } from '../api/client';
import { GROUP_NAME_MAX, GROUP_POLL, groupGone, joinGroup, readGroup, setGroupQty, type GroupOrder } from '../api/group';
import { useAction, useResource } from '../api/hooks';
import { useApp } from '../store';
import { Btn, C, Card, Choice, Field, go, Head, IconBtn, Page, Qty, Row, Split, T, Tag } from '../ui';
import {
  cartKey,
  Confirm,
  EmptyLabel,
  ErrorText,
  lineDetails,
  nameOf,
  Notice,
  readCart,
  Result,
  Skeleton,
  type Cart,
} from './common';
import { LineOffer } from './offer';

export type HostGroup = Cart['groupOrders'][number];
/** Opens the group order of a restaurant, or the screen that starts one. */
export function GroupChoice({ restaurantId, name, group }: { restaurantId: string; name: string; group?: HostGroup }) {
  const { t } = useApp();
  return (
    <Choice
      link
      icon={Users}
      title={group ? t('Fællesordre', 'Group order') + ` (${group.participants.length + 1})` : t('Bestil sammen med andre', 'Order together with others')}
      on={() => router.push({ pathname: '/group-host', params: { restaurant: restaurantId, name } })}
    />
  );
}
/** The host's side: share the link, see who joined, close the list, end it. */
export function GroupHost() {
  const { restaurant: restaurantId = '', name = '' } = useLocalSearchParams<{ restaurant: string; name?: string }>(),
    { t } = useApp(),
    state = useResource(readCart, cartKey, GROUP_POLL);
  const group = state.data?.groupOrders.find((g) => g.restaurantId === restaurantId);
  return (
    <Page refresh={() => state.reload(true)}>
      <Head title={group ? t('Fællesordre', 'Group order') : t('Bestil sammen', 'Order together')} />
      <Result state={state} loading={<Skeleton h={180} rows={2} />}>
        {() =>
          group ? (
            <Running group={group} name={name} changed={state.mutate} />
          ) : (
            <Start restaurantId={restaurantId} name={name} changed={state.mutate} />
          )
        }
      </Result>
    </Page>
  );
}
function Start({ restaurantId, name, changed }: { restaurantId: string; name: string; changed: (cart: Cart) => void }) {
  const { t } = useApp(),
    first = useSession()?.user.firstName,
    act = useAction(),
    [typed, setTyped] = useState<string | null>(null);
  const hostName = (typed ?? first ?? '').trim();
  return (
    <Card>
      <T b size={20}>
        {name ? t('Bestil sammen hos ', 'Order together from ') + name : t('Bestil sammen', 'Order together')}
      </T>
      <T color={C.muted}>
        {t(
          'Del et link, så andre kan vælge deres egen mad. Du bestiller og betaler for alle.',
          'Share a link so others can choose their own food. You place the order and pay for everyone.',
        )}
      </T>
      <Field
        title={t('Dit navn', 'Your name')}
        autoComplete="given-name"
        autoCapitalize="words"
        value={typed ?? first ?? ''}
        onChangeText={setTyped}
        maxLength={GROUP_NAME_MAX}
      />
      <T size={13} color={C.muted}>
        {t('Vises for dem, du deler linket med.', 'Shown to the people you share the link with.')}
      </T>
      <ErrorText error={act.error} />
      <Btn
        title={t('Lav link', 'Create link')}
        busy={act.busy}
        disabled={!hostName}
        on={() =>
          void act.run(async () => {
            const { data } = await api.POST('/api/v1/cart/restaurants/{restaurantId}/group', {
              params: { path: { restaurantId } },
              body: { hostName },
            });
            changed(data!);
          })
        }
      />
    </Card>
  );
}
function Running({ group: g, name, changed }: { group: HostGroup; name: string; changed: (cart: Cart) => void }) {
  const { t, lang } = useApp(),
    act = useAction(),
    [ending, end] = useState(false);
  const url = site + (lang ? '/en' : '') + '/group/' + g.token,
    open = g.status === 'open',
    path = { restaurantId: g.restaurantId };
  const save = (write: () => Promise<{ data?: Cart }>) =>
    void act.run(async () => {
      changed((await write()).data!);
    });
  return (
    <>
      <Card>
        <T color={C.muted}>
          {t('Alt, hvad de andre vælger, kommer i din kurv.', 'Everything the others choose goes into your cart.')}
        </T>
        <Field title={t('Link til de andre', 'Link for the others')} value={url} readOnly selectTextOnFocus />
        <Btn
          icon={Share2}
          title={t('Del linket', 'Share the link')}
          on={() =>
            void Share.share({
              message: (name ? t('Vælg din mad hos ', 'Choose your food from ') + name + ': ' : '') + url,
            }).catch(() => undefined)
          }
        />
      </Card>
      <Card>
        <T b size={18}>
          {t('Deltagere', 'People')} ({g.participants.length + 1})
        </T>
        <T>
          {g.hostName} ({t('dig', 'you')})
        </T>
        {g.participants.map((p) => (
          <Row key={p.id}>
            <T style={{ flex: 1 }}>{p.name}</T>
            <IconBtn
              icon={X}
              label={t(`Fjern ${p.name} og deres mad`, `Remove ${p.name} and their food`)}
              on={() =>
                save(() =>
                  api.DELETE('/api/v1/cart/restaurants/{restaurantId}/group/participants/{participantId}', {
                    params: { path: { ...path, participantId: p.id } },
                  }),
                )
              }
            />
          </Row>
        ))}
      </Card>
      <Notice
        text={
          open
            ? t(
                'Listen er åben. Luk den, før du bestiller, så ingen ændrer noget imens.',
                'The list is open. Close it before you order, so nobody changes anything meanwhile.',
              )
            : t('Listen er lukket. Ingen kan tilføje eller ændre noget.', 'The list is closed. Nobody can add or change anything.')
        }
      />
      <ErrorText error={act.error} />
      <Btn
        alt={!open}
        busy={act.busy}
        icon={open ? Lock : LockOpen}
        title={open ? t('Luk listen', 'Close the list') : t('Åbn listen igen', 'Open the list again')}
        on={() =>
          save(() =>
            api.PATCH('/api/v1/cart/restaurants/{restaurantId}/group', { params: { path }, body: { status: open ? 'locked' : 'open' } }),
          )
        }
      />
      <Btn alt title={t('Til kurven', 'Go to cart')} on={() => go('/cart')} />
      {ending ? (
        <Confirm
          title={t('Afslut fællesordren?', 'End the group order?')}
          text={t(
            'De andres mad fjernes fra kurven, og linket holder op med at virke.',
            'The others’ food leaves your cart and the link stops working.',
          )}
          action={t('Ja, afslut den', 'Yes, end it')}
          busy={act.busy}
          cancel={() => end(false)}
          on={() => save(() => api.DELETE('/api/v1/cart/restaurants/{restaurantId}/group', { params: { path } }))}
        />
      ) : (
        <Btn alt title={t('Afslut fællesordren', 'End the group order')} on={() => end(true)} />
      )}
    </>
  );
}
/** `/group/<token>`: join with a name, choose your own food; the host orders and pays. */
export function Group() {
  const { token = '' } = useLocalSearchParams<{ token: string }>(),
    { t } = useApp(),
    state = useResource(() => readGroup(token), 'group/' + token, GROUP_POLL);
  const g = state.data;
  if (!token || (state.error && groupGone(state.error)))
    return (
      <Page>
        <Head title={t('Fællesordre', 'Group order')} />
        <EmptyLabel
          title={t('Fællesordren er lukket', 'The group order is closed')}
          text={t(
            'Den er allerede bestilt eller afsluttet. Spørg den, der sendte linket.',
            'It has already been placed or ended. Ask the person who sent you the link.',
          )}
          action={t('Find mad', 'Find food')}
          on={() => go('/', undefined, true)}
        />
      </Page>
    );
  const locked = !!g && g.status !== 'open';
  return (
    <Page
      refresh={() => state.reload(true)}
      footer={
        g?.me && !locked && g.restaurant.slug ? (
          <Btn
            icon={Utensils}
            title={t('Vælg mad', 'Choose food')}
            on={() => router.push({ pathname: '/restaurant', params: { slug: g.restaurant.slug!, group: token } })}
          />
        ) : undefined
      }
    >
      <Head title={t('Fællesordre', 'Group order')} />
      <Result state={state} loading={<Skeleton h={180} rows={2} />}>
        {(d) => (
          <>
            <T b size={24}>
              {t(`${d.hostName} bestiller hos ${d.restaurant.name ?? ''}`, `${d.hostName} is ordering from ${d.restaurant.name ?? ''}`)}
            </T>
            <T color={C.muted}>
              {t(
                `Vælg din egen mad. ${d.hostName} bestiller og betaler for alle.`,
                `Choose your own food. ${d.hostName} places the order and pays for everyone.`,
              )}
            </T>
            {locked ? (
              <Notice
                title={t('Listen er lukket', 'The list is closed')}
                text={t(
                  `${d.hostName} er ved at bestille. Bed om at få listen åbnet, hvis du mangler noget.`,
                  `${d.hostName} is about to order. Ask them to open the list if you’re missing something.`,
                )}
              />
            ) : (
              !d.me && <Join token={token} joined={() => state.reload(true)} />
            )}
            <People token={token} group={d} changed={state.mutate} reload={() => state.reload(true)} />
          </>
        )}
      </Result>
    </Page>
  );
}
function Join({ token, joined }: { token: string; joined: () => Promise<void> }) {
  const { t } = useApp(),
    first = useSession()?.user.firstName,
    act = useAction(),
    [typed, setTyped] = useState<string | null>(null);
  const name = (typed ?? first ?? '').trim();
  return (
    <Card>
      <T b size={20}>
        {t('Vær med', 'Join in')}
      </T>
      <Field
        title={t('Dit navn', 'Your name')}
        autoComplete="given-name"
        autoCapitalize="words"
        value={typed ?? first ?? ''}
        onChangeText={setTyped}
        maxLength={GROUP_NAME_MAX}
      />
      <T size={13} color={C.muted}>
        {t('Så maden kan blive fordelt rigtigt. Du behøver ingen konto.', 'So the food can be handed out right. You don’t need an account.')}
      </T>
      <ErrorText error={act.error} />
      <Btn
        title={t('Vælg min mad', 'Choose my food')}
        busy={act.busy}
        disabled={!name}
        on={() =>
          void act.run(async () => {
            await joinGroup(token, name);
            await joined();
          })
        }
      />
    </Card>
  );
}
function People({
  token,
  group: g,
  changed,
  reload,
}: {
  token: string;
  group: GroupOrder;
  changed: (group: GroupOrder) => void;
  reload: () => Promise<void>;
}) {
  const { t, lang, money } = useApp(),
    act = useAction();
  const people = [{ id: null as string | null, name: g.hostName }, ...g.participants].sort(
    (a, b) => Number(!!b.id && b.id === g.me?.id) - Number(!!a.id && a.id === g.me?.id),
  );
  return (
    <Card>
      <T b size={18}>
        {t('Alles mad', 'Everyone’s food')}
      </T>
      <ErrorText error={act.error} />
      {people.map((p) => {
        const mine = !!g.me && p.id === g.me.id,
          lines = g.lines.filter((l) => l.participantId === p.id);
        return (
          <View key={p.id ?? 'host'} style={{ gap: 8, borderTopWidth: 1, borderColor: C.line, paddingTop: 10 }}>
            <Row>
              <T b>{p.name}</T>
              {mine && <Tag ok text={t('dig', 'you')} />}
            </Row>
            {!lines.length && (
              <T size={14} color={C.muted}>
                {t('Har ikke valgt noget endnu', 'Nothing chosen yet')}
              </T>
            )}
            {lines.map((l) => {
              const details = lineDetails(l, lang),
                edit = mine && g.status === 'open';
              return (
                <View key={l.id} style={{ gap: 5 }}>
                  <Split name={(edit ? '' : l.qty + ' × ') + nameOf(l, lang)} value={money(l.lineTotalOre)} />
                  <LineOffer line={l} />
                  {details ? (
                    <T size={12} color={C.muted}>
                      {details}
                    </T>
                  ) : null}
                  {!l.available && (
                    <T size={13} color={C.red}>
                      {t('Udsolgt', 'Sold out')}
                    </T>
                  )}
                  {edit && (
                    <Qty
                      n={l.qty}
                      disabled={act.busy}
                      set={(qty) =>
                        void act.run(async () => {
                          try {
                            changed(await setGroupQty(token, l.id, qty));
                          } catch (error) {
                            await reload();
                            throw error;
                          }
                        })
                      }
                    />
                  )}
                </View>
              );
            })}
          </View>
        );
      })}
      <Split b name={t('Mad i alt', 'Food total')} value={money(g.subtotalOre)} />
    </Card>
  );
}
