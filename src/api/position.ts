import * as Location from 'expo-location';

/**
 * Where the phone is now; the caller has asked for permission. Android may offer to improve the
 * accuracy with Wi-Fi and mobile networks (`mayAsk`). Saying no there must not stop plain GPS.
 */
export async function currentPosition(mayAsk = true) {
  const read = (mayShowUserSettingsDialog: boolean) =>
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, mayShowUserSettingsDialog });
  if (!mayAsk) return read(false);
  try {
    return await read(true);
  } catch {
    return read(false);
  }
}
