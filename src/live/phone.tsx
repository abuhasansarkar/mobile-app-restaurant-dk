import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { identity } from '../api/client';
import { useAction } from '../api/hooks';
import { useApp } from '../store';
import { Btn, C, Field, T, Tap } from '../ui';
import { ErrorText } from './common';

export const otpAutofill = Platform.OS === 'android' ? ('sms-otp' as const) : ('one-time-code' as const);
/** "12 34 56 78", "+45 12345678" and "004512345678" → "+4512345678"; null when it is not Danish. */
export function danishPhone(raw: string) {
  const digits = raw.replace(/[\s().-]/g, '').replace(/^(\+45|0045)/, '');
  return /^\d{8}$/.test(digits) ? '+45' + digits : null;
}
/** Phone number and text-message code, in place. Guests order with it; members verify their number. */
export function PhoneCheck({ guest }: { guest: boolean }) {
  const { t, lang } = useApp(),
    act = useAction(),
    [raw, setRaw] = useState(''),
    [sent, setSent] = useState(''),
    [code, setCode] = useState(''),
    [seconds, wait] = useState(0);
  const phone = danishPhone(raw);
  useEffect(() => {
    if (!seconds) return;
    const id = setTimeout(() => wait(seconds - 1), 1000);
    return () => clearTimeout(id);
  }, [seconds]);
  const verify = (to: string, value: string) => (guest ? identity.verifyGuest(to, value) : identity.verifyPhone(to, value));
  const send = (to: string) =>
    void act.run(async () => {
      if (!(await identity.requestPhone(to, lang ? 'en' : 'da', guest ? 'guest_checkout' : 'verify_phone'))) {
        await verify(to, '000000');
        return;
      }
      setSent(to);
      setCode('');
      wait(60);
    });
  if (!sent)
    return (
      <>
        <Field
          title={t('Mobilnummer', 'Mobile number')}
          placeholder="12 34 56 78"
          keyboardType="phone-pad"
          autoComplete="tel"
          value={raw}
          onChangeText={setRaw}
          maxLength={20}
        />
        <T size={13} color={C.muted}>
          {t(
            'Vi sender en kode på SMS. Restauranten og buddet ringer kun om din ordre.',
            'We text you a code. The restaurant and driver only call about your order.',
          )}
        </T>
        <ErrorText error={act.error} />
        <Btn alt busy={act.busy} disabled={!phone} title={t('Send kode', 'Send code')} on={() => phone && send(phone)} />
      </>
    );
  return (
    <>
      <T>
        {t('Kode sendt til ', 'Code sent to ')}
        {sent}
      </T>
      <Field
        title={t('Kode fra SMS', 'Code from the text')}
        placeholder="000000"
        keyboardType="number-pad"
        autoComplete={otpAutofill}
        textContentType="oneTimeCode"
        value={code}
        onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
      />
      <ErrorText error={act.error} />
      <Btn
        busy={act.busy}
        disabled={code.length !== 6}
        title={t('Bekræft', 'Verify')}
        on={() => void act.run(() => verify(sent, code))}
      />
      <Tap disabled={act.busy || seconds > 0} on={() => send(sent)}>
        <T b color={C.accent}>
          {t('Send ny kode', 'Send a new code')}
          {seconds ? ` (${seconds}s)` : ''}
        </T>
      </Tap>
      <Tap disabled={act.busy} on={() => setSent('')}>
        <T b color={C.accent}>
          {t('Ret nummer', 'Change number')}
        </T>
      </Tap>
    </>
  );
}
