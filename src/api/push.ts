import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { router, type Href } from 'expo-router';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { appPath } from '../logic/links';
import { api, ApiError, preview, useSession } from './client';

const KEY = 'rdk.push.v1';
const native = Platform.OS !== 'web' && !preview;
if (native)
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });

async function register(locale: 'da' | 'en') {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!native || !Device.isDevice || !projectId) throw new ApiError('PUSH_UNAVAILABLE');
  if (Platform.OS === 'android')
    await Notifications.setNotificationChannelAsync('default', {
      name: locale === 'da' ? 'Ordrer' : 'Orders',
      // eslint-disable-next-line import/namespace -- re-exported by the package's types.
      importance: Notifications.AndroidImportance.MAX,
    });
  let token: string;
  try {
    token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch {
    throw new ApiError('PUSH_UNAVAILABLE');
  }
  try {
    await api.PUT('/api/v1/me/native-device', { body: { token, locale } });
  } catch (error) {
    // 404: the server has push turned off.
    if (error instanceof ApiError && error.status === 404) throw new ApiError('PUSH_UNAVAILABLE');
    throw error;
  }
}
export const push = {
  isOn: async () => (await AsyncStorage.getItem(KEY).catch(() => null)) === 'on',
  async enable(locale: 'da' | 'en') {
    if (!native) throw new ApiError('PUSH_UNAVAILABLE');
    const { granted } = await Notifications.requestPermissionsAsync();
    if (!granted) throw new ApiError('PUSH_DENIED');
    await register(locale);
    await AsyncStorage.setItem(KEY, 'on');
  },
  async disable() {
    await AsyncStorage.removeItem(KEY);
    await api.DELETE('/api/v1/me/native-device').catch((error) => {
      if (!(error instanceof ApiError && error.status === 404)) throw error;
    });
  },
};
/** Keeps the registration fresh for the signed-in person and opens the order a message is about. */
export function usePush(ready: boolean, locale: 'da' | 'en') {
  const user = useSession()?.user.id;
  useEffect(() => {
    if (!native || !ready || !user) return;
    const refresh = async () => {
      if (!(await push.isOn())) return;
      if ((await Notifications.getPermissionsAsync()).granted) await register(locale);
    };
    void refresh().catch(() => undefined);
    const changed = Notifications.addPushTokenListener(() => void refresh().catch(() => undefined));
    return () => changed.remove();
  }, [ready, user, locale]);

  const handled = useRef('');
  useEffect(() => {
    if (!native || !ready) return;
    const open = (response: Notifications.NotificationResponse | null) => {
      if (!response || handled.current === response.notification.request.identifier) return;
      handled.current = response.notification.request.identifier;
      const url = response.notification.request.content.data?.url;
      router.push((typeof url === 'string' ? appPath(url) : '/inbox') as Href);
    };
    open(Notifications.getLastNotificationResponse());
    const tapped = Notifications.addNotificationResponseReceivedListener(open);
    return () => tapped.remove();
  }, [ready]);
}
