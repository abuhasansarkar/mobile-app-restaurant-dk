import AsyncStorage from '@react-native-async-storage/async-storage';
import { useState, useEffect, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { restoreArea } from '../api/area';
import { preview, restore, mergeCart } from '../api/client';
import { usePush } from '../api/push';
import { C, T, Btn } from '../ui';
import { useApp } from '../store';

const languageKey = 'rdk.language',
  welcomeKey = 'rdk.intro.v1';
export function useWelcome() {
  const { setLang, setWelcomed } = useApp();
  return {
    finish() {
      setWelcomed(true);
      void AsyncStorage.setItem(welcomeKey, 'done').catch(() => undefined);
    },
    language(lang: number) {
      setLang(lang);
      void AsyncStorage.setItem(languageKey, lang ? 'en' : 'da').catch(() => undefined);
    },
  };
}
export function Startup({ children }: { children: ReactNode }) {
  const { lang: chosen, setLang, setWelcomed, t } = useApp();
  const [phase, change] = useState<'loading' | 'ready' | 'error'>(preview ? 'ready' : 'loading');
  usePush(phase === 'ready', chosen ? 'en' : 'da');
  useEffect(() => {
    if (phase !== 'loading') return;
    let active = true;
    async function start() {
      const [lang, intro] = await Promise.all([
        AsyncStorage.getItem(languageKey),
        AsyncStorage.getItem(welcomeKey),
      ]).catch(() => [null, null]);
      if (!active) return;
      setLang(lang === 'en' ? 1 : 0);
      setWelcomed(intro === 'done');
      await Promise.all([restore(), restoreArea()]);
      await mergeCart().catch(() => undefined);
      if (active) change('ready');
    }
    void start().catch(() => {
      if (active) change('error');
    });
    return () => {
      active = false;
    };
  }, [phase, setLang, setWelcomed]);
  if (phase === 'ready') return children;
  return (
    <View style={{ flex: 1, justifyContent: 'center', backgroundColor: C.paper, gap: 20, padding: 30 }}>
      <T b size={28}>
        Restaurant DK
      </T>
      {phase === 'loading' ? (
        <ActivityIndicator color={C.orange} />
      ) : (
        <>
          <T>
            {t(
              'Din session kunne ikke gendannes. Tjek forbindelsen.',
              'Could not restore your session. Check your connection.',
            )}
          </T>
          <Btn title={t('Prøv igen', 'Try again')} on={() => change('loading')} />
        </>
      )}
    </View>
  );
}
