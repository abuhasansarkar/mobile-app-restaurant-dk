import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { AppState, Linking, Platform, View } from 'react-native';
import * as Application from 'expo-application';
import { Download } from 'lucide-react-native';
import { preview } from '../api/client';
import { readStatus } from '../api/status';
import { storeLink, versionState, type AppLimits } from '../logic/version';
import { useApp } from '../store';
import { Btn, C, T } from '../ui';
import { Notice } from './common';

const build = Application.nativeBuildVersion;

/** F35: a copy of the app that is too old to order safely shows only this, until it is updated. */
export function UpdateGate({ children }: { children: ReactNode }) {
  const { t } = useApp(),
    [limits, set] = useState<AppLimits>();
  const check = useCallback(async () => {
    if (preview || (Platform.OS !== 'ios' && Platform.OS !== 'android')) return;
    // Without an answer nothing changes: a server problem must never lock people out.
    const status = await readStatus().catch(() => null);
    if (!status) return;
    set(status.app[Platform.OS]);
  }, []);
  useEffect(() => {
    const first = setTimeout(() => void check(), 0);
    const app = AppState.addEventListener('change', (s) => {
      if (s === 'active') void check();
    });
    return () => {
      clearTimeout(first);
      app.remove();
    };
  }, [check]);
  if (versionState(build, limits) !== 'blocked') return children;
  const link = storeLink(limits?.storeUrl);
  return (
    <View style={{ flex: 1, justifyContent: 'center', backgroundColor: C.paper, gap: 18, padding: 30 }}>
      <Download size={40} color={C.accent} />
      <T b size={28}>
        {t('Opdatér appen', 'Update the app')}
      </T>
      <T color={C.muted}>
        {t(
          'Denne version er for gammel til at bestille med. Hent den nyeste, så er du klar igen.',
          'This version is too old to order with. Get the newest one and you’re ready again.',
        )}
      </T>
      {link ? (
        <Btn icon={Download} title={t('Hent den nyeste version', 'Get the newest version')} on={() => void Linking.openURL(link)} />
      ) : (
        <T>{t('Find Restaurant DK i din appbutik.', 'Find Restaurant DK in your app store.')}</T>
      )}
      <Btn alt title={t('Prøv igen', 'Try again')} on={() => void check()} />
    </View>
  );
}
/** A newer version exists. Only a hint; it is gone for this visit once closed. */
let dismissed = false;
export function NewVersion({ app }: { app: { ios: AppLimits; android: AppLimits } | undefined }) {
  const { t } = useApp(),
    [closed, close] = useState(dismissed),
    limits = Platform.OS === 'ios' || Platform.OS === 'android' ? app?.[Platform.OS] : undefined,
    link = storeLink(limits?.storeUrl);
  if (closed || !link || versionState(build, limits) !== 'newer') return null;
  return (
    <Notice text={t('Der er en ny version af appen.', 'There’s a new version of the app.')}>
      <Btn alt icon={Download} title={t('Opdatér', 'Update')} on={() => void Linking.openURL(link)} />
      <Btn
        alt
        title={t('Ikke nu', 'Not now')}
        on={() => {
          dismissed = true;
          close(true);
        }}
      />
    </Notice>
  );
}
