import { useState } from 'react';
import {
  Bell,
  Heart,
  MapPin,
  Bike,
  ShieldCheck,
  UserRound,
  Headphones,
  Star,
} from 'lucide-react-native';
import { Card, Choice, T, Page, Btn, Head, Field, Tag, Tap, Row, C, go, useIdParam, back } from './ui';
import { Flag } from './flag';
import { useApp } from './store';
export function Account() {
  const { t, address, member, setMember, alerts, setAlerts, lang, setLang } = useApp();
  return (
    <Page tab="/account">
      <T b size={28}>
        {t('Konto', 'Account')}
      </T>
      <Card>
        <Tag text="Restaurant DK · Demo" />
        <T b size={22}>
          {member ? 'Sofie Jensen' : t('Gæst', 'Guest')}
        </T>
        <T color={C.muted}>
          {t('Demoen nulstilles, når appen genindlæses.', 'The demo resets when the app reloads.')}
        </T>
        <Btn
          icon={UserRound}
          title={member ? t('Log ud af demo', 'Leave demo account') : t('Log ind i demo', 'Demo login')}
          on={() => (member ? setMember(false) : go('/login'))}
        />
      </Card>
      <Card>
        <Choice icon={MapPin} title={address} link on={() => go('/address')} />
        <Choice icon={Heart} title={t('Favoritter', 'Favourites')} link on={() => go('/saved')} />
        <Choice
          icon={Bell}
          title={t('Ordrebeskeder · Demo', 'Order notifications · Demo')}
          selected={alerts}
          on={() => setAlerts(!alerts)}
        />
        <Choice
          leading={<Flag lang={lang ? 'da' : 'en'} size={15} />}
          title={lang ? 'Language · English → Dansk' : 'Sprog · Dansk → English'}
          link
          on={() => setLang(lang ? 0 : 1)}
        />
      </Card>
      <Card>
        <Choice icon={Headphones} title={t('Hjælp', 'Help')} link on={() => go('/support')} />
        <Choice icon={ShieldCheck} title={t('Privatliv', 'Privacy')} link on={() => go('/privacy')} />
        <Choice icon={Bike} title={t('Åbn buddemo', 'Open driver demo')} link on={() => go('/driver')} />
      </Card>
    </Page>
  );
}
export function Login() {
  const { t, setMember } = useApp(),
    [create, S] = useState(false),
    [code, K] = useState(false),
    [pin, P] = useState('');
  return (
    <Page>
      <Head title={create ? t('Opret konto', 'Sign up') : t('Log ind', 'Sign in')} />
      <Card>
        <Tag text="Demo" />
        <T>
          {t(
            'Brug kun testprofilen. Ingen e-mail eller SMS sendes.',
            'Use the sample profile only. No email or SMS will be sent.',
          )}
        </T>
        {!code ? (
          <>
            <Field title="E-mail" value="sofie@example.test" editable={false} />
            {create && <Field title={t('Navn', 'Name')} value="Sofie Jensen" editable={false} />}
            <Btn title={t('Fortsæt som Sofie', 'Continue as Sofie')} on={() => K(true)} />
            <Btn
              alt
              title={create ? t('Log ind', 'Sign in') : t('Opret konto', 'Create account')}
              on={() => S(!create)}
            />
          </>
        ) : (
          <>
            <Field
              title={t('Demokode · 123456', 'Demo code · 123456')}
              keyboardType="number-pad"
              value={pin}
              onChangeText={P}
              maxLength={6}
            />
            <Btn
              disabled={pin !== '123456'}
              title={t('Bekræft', 'Verify')}
              on={() => {
                setMember(true);
                back('/account');
              }}
            />
          </>
        )}
      </Card>
    </Page>
  );
}
export function Support() {
  const { t, reviews, setReviews, orders } = useApp(),
    id = useIdParam(),
    order = orders.find((o) => o.id === id),
    [stars, S] = useState(0),
    [msg, M] = useState(''),
    [problem, F] = useState(false);
  return (
    <Page>
      <Head title={t('Hjælp', 'Help')} />
      {!order ? (
        <Card>
          <T b size={20}>
            {t('Hvad skal jeg betale?', 'What will I pay?')}
          </T>
          <T>
            {t(
              'Mad og levering vises separat for hvert sted. Der er intet servicegebyr.',
              'Food and delivery are listed per restaurant. There is no service fee.',
            )}
          </T>
          <Btn title={t('Vælg en ordre', 'Choose an order')} on={() => go('/orders')} />
        </Card>
      ) : (
        <Card>
          <Tag text={'Demo · #' + id} />
          {reviews[id] ? (
            <T>{reviews[id]}</T>
          ) : (
            <>
              <Choice
                title={t('Rapportér et problem', 'Report a problem')}
                selected={problem}
                on={() => F(!problem)}
              />
              {!problem && (
                <Row style={{ gap: 3 }}>
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Tap key={i} label={String(i)} selected={stars === i} on={() => S(i)}>
                      <Star color={stars >= i ? C.accent : C.muted} fill={stars >= i ? '#f5a524' : 'none'} />
                    </Tap>
                  ))}
                </Row>
              )}
              <Field
                title={t('Din besked', 'Your message')}
                value={msg}
                onChangeText={M}
                multiline
                maxLength={400}
              />
              <Btn
                title={t('Gem i demo', 'Save in demo')}
                disabled={problem ? !msg.trim() : stars === 0}
                on={() =>
                  setReviews({
                    ...reviews,
                    [id]: (problem ? t('Problem', 'Problem') : stars + ' ★') + ' · ' + msg,
                  })
                }
              />
            </>
          )}
        </Card>
      )}
    </Page>
  );
}
export function Privacy() {
  const { t } = useApp();
  return (
    <Page>
      <Head title={t('Privatliv', 'Privacy')} />
      <Card>
        <T b size={20}>
          {t('Kun en demo', 'Demo only')}
        </T>
        <T>
          {t(
            'Indtast ikke personlige oplysninger. Ordre, adresse og beskeder gemmes kun i hukommelsen, indtil appen genindlæses. Denne version sender ikke betalinger eller din position.',
            'Do not enter personal information. Orders, address and messages stay in memory until reload. This version never sends payments or your location.',
          )}
        </T>
      </Card>
    </Page>
  );
}
