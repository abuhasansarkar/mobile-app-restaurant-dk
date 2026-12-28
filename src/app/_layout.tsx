import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { Startup } from '../auth/startup';
import { Store } from '../store';
export default function Layout() {
  const [loaded, error] = useFonts({
    Inter: require('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf'),
    Medium: require('@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'),
    Bold: require('@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf'),
  });
  const [reduce, set] = useState(true);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(set);
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', set);
    return () => listener.remove();
  }, []);
  if (!loaded && !error) return null;
  return (
    <Store>
      <Startup>
        <StatusBar style="dark" />
        <View style={{ flex: 1, backgroundColor: '#eee5db' }}>
          <View style={{ width: '100%', alignSelf: 'center', maxWidth: 560, flex: 1 }}>
            <Stack
              screenOptions={{
                headerShown: false,
                animation: reduce ? 'none' : 'slide_from_right',
                contentStyle: { backgroundColor: '#fbf6f1' },
              }}
            />
          </View>
        </View>
      </Startup>
    </Store>
  );
}
