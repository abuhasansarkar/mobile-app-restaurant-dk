import { useState } from 'react';
import { View } from 'react-native';
import * as Location from 'expo-location';
import { useLocalSearchParams } from 'expo-router';
import { LocateFixed, MapIcon, MapPin, Trash2 } from 'lucide-react-native';
import { chooseArea, clearArea } from '../api/area';
import { seenCart } from '../api/cart';
import { api, ApiError, useSession } from '../api/client';
import { useAction, useResource } from '../api/hooks';
import { currentPosition } from '../api/position';
import { useApp } from '../store';
import { back, Btn, C, Card, Choice, Field, Head, IconBtn, Page, Row, T, Tag } from '../ui';
import { ErrorText, Notice, readCart } from './common';
import { useDelayed } from './home';

type Found = { providerId: string; text: string };
/** Asked only when the customer taps "use my location"; the position itself is not stored. */
async function whereAmI(): Promise<{ found: Found; unsure: boolean }> {
  if (!(await Location.requestForegroundPermissionsAsync()).granted) throw new ApiError('LOCATION_DENIED');
  let at: Location.LocationObject;
  try {
    at = await currentPosition();
  } catch {
    throw new ApiError('LOCATION_FAILED');
  }
  const { data } = await api.GET('/api/v1/addresses/reverse', {
    params: {
      query: { lat: at.coords.latitude, lng: at.coords.longitude, accuracy: at.coords.accuracy ?? undefined },
    },
  });
  return { found: data!.address, unsure: data!.confirm };
}
/** "3. th"; the saved text of some addresses already has it. */
const unit = (a: { floor?: string | null; door?: string | null }) =>
  [a.floor && a.floor + '.', a.door].filter(Boolean).join(' ');
export function Address() {
  // From the cart and checkout: food is delivered to a house, so a whole postcode is not offered.
  const exact = !!useLocalSearchParams<{ exact?: string }>().exact;
  const { t } = useApp(),
    user = useSession(),
    act = useAction(),
    [query, setQuery] = useState(''),
    [found, setFound] = useState<Found | null>(null),
    [unsure, setUnsure] = useState(false),
    [floor, setFloor] = useState(''),
    [door, setDoor] = useState(''),
    [keep, setKeep] = useState(true),
    term = useDelayed(query);
  const list = useResource(
    async () =>
      term.length >= 3 && term !== found?.text
        ? (await api.GET('/api/v1/addresses/autocomplete', { params: { query: { q: term } } })).data!
        : null,
    'address/' + term + (found?.providerId ?? ''),
  );
  const saved = useResource(async () => {
    const [cart, mine] = await Promise.all([readCart(), user ? api.GET('/api/v1/me/addresses') : null]);
    return { cart: cart.address, mine: mine?.data?.items ?? [] };
  }, 'addresses');
  const mine = saved.data?.mine ?? [];
  function choose(next: Found, check = false) {
    act.clear();
    setFound(next);
    setQuery(next.text);
    setUnsure(check);
  }
  const use = () =>
    act.run(async () => {
      const place = { floor: floor.trim() || null, door: door.trim() || null };
      seenCart((await api.PUT('/api/v1/cart/address', { body: { providerId: found!.providerId, ...place } })).data!);
      clearArea();
      if (user && keep && !mine.some((a) => a.providerId === found!.providerId))
        await api
          .POST('/api/v1/me/addresses', { body: { providerId: found!.providerId, ...place } })
          // The address is already used for this order; a full list must not stop the customer.
          .catch(() => undefined);
      back();
    });
  return (
    <Page
      footer={
        <Btn
          title={t('Brug adressen', 'Use address')}
          icon={MapPin}
          busy={act.busy}
          disabled={!found}
          on={() => void use()}
        />
      }
    >
      <Head title={t('Din adresse', 'Your address')} />
      <Card>
        <Field
          title={exact ? t('Vej og husnummer', 'Street and number') : t('Adresse eller postnummer', 'Address or postcode')}
          placeholder="Vesterbrogade 24, 1620"
          autoComplete="street-address"
          autoCorrect={false}
          value={query}
          onChangeText={(v) => {
            setQuery(v);
            setFound(null);
          }}
        />
        {!found && !exact && list.data?.area && (
          <Choice
            link
            icon={MapIcon}
            title={`${list.data.area.text} · ${t('hele området', 'whole area')}`}
            on={() => {
              const area = list.data!.area!;
              void act.run(async () => {
                await chooseArea(area);
                back();
              });
            }}
          />
        )}
        {!found &&
          list.data?.items.map((a) => (
            <Choice key={a.providerId} link icon={MapPin} title={a.text} on={() => choose(a)} />
          ))}
        {!found && term.length >= 3 && list.data?.items.length === 0 && (exact || !list.data.area) && !list.busy && (
          <T color={C.muted}>{t('Ingen adresser fundet. Tjek stavemåden.', 'No addresses found. Check the spelling.')}</T>
        )}
        {!found && <ErrorText error={list.error} />}
        {unsure && (
          <Notice
            text={t(
              'Placeringen er ikke helt præcis. Tjek, at adressen er rigtig.',
              'Your location isn’t exact. Check that the address is right.',
            )}
          />
        )}
        <Row style={{ alignItems: 'flex-start' }}>
          <Field grow title={t('Etage', 'Floor')} placeholder="2" maxLength={10} value={floor} onChangeText={setFloor} />
          <Field grow title={t('Dør', 'Door')} placeholder="tv" maxLength={10} value={door} onChangeText={setDoor} />
        </Row>
        {user && found && (
          <Choice
            title={t('Gem på min konto', 'Save to my account')}
            selected={keep}
            on={() => setKeep(!keep)}
          />
        )}
        <Btn
          alt
          icon={LocateFixed}
          busy={act.busy && !found}
          title={t('Brug min placering', 'Use my location')}
          on={() =>
            void act.run(async () => {
              const here = await whereAmI();
              choose(here.found, here.unsure);
            })
          }
        />
        <ErrorText error={act.error} />
      </Card>
      {mine.length > 0 && (
        <Card>
          <T b size={18}>
            {t('Gemte adresser', 'Saved addresses')}
          </T>
          {mine.map((a) => (
            <Row key={a.id}>
              <View style={{ flex: 1 }}>
                <Choice
                  title={[a.label, a.text, a.text.includes(unit(a)) ? '' : unit(a)]
                    .filter(Boolean)
                    .join(' · ')}
                  selected={saved.data?.cart?.savedAddressId === a.id}
                  on={() =>
                    void act.run(async () => {
                      seenCart((await api.PUT('/api/v1/cart/address', { body: { addressId: a.id } })).data!);
                      clearArea();
                      back();
                    })
                  }
                />
                {a.isDefault && <Tag ok text={t('Standard', 'Default')} />}
              </View>
              <IconBtn
                icon={Trash2}
                label={t('Slet ', 'Delete ') + a.text}
                on={() =>
                  void act.run(async () => {
                    await api.DELETE('/api/v1/me/addresses/{addressId}', { params: { path: { addressId: a.id } } });
                    await saved.reload(true);
                  })
                }
              />
            </Row>
          ))}
        </Card>
      )}
      <T size={13} color={C.muted}>
        {t(
          'Vi bruger adressen til at finde steder, der leverer til dig. Et postnummer er nok til at se dig omkring; når du bestiller, skal vi bruge hele adressen.',
          'We use the address to find places that deliver to you. A postcode is enough to look around; to order we need the full address.',
        )}
      </T>
    </Page>
  );
}
