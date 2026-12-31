import { useId } from 'react';
import { View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg';

/**
 * The flag of a language: Dannebrog for Danish, the Union Jack for English. Drawn, so it looks the
 * same on every phone. Decorative: always put the language's name next to it.
 */
export function Flag({ lang, size = 20 }: { lang: 'da' | 'en'; size?: number }) {
  // React's ids contain characters that url(#…) does not accept on every platform.
  const clip = 'flag' + useId().replace(/\W/g, '');
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{
        width: Math.round(size * 1.32),
        height: size,
        borderRadius: 4,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.15)',
      }}
    >
      {lang === 'da' ? (
        <Svg width="100%" height="100%" viewBox="0 0 37 28" preserveAspectRatio="xMidYMid slice">
          <Path fill="#c8102e" d="M0 0h37v28H0z" />
          <Path fill="#fff" d="M12 0h4v28h-4zM0 12h37v4H0z" />
        </Svg>
      ) : (
        <Svg width="100%" height="100%" viewBox="0 0 60 45" preserveAspectRatio="xMidYMid slice">
          <Defs>
            <ClipPath id={clip}>
              <Path d="M30 22.5h30V45zv22.5H0zH0V0zV0h30z" />
            </ClipPath>
          </Defs>
          <Path fill="#012169" d="M0 0h60v45H0z" />
          <Path stroke="#fff" strokeWidth={9} d="M0 0l60 45M60 0L0 45" />
          <G clipPath={`url(#${clip})`}>
            <Path stroke="#c8102e" strokeWidth={6} d="M0 0l60 45M60 0L0 45" />
          </G>
          <Path stroke="#fff" strokeWidth={15} d="M30 0v45M0 22.5h60" />
          <Path stroke="#c8102e" strokeWidth={9} d="M30 0v45M0 22.5h60" />
        </Svg>
      )}
    </View>
  );
}
