import { useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ArrowLeft, ArrowRight, Bike, MapPin, ShoppingBag } from 'lucide-react-native';
import { T, Tap, Row, C, Btn, IconBtn } from '../ui';
import { Flag } from '../flag';
import { usePlatformImage } from '../api/images';
import { useApp } from '../store';
import { useWelcome } from './startup';

export function Brand({ inverse = false }: { inverse?: boolean }) {
  return (
    <Row style={{ gap: 9 }}>
      <View
        style={{
          backgroundColor: '#cc4a0b',
          width: 38,
          height: 38,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 13,
        }}
      >
        <T b size={23} color="white">
          R
        </T>
      </View>
      <T b size={18} color={inverse ? 'white' : C.ink}>
        Restaurant DK
      </T>
    </Row>
  );
}
export function Language() {
  const { lang, t } = useApp(),
    { language } = useWelcome();
  return (
    <Tap
      on={() => language(lang ? 0 : 1)}
      label={t('English', 'Dansk')}
      style={{ borderRadius: 28, paddingHorizontal: 15, backgroundColor: C.white, alignItems: 'center' }}
    >
      <Row style={{ gap: 7 }}>
        <Flag lang={lang ? 'da' : 'en'} size={16} />
        <T size={14} b>
          {lang ? 'DA' : 'EN'}
        </T>
      </Row>
    </Tap>
  );
}
export default function Welcome() {
  const { t } = useApp(),
    { finish } = useWelcome(),
    [index, set] = useState(0),
    { height } = useWindowDimensions();
  // Administrators can replace the three photos.
  const photos = [
    usePlatformImage('app_welcome_1', require('../../assets/menu/43.jpg')),
    usePlatformImage('app_welcome_2', require('../../assets/menu/16.jpg')),
    usePlatformImage('app_welcome_3', require('../../assets/menu/41.jpg')),
  ];
  const screens = [
    {
      icon: MapPin,
      tag: t('Lokale favoritter', 'Local favourites'),
      title: t('Smag på dit nabolag', 'Taste your neighbourhood'),
      text: t(
        'Find små pizzeriaer, sprøde burgere og nye favoritter lige rundt om hjørnet.',
        'Discover neighbourhood pizza, juicy burgers and new favourites just around the corner.',
      ),
    },
    {
      icon: ShoppingBag,
      tag: t('Op til 3 steder', 'Up to 3 places'),
      title: t('Flere steder. Én kurv.', 'More places. One cart.'),
      text: t(
        'Bestil fra flere restauranter. Se pris, leveringstid og betaling for hvert sted, før du vælger.',
        'Mix dishes from different kitchens. See each restaurant’s costs, timing and payment before ordering.',
      ),
    },
    {
      icon: Bike,
      tag: t('Levering eller afhentning', 'Delivery or pickup'),
      title: t('Følg din mad hele vejen', 'Follow every order'),
      text: t(
        'Se, når restauranten tager imod din ordre, og hvornår maden er klar eller på vej.',
        'See when the kitchen accepts your order and when your meal is ready or on its way.',
      ),
    },
  ];
  const s = screens[index],
    Icon = s.icon,
    last = index === 2;
  function leave(page: '/' | '/login' | '/register') {
    finish();
    router.replace(page);
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.paper }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
        <View
          style={{
            height: Math.min(460, Math.max(236, height * 0.45)),
            margin: 12,
            borderRadius: 30,
            overflow: 'hidden',
            backgroundColor: C.ink,
          }}
        >
          <Image source={photos[index]} style={{ position: 'absolute', inset: 0 }} contentFit="cover" />
          <LinearGradient
            colors={['rgba(19,10,3,.72)', 'transparent', 'rgba(19,10,3,.45)']}
            style={{ position: 'absolute', inset: 0 }}
          />
          <Row style={{ padding: 16, justifyContent: 'space-between' }}>
            <Brand inverse />
            <Language />
          </Row>
          <View style={{ flex: 1 }} />
          <Row
            style={{
              margin: 18,
              paddingVertical: 10,
              paddingHorizontal: 15,
              alignSelf: 'flex-start',
              borderRadius: 24,
              backgroundColor: C.white,
            }}
          >
            <Icon color={C.accent} size={19} />
            <T b size={14}>
              {s.tag}
            </T>
          </Row>
        </View>
        <View style={{ flexGrow: 1, paddingHorizontal: 24, paddingBottom: 18, gap: 12 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row style={{ gap: 6 }}>
              {screens.map((x, i) => (
                <View
                  key={i}
                  style={{
                    height: 6,
                    width: i === index ? 32 : 9,
                    borderRadius: 6,
                    backgroundColor: i === index ? C.orange : '#d7c6b7',
                  }}
                />
              ))}
            </Row>
            {!last ? (
              <Tap on={() => leave('/')}>
                <T b size={14} color={C.accent}>
                  {t('Spring over', 'Skip')}
                </T>
              </Tap>
            ) : (
              <View style={{ height: 44 }} />
            )}
          </Row>
          <T b size={33} style={{ letterSpacing: -1.4, lineHeight: 39 }}>
            {s.title}
          </T>
          <T size={16} color={C.muted} style={{ lineHeight: 24 }}>
            {s.text}
          </T>
          <View style={{ flex: 1, minHeight: 4 }} />
          <Row>
            {index > 0 && <IconBtn label={t('Tilbage', 'Back')} on={() => set(index - 1)} icon={ArrowLeft} />}
            <View style={{ flex: 1 }}>
              <Btn
                icon={ArrowRight}
                title={last ? t('Opret konto', 'Create account') : t('Næste', 'Next')}
                on={() => (last ? leave('/register') : set(index + 1))}
              />
            </View>
          </Row>
          {last && <Btn alt title={t('Fortsæt som gæst', 'Continue as guest')} on={() => leave('/')} />}
          <Tap on={() => leave('/login')} style={{ alignItems: 'center' }}>
            <T color={C.muted} size={14}>
              {t('Har du en konto?  ', 'Already a member?  ')}
              <T color={C.accent} b>
                {t('Log ind', 'Sign in')}
              </T>
            </T>
          </Tap>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
