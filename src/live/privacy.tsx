import { useState } from 'react';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Cookie, FileText, ShieldCheck, Trash2 } from 'lucide-react-native';
import { api, identity, site, useSession } from '../api/client';
import { useAction, useResource } from '../api/hooks';
import { dateTime } from '../logic/time';
import { useApp } from '../store';
import { Btn, C, Card, Choice, Field, Head, Page, T, Tag, Tap } from '../ui';
import { ErrorText, Notice, Result, SignIn, Skeleton } from './common';

/** The wording these switches refer to; the same version as the website's /privacy page. */
const CONSENT_VERSION = '2026-12';

export function Privacy() {
  const { t, lang } = useApp(),
    user = useSession()?.user,
    act = useAction();
  const page = (path: string) => () => void WebBrowser.openBrowserAsync(site + (lang ? '/en' : '') + path);
  const state = useResource(async () => {
    if (!user) return { consents: [], exports: [] };
    const [c, e] = await Promise.all([api.GET('/api/v1/me/consents'), api.GET('/api/v1/me/exports')]);
    return { consents: c.data!.items, exports: e.data!.items };
  }, 'privacy');
  return (
    <Page refresh={() => state.reload(true)}>
      <Head title={t('Privatliv', 'Privacy')} />
      <Card>
        <T b size={20}>
          {t('Dine oplysninger', 'Your information')}
        </T>
        <T>
          {t(
            'Vi bruger navn, telefon og adresse til at levere din ordre. Din placering bruges kun, når du beder om det, og gemmes ikke.',
            'We use your name, phone and address to deliver your order. Your location is used only when you ask for it and is not stored.',
          )}
        </T>
        <Choice link icon={ShieldCheck} title={t('Privatlivspolitik', 'Privacy policy')} on={page('/privacy')} />
        <Choice link icon={FileText} title={t('Vilkår', 'Terms')} on={page('/terms')} />
        <Choice link icon={Cookie} title={t('Allergener og fødevarer', 'Allergens and food information')} on={page('/allergens-info')} />
      </Card>
      {!user ? (
        <SignIn text={t('Log ind for at styre dine data.', 'Sign in to manage your data.')} />
      ) : (
        <Result state={state} loading={<Skeleton h={130} rows={2} />}>
          {(data) => (
            <>
              <Card>
                <T b size={18}>
                  {t('Samtykke', 'Consent')}
                </T>
                {(['marketing', 'analytics'] as const).map((type) => {
                  const granted = !!data.consents.find((c) => c.type === type)?.granted;
                  return (
                    <Choice
                      key={type}
                      title={
                        type === 'marketing'
                          ? t('Tilbud og nyheder på e-mail', 'Offers and news by email')
                          : t('Statistik, der gør appen bedre', 'Statistics that improve the app')
                      }
                      selected={granted}
                      on={() =>
                        void act.run(async () => {
                          const { data: next } = await api.PUT('/api/v1/me/consents', {
                            body: { [type]: !granted, version: CONSENT_VERSION },
                          });
                          state.mutate({ ...data, consents: next!.items });
                        })
                      }
                    />
                  );
                })}
                <ErrorText error={act.error} />
              </Card>
              <Export list={data.exports} reload={() => state.reload(true)} />
              <Delete />
            </>
          )}
        </Result>
      )}
    </Page>
  );
}
type Proof = { password: string } | { otp: string };
/** Password, or a text code for people who sign in with Google. */
function Reauth({ action, run }: { action: string; run: (proof: Proof) => Promise<void> }) {
  const { t, lang } = useApp(),
    user = useSession()?.user,
    phone = user?.phoneVerified ? user.phone : null,
    act = useAction(),
    [password, setPassword] = useState(''),
    [sent, setSent] = useState(false),
    [code, setCode] = useState('');
  return (
    <>
      {sent ? (
        <Field
          title={t('Kode fra SMS', 'Code from the text')}
          keyboardType="number-pad"
          value={code}
          onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
        />
      ) : (
        <Field
          title={t('Din adgangskode', 'Your password')}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          value={password}
          onChangeText={setPassword}
          maxLength={128}
        />
      )}
      <ErrorText error={act.error} />
      <Btn
        title={action}
        busy={act.busy}
        disabled={sent ? code.length !== 6 : !password}
        on={() =>
          void act.run(async () => {
            await run(sent ? { otp: code } : { password });
            setPassword('');
            setCode('');
          })
        }
      />
      {phone && !sent && (
        <Tap
          disabled={act.busy}
          on={() =>
            void act.run(async () => {
              await identity.requestPhone(phone, lang ? 'en' : 'da', 'reauth');
              setSent(true);
            })
          }
        >
          <T b color={C.accent}>
            {t('Brug en SMS-kode i stedet', 'Use a text code instead')}
          </T>
        </Tap>
      )}
    </>
  );
}
type ExportRow = { id: string; status: 'pending' | 'ready' | 'failed' | 'expired'; createdAt: string; downloadUrl: string | null };
function Export({ list, reload }: { list: ExportRow[]; reload: () => Promise<void> }) {
  const { t, lang } = useApp(),
    act = useAction(),
    [open, setOpen] = useState(false);
  const latest = list[0];
  const label = {
    pending: t('Vi samler dine data …', 'We’re collecting your data …'),
    ready: t('Klar i 24 timer', 'Ready for 24 hours'),
    failed: t('Mislykkedes. Prøv igen.', 'Failed. Try again.'),
    expired: t('Udløbet', 'Expired'),
  };
  async function save(id: string) {
    const { data } = await api.GET('/api/v1/me/exports/{id}/download', { params: { path: { id } } });
    const file = new File(Paths.cache, 'restaurant-dk-data.json');
    file.create({ overwrite: true });
    try {
      await file.write(JSON.stringify(data, null, 2));
      await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' });
    } finally {
      // Personal data: do not leave a copy in the app's cache.
      file.delete();
    }
  }
  return (
    <Card>
      <T b size={18}>
        {t('Få en kopi af dine data', 'Get a copy of your data')}
      </T>
      {latest && (
        <>
          <T size={14} color={C.muted}>
            {dateTime(latest.createdAt, lang)}
          </T>
          <Tag text={label[latest.status]} ok={latest.status === 'ready'} />
          {latest.status === 'ready' && (
            <Btn alt busy={act.busy} title={t('Gem eller del filen', 'Save or share the file')} on={() => void act.run(() => save(latest.id))} />
          )}
        </>
      )}
      <ErrorText error={act.error} />
      {latest?.status !== 'pending' && <Choice link title={latest ? t('Bestil en ny kopi', 'Request a new copy') : t('Bestil en kopi', 'Request a copy')} on={() => setOpen(!open)} />}
      {open && (
        <Reauth
          action={t('Bestil kopi', 'Request copy')}
          run={async (proof) => {
            await api.POST('/api/v1/me/exports', { body: proof });
            setOpen(false);
            await reload();
          }}
        />
      )}
    </Card>
  );
}
function Delete() {
  const { t } = useApp(),
    [open, setOpen] = useState(false);
  return (
    <Card>
      <Choice link icon={Trash2} title={t('Slet min konto', 'Delete my account')} on={() => setOpen(!open)} />
      {open && (
        <>
          <Notice
            bad
            title={t('Det kan ikke fortrydes', 'This can’t be undone')}
            text={t(
              'Navn, e-mail, telefon, adresser og beskeder slettes med det samme. Restauranterne beholder ordrerne uden dine oplysninger på grund af bogføringsloven.',
              'Your name, email, phone, addresses and messages are deleted at once. Restaurants keep the orders without your details, as bookkeeping law requires.',
            )}
          />
          <Reauth
            action={t('Slet min konto', 'Delete my account')}
            run={async (proof) => {
              await api.DELETE('/api/v1/me', { body: proof });
              await identity.forget();
              router.dismissTo('/');
            }}
          />
        </>
      )}
    </Card>
  );
}
