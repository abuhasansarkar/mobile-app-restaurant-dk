import { useRef, useState, useEffect } from 'react';
import { View, TextInput, Keyboard, Platform, type TextInputProps } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { router, Redirect, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Image } from 'expo-image';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  Mail,
  UserRound,
  Phone,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react-native';
import { useApp } from '../store';
import { useWelcome } from './startup';
import { Language } from './welcome';
import { usePlatformImage } from '../api/images';
import { useAction } from '../api/hooks';
import { ApiError, googleStart, identity, mergeCart, message, useSession } from '../api/client';
import { otpAutofill } from '../live/phone';
import { T, Row, Card, Page, Tap, Btn, IconBtn, C } from '../ui';
type Step = 'login' | 'register' | 'verify' | 'forgot' | 'sent' | 'verified' | 'phone' | 'sms' | 'reset' | 'changed';
function Input({
  label,
  icon: Icon,
  secret = false,
  ...props
}: TextInputProps & { label: string; icon: LucideIcon; secret?: boolean }) {
  const { t } = useApp(),
    [show, setShow] = useState(false),
    [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 6, flexGrow: 1, flexShrink: 1, minWidth: 112 }}>
      <T size={13} b>
        {label}
      </T>
      <Row
        style={{
          gap: 9,
          backgroundColor: C.white,
          borderColor: focus ? C.orange : '#c7b9ac',
          borderWidth: 1.2,
          borderRadius: 14,
          minHeight: 54,
          paddingHorizontal: 12,
        }}
      >
        <Icon size={18} color={focus ? C.orange : C.muted} />
        <TextInput
          accessibilityLabel={label}
          autoCorrect={false}
          autoCapitalize="none"
          placeholderTextColor="#776e65"
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          {...props}
          secureTextEntry={secret && !show}
          style={{ fontFamily: 'Inter', fontSize: 16, flex: 1, minWidth: 0, paddingVertical: 13, color: C.ink }}
        />
        {secret && (
          <IconBtn
            label={show ? t('Skjul adgangskode', 'Hide password') : t('Vis adgangskode', 'Show password')}
            icon={show ? EyeOff : Eye}
            on={() => setShow(!show)}
          />
        )}
      </Row>
    </View>
  );
}
/** Google in the system browser. The one-time code is useless without the verifier kept here. */
async function googleSession(locale: 'da' | 'en') {
  const { url, verifier } = await googleStart(locale);
  const result = await WebBrowser.openAuthSessionAsync(url, 'restaurantdk://login');
  if (result.type !== 'success' || !('url' in result)) return false;
  const code = /[#?&]code=([\w-]{43})(?:&|$)/.exec(result.url)?.[1];
  if (!code) throw new ApiError('GOOGLE_FAILED', 400);
  await identity.google(code, verifier);
  return true;
}
/** Apple's own sheet on the iPhone. False = the person closed it. */
async function appleSession(locale: 'da' | 'en') {
  const nonce = (Crypto.randomUUID() + Crypto.randomUUID()).replaceAll('-', '');
  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      // iOS signs the hash; only our server gets the value behind it.
      nonce: await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce),
    });
  } catch (error) {
    if ((error as { code?: string }).code === 'ERR_REQUEST_CANCELED') return false;
    throw new ApiError('APPLE_SIGNIN_FAILED', 400);
  }
  if (!credential.identityToken) throw new ApiError('APPLE_SIGNIN_FAILED', 400);
  await identity.apple(
    {
      identityToken: credential.identityToken,
      nonce,
      ...(credential.authorizationCode ? { authorizationCode: credential.authorizationCode } : {}),
      // Apple tells the name the first time only.
      firstName: credential.fullName?.givenName || null,
      lastName: credential.fullName?.familyName || null,
    },
    locale,
  );
  return true;
}
export function AuthForm({ initial }: { initial: Step }) {
  const { t, lang } = useApp(),
    session = useSession(),
    { finish } = useWelcome(),
    { token: link = '', next = '' } = useLocalSearchParams<{ token?: string; next?: string }>(),
    act = useAction();
  const [step, move] = useState<Step>(initial),
    [email, setEmail] = useState(session?.user.email ?? ''),
    [password, setPassword] = useState(''),
    [first, setFirst] = useState(''),
    [last, setLast] = useState(''),
    [code, setCode] = useState(''),
    [phone, setPhone] = useState(''),
    [warning, setWarning] = useState(''),
    [seconds, wait] = useState(0),
    [resent, setResent] = useState(false),
    [google, setGoogle] = useState(false),
    [apple, setApple] = useState(false);
  useEffect(() => {
    if (!seconds) return;
    const id = setTimeout(() => wait(seconds - 1), 1000);
    return () => clearTimeout(id);
  }, [seconds]);
  useEffect(() => {
    if (initial !== 'login' && initial !== 'register') return;
    let live = true;
    identity.providers().then(
      async (p) => {
        if (live) setGoogle(p.google);
        if (Platform.OS !== 'ios' || !p.appleNative) return;
        const works = await AppleAuthentication.isAvailableAsync().catch(() => false);
        if (live) setApple(works);
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [initial]);
  // Opened from the link in the verification email.
  const { run } = act,
    byLink = initial === 'verify' && !!link;
  const tried = useRef(false);
  useEffect(() => {
    if (!byLink || tried.current) return;
    tried.current = true;
    void run(async () => {
      await identity.verifyLink(link);
      if (session) await identity.sync();
      move('verified');
    });
  }, [byLink, link, run, session]);
  const login = step === 'login',
    signup = step === 'register',
    loginPhoto = usePlatformImage('app_login', require('../../assets/menu/43.jpg')),
    signupPhoto = usePlatformImage('app_signup', require('../../assets/menu/41.jpg')),
    verify = step === 'verify',
    sms = step === 'sms',
    pin = verify || sms,
    forgot = step === 'forgot',
    reset = step === 'reset',
    done = step === 'verified' || step === 'sent' || step === 'changed';
  const addr = email.trim(),
    locale = lang ? 'en' : 'da',
    number = '+45' + phone.replace(/\s/g, '').replace(/^\+45/, '');
  const titles: Record<Step, string> = {
    login: t('Velkommen tilbage', 'Welcome back'),
    register: t('Opret din konto', 'Create your account'),
    verify: t('Tjek din indbakke', 'Check your inbox'),
    forgot: t('Glemt adgangskode?', 'Forgot your password?'),
    sent: t('Tjek din e-mail', 'Check your email'),
    verified: t('E-mail bekræftet', 'Email verified'),
    phone: t('Dit mobilnummer', 'Your phone number'),
    sms: t('Bekræft dit nummer', 'Verify your number'),
    reset: t('Vælg en ny adgangskode', 'Choose a new password'),
    changed: t('Adgangskoden er ændret', 'Password changed'),
  };
  const info: Record<Step, string> = {
    login: t('Log ind for at se dine ordrer og favoritter.', 'Sign in to see your orders and favourites.'),
    register: t('Gem dine favoritter og følg dine ordrer.', 'Save your favourites and follow your orders.'),
    verify: addr
      ? t('Indtast den sekscifrede kode fra e-mailen til ', 'Enter the six-digit code sent to ') + addr
      : t('Vi bekræfter din e-mail …', 'Confirming your email …'),
    forgot: t(
      'Vi sender et link, hvis e-mailen er registreret.',
      'If your email is registered, we’ll send you a reset link.',
    ),
    sent: t(
      'Følg linket i e-mailen for at vælge en ny adgangskode.',
      'Follow the link in your email to choose a new password.',
    ),
    verified: t('Du kan nu bruge din konto.', 'Your account is ready to use.'),
    phone: t(
      'Vi sender en kode via SMS til dit danske nummer.',
      'We’ll send a verification text to your Danish number.',
    ),
    sms: t('Indtast koden sendt til ', 'Enter the code sent to ') + number,
    reset: t('Du bliver logget ud på dine andre enheder.', 'You’ll be signed out on your other devices.'),
    changed: t('Log ind med din nye adgangskode.', 'Sign in with your new password.'),
  };
  function change(next: Step) {
    act.clear();
    setWarning('');
    setCode('');
    setPassword('');
    setResent(false);
    move(next);
  }
  function exit() {
    finish();
    router.replace(session ? '/account' : '/');
  }
  /** Signed in: move the guest cart over, then back to where the person came from. */
  async function enter() {
    setPassword('');
    finish();
    const skipped = await mergeCart().catch(() => -1);
    if (skipped) router.replace({ pathname: '/cart', params: { merge: skipped < 0 ? 'retry' : 'partial' } });
    else if (next === 'checkout') router.dismissTo('/checkout');
    else router.replace('/account');
  }
  function submit() {
    Keyboard.dismiss();
    setWarning('');
    act.clear();
    if (done) {
      if (session) exit();
      else change('login');
      return;
    }
    if (signup && (!first.trim() || !last.trim()))
      return setWarning(t('Skriv både fornavn og efternavn.', 'Enter both your first and last name.'));
    if ((login || signup || forgot || verify) && !/^\S+@[^\s@]+\.[^\s@]+$/.test(addr))
      return setWarning(t('Skriv en gyldig e-mail.', 'Enter a valid email.'));
    if ((login && !password) || ((signup || reset) && password.length < 10))
      return setWarning(
        signup || reset
          ? t('Brug mindst 10 tegn.', 'Use at least 10 characters.')
          : t('Skriv din adgangskode.', 'Enter your password.'),
      );
    if (pin && !/^\d{6}$/.test(code)) return setWarning(t('Skriv alle seks cifre.', 'Enter all six digits.'));
    if (step === 'phone' && !/^\+45\d{8}$/.test(number))
      return setWarning(t('Brug otte cifre.', 'Use eight digits.'));
    void act.run(async () => {
      if (login) {
        await identity.login(addr, password);
        await enter();
        return;
      }
      if (reset) {
        await identity.reset(link, password);
        // The reset ended every session, also the one on this phone.
        if (session) await identity.forget();
        change('changed');
        return;
      }
      if (signup) {
        await identity.register(addr, password, first.trim(), last.trim(), locale);
        wait(60);
        change('verify');
        return;
      }
      if (verify) {
        await identity.verify(addr, code);
        if (session) await identity.sync();
        change('verified');
        return;
      }
      if (forgot) {
        await identity.forgot(addr);
        change('sent');
        return;
      }
      if (step === 'phone') {
        if (!(await identity.requestPhone(number, locale, 'verify_phone'))) {
          await identity.verifyPhone(number, '000000');
          router.replace('/account');
          return;
        }
        wait(60);
        change('sms');
        return;
      }
      if (sms) {
        await identity.verifyPhone(number, code);
        router.replace('/account');
      }
    });
  }
  if (reset && !link) return <Redirect href="/login" />;
  if ((step === 'phone' || sms) && !session) return <Redirect href="/login" />;
  if (session && (initial === 'login' || initial === 'register') && !act.busy && step !== 'verified')
    return <Redirect href="/account" />;
  const text = done
    ? session
      ? t('Min konto', 'My account')
      : t('Log ind', 'Sign in')
    : pin
      ? t('Bekræft', 'Verify')
      : forgot
        ? t('Send link', 'Send reset link')
        : reset
          ? t('Gem adgangskode', 'Save password')
          : signup
          ? t('Opret konto', 'Create account')
          : login
            ? t('Log ind', 'Sign in')
            : t('Send kode', 'Send code');
  return (
    <Page>
      <Row style={{ justifyContent: 'space-between' }}>
        <IconBtn
          label={t('Tilbage', 'Back')}
          icon={ArrowLeft}
          on={() => {
            if (act.busy) return;
            if (sms) change('phone');
            else if (verify && initial !== 'verify') change('register');
            else if (forgot || step === 'sent') change('login');
            else exit();
          }}
        />
        <T b size={17}>
          Restaurant DK
        </T>
        <Language />
      </Row>
      {login || signup ? (
        <View
          style={{ borderRadius: 23, overflow: 'hidden', height: signup ? 112 : 155, backgroundColor: C.soft }}
        >
          <Image
            source={signup ? signupPhoto : loginPhoto}
            style={{ flex: 1 }}
            contentFit="cover"
          />
        </View>
      ) : (
        <View
          style={{
            width: 66,
            height: 66,
            backgroundColor: done ? C.mint : C.peach,
            borderRadius: 23,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {done ? (
            <Check size={32} color={C.green} />
          ) : pin ? (
            <ShieldCheck size={34} color={C.accent} />
          ) : (
            <KeyRound size={32} color={C.accent} />
          )}
        </View>
      )}
      <View style={{ gap: 5 }}>
        <T size={28} b>
          {titles[step]}
        </T>
        <T color={C.muted}>{info[step]}</T>
      </View>
      {signup && (
        <Row style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <Input
            icon={UserRound}
            label={t('Fornavn', 'First name')}
            autoCapitalize="words"
            autoComplete="given-name"
            value={first}
            onChangeText={setFirst}
            maxLength={80}
          />
          <Input
            icon={UserRound}
            label={t('Efternavn', 'Last name')}
            autoCapitalize="words"
            autoComplete="family-name"
            value={last}
            onChangeText={setLast}
            maxLength={80}
          />
        </Row>
      )}
      {(login || signup || forgot || (byLink && !session && verify)) && (
        <Input
          label="E-mail"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoComplete="email"
          icon={Mail}
          placeholder="navn@example.dk"
          maxLength={254}
        />
      )}
      {(login || signup || reset) && (
        <View style={{ gap: 5 }}>
          <Input
            icon={LockKeyhole}
            label={t('Adgangskode', 'Password')}
            secret
            autoComplete={login ? 'current-password' : 'new-password'}
            value={password}
            onChangeText={setPassword}
            maxLength={128}
            onSubmitEditing={submit}
          />
          {!login ? (
            <T size={13} color={password.length >= 10 ? C.green : C.muted}>
              {t('Mindst 10 tegn. Undgå dit e-mailnavn.', 'At least 10 characters. Avoid your email name.')}
            </T>
          ) : (
            <Tap style={{ alignSelf: 'flex-end' }} disabled={act.busy} on={() => change('forgot')}>
              <T color={C.accent} size={14} b>
                {titles.forgot}
              </T>
            </Tap>
          )}
        </View>
      )}
      {step === 'phone' && (
        <Input
          label={t('Mobilnummer', 'Phone')}
          icon={Phone}
          placeholder="+45 12 34 56 78"
          keyboardType="phone-pad"
          autoComplete="tel"
          value={phone}
          onChangeText={setPhone}
        />
      )}
      {pin && (
        <>
          <Input
            label={t('Bekræftelseskode', 'Verification code')}
            icon={KeyRound}
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            autoComplete={sms ? otpAutofill : 'one-time-code'}
            placeholder="000000"
            onSubmitEditing={submit}
          />
          <Tap
            disabled={!!seconds || act.busy}
            on={() =>
              void act.run(async () => {
                if (sms) await identity.requestPhone(number, locale, 'verify_phone');
                else await identity.resend(addr);
                wait(60);
                setResent(true);
                setCode('');
              })
            }
          >
            <T b color={C.accent}>
              {t('Send kode igen', 'Resend code')}
              {seconds ? ' (' + seconds + 's)' : ''}
            </T>
          </Tap>
          {resent && <T color={C.green}>{t('Ny kode sendt', 'New code sent')}</T>}
        </>
      )}
      {(warning || !!act.error) && (
        <View accessibilityRole="alert" accessibilityLiveRegion="polite">
          <T color={C.red}>{warning || message(act.error, t)}</T>
        </View>
      )}
      <Btn
        title={act.busy ? t('Vent et øjeblik…', 'Please wait…') : text}
        busy={act.busy}
        icon={ArrowRight}
        on={submit}
        disabled={act.busy}
      />
      {(login || signup) && apple && (
        <View style={{ opacity: act.busy ? 0.5 : 1 }} pointerEvents={act.busy ? 'none' : 'auto'}>
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            cornerRadius={15}
            style={{ width: '100%', height: 52 }}
            onPress={() =>
              void act.run(async () => {
                if (await appleSession(locale)) await enter();
              })
            }
          />
        </View>
      )}
      {(login || signup) && google && (
        <Btn
          alt
          disabled={act.busy}
          title={t('Fortsæt med Google', 'Continue with Google')}
          on={() =>
            void act.run(async () => {
              if (await googleSession(locale)) await enter();
            })
          }
        />
      )}
      {(login || signup) && (
        <Tap disabled={act.busy} on={() => change(login ? 'register' : 'login')} style={{ alignItems: 'center' }}>
          <T>
            {login ? t('Ny her? ', 'New here? ') : t('Har du en konto? ', 'Already a member? ')}
            <T b color={C.accent}>
              {login ? t('Opret konto', 'Create account') : t('Log ind', 'Sign in')}
            </T>
          </T>
        </Tap>
      )}
      {login && <Btn alt disabled={act.busy} title={t('Fortsæt som gæst', 'Continue as guest')} on={exit} />}
      {verify && (
        <Card>
          <T size={13}>
            {t(
              'Har du allerede en konto? Log ind med din adgangskode.',
              'Already registered? Sign in with your password.',
            )}
          </T>
          <Btn
            alt
            title={session ? t('Tilbage', 'Back') : t('Log ind', 'Sign in')}
            on={() => (session ? exit() : change('login'))}
          />
        </Card>
      )}
    </Page>
  );
}
