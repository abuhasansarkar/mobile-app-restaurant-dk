import { View } from 'react-native';
import { Bike, MapPin, Store } from 'lucide-react-native';
import Svg, { Rect, Path } from 'react-native-svg';
import { T, C } from './ui';
import { useApp } from './store';

/** Illustrative route only. The demo never requests location access. */
export function RoutePreview() {
  const { t } = useApp();
  return (
    <View
      style={{ borderRadius: 15, overflow: 'hidden', height: 156, backgroundColor: '#eee9dc' }}
      accessible
      accessibilityLabel={t('Illustration af ruten. Ingen GPS.', 'Illustrative route. No GPS.')}
    >
      <Svg width="100%" height="100%" viewBox="0 0 320 156" preserveAspectRatio="none">
        <Rect x="184" y="80" width="75" height="53" rx="8" fill="#cce1be" />
        <Path
          d="M-30 70L100 -20 M-20 130L200 -10 M-10 174L290 -10 M40 177L320 5 M36 -20L150 172 M119 -20L240 172 M210 -20L312 156 M-10 78H330 M-5 125H330"
          stroke="white"
          strokeWidth={8}
        />
        <Path d="M-5 0L25 25L35 65L103 165" stroke="#b7dfe8" strokeWidth={19} fill="none" />
        <Path d="M42 113L101 78H176L264 24" stroke="white" strokeWidth={10} fill="none" strokeLinejoin="round" />
        <Path
          d="M42 113L101 78H176L264 24"
          stroke={C.orange}
          strokeWidth={5}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
      {[Store, Bike, MapPin].map((Icon, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: i === 0 ? '8%' : i === 1 ? '44%' : '77%',
            top: [96, 58, 8][i],
            padding: 8,
            borderRadius: 22,
            backgroundColor: i === 1 ? C.orange : C.ink,
            borderWidth: 2,
            borderColor: 'white',
          }}
        >
          <Icon color="white" size={18} />
        </View>
      ))}
      <View
        style={{
          position: 'absolute',
          right: 6,
          bottom: 6,
          backgroundColor: C.white,
          borderRadius: 8,
          padding: 5,
        }}
      >
        <T size={11}>{t('Demorute · Ingen GPS', 'Demo route · No GPS')}</T>
      </View>
    </View>
  );
}
