import { useState } from 'react';
import { Redirect } from 'expo-router';
import { identity, useSession } from '../api/client';
import { useAction } from '../api/hooks';
import { useApp } from '../store';
import { Btn, C, Card, Field, Head, Page, T, Tap } from '../ui';
import { ErrorText, Notice } from './common';

/** F31: change your own name and email. The phone number has its own screen. */
export function Details() {
  const { t } = useApp(),
    user = useSession()?.user;
  if (!user) return <Redirect href="/login" />;
  return (
    <Page>
      <Head title={t('Dine oplysninger', 'Your details')} />
      <Name key={user.firstName + '/' + user.lastName} first={user.firstName ?? ''} last={user.lastName ?? ''} />
      <Email key={user.email ?? ''} email={user.email ?? ''} pending={user.pendingEmail ?? null} hasPassword={user.hasPassword} />
    </Page>
  );
}
function Name({ first, last }: { first: string; last: string }) {
  const { t } = useApp(),
    act = useAction(),
    [firstName, setFirst] = useState(first),
    [lastName, setLast] = useState(last);
  const changed = firstName.trim() !== first || lastName.trim() !== last;
  return (
    <Card>
      <T b size={20}>
        {t('Navn', 'Name')}
      </T>
      <Field title={t('Fornavn', 'First name')} autoComplete="given-name" autoCapitalize="words" value={firstName} onChangeText={setFirst} maxLength={80} />
      <Field title={t('Efternavn', 'Last name')} autoComplete="family-name" autoCapitalize="words" value={lastName} onChangeText={setLast} maxLength={80} />
      <T size={13} color={C.muted}>
        {t('Begge felter skal udfyldes.', 'Both fields are required.')}
      </T>
      <ErrorText error={act.error} />
      <Btn
        title={t('Gem navn', 'Save name')}
        busy={act.busy}
        disabled={!changed || !firstName.trim() || !lastName.trim()}
        on={() => void act.run(() => identity.rename(firstName.trim(), lastName.trim()))}
      />
    </Card>
  );
}
function Email({ email, pending, hasPassword }: { email: string; pending: string | null; hasPassword: boolean }) {
  const { t } = useApp(),
    act = useAction(),
    [open, setOpen] = useState(!!pending),
    [linkSent, setLinkSent] = useState(false),
    [other, setOther] = useState(false),
    [next, setNext] = useState(''),
    [password, setPassword] = useState(''),
    [code, setCode] = useState('');
  const link = (title: string, on: () => void) => (
    <Tap disabled={act.busy} on={on}>
      <T b color={C.accent}>
        {title}
      </T>
    </Tap>
  );
  const close = () => {
    act.clear();
    setOpen(false);
    setOther(false);
    setPassword('');
    setCode('');
  };
  return (
    <Card>
      <T b size={20}>
        E-mail
      </T>
      <T>{email}</T>
      {!open ? (
        <Btn alt title={t('Skift e-mail', 'Change email')} on={() => setOpen(true)} />
      ) : !hasPassword ? (
        // Accounts made with Google or Apple: a password proves later that it is still the same person.
        <>
          <Notice
            good={linkSent}
            text={
              linkSent
                ? t('Tjek din e-mail for linket.', 'Check your email for the link.')
                : t(
                    'Du har ikke valgt en adgangskode endnu. Send dig selv et link, og vælg en først.',
                    'You haven’t chosen a password yet. Send yourself a link and choose one first.',
                  )
            }
          />
          <ErrorText error={act.error} />
          {!linkSent && (
            <Btn
              title={t('Send link', 'Send link')}
              busy={act.busy}
              on={() =>
                void act.run(async () => {
                  await identity.forgot(email);
                  setLinkSent(true);
                })
              }
            />
          )}
          {link(t('Fortryd', 'Go back'), close)}
        </>
      ) : pending && !other ? (
        <>
          <Notice
            text={t(
              `Vi har sendt en kode til ${pending}. Din e-mail skifter, når du har skrevet koden her.`,
              `We sent a code to ${pending}. Your email changes once you enter the code here.`,
            )}
          />
          <Field
            title={t('6-cifret kode', '6-digit code')}
            placeholder="000000"
            keyboardType="number-pad"
            autoComplete="one-time-code"
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
          />
          <ErrorText error={act.error} />
          <Btn title={t('Bekræft', 'Confirm')} busy={act.busy} disabled={code.length !== 6} on={() => void act.run(() => identity.confirmEmail(code))} />
          {link(t('Brug en anden e-mail', 'Use another email'), () => {
            act.clear();
            setOther(true);
          })}
          {link(t('Behold min nuværende e-mail', 'Keep my current email'), () =>
            void act.run(async () => {
              await identity.cancelEmail();
              close();
            }),
          )}
        </>
      ) : (
        <>
          <Field
            title={t('Ny e-mail', 'New email')}
            keyboardType="email-address"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect={false}
            value={next}
            onChangeText={setNext}
            maxLength={254}
          />
          <Field
            title={t('Adgangskode', 'Password')}
            secureTextEntry
            autoComplete="current-password"
            autoCapitalize="none"
            value={password}
            onChangeText={setPassword}
            maxLength={128}
          />
          <T size={13} color={C.muted}>
            {t('Skriv din adgangskode, så vi ved, at det er dig.', 'Enter your password so we know it’s you.')}
          </T>
          <ErrorText error={act.error} />
          <Btn
            title={t('Send kode', 'Send code')}
            busy={act.busy}
            disabled={!/^\S+@[^\s@]+\.[^\s@]+$/.test(next.trim()) || !password}
            on={() =>
              void act.run(async () => {
                await identity.changeEmail(next.trim(), password);
                setPassword('');
                setCode('');
                setOther(false);
              })
            }
          />
          {link(t('Fortryd', 'Go back'), close)}
        </>
      )}
    </Card>
  );
}
