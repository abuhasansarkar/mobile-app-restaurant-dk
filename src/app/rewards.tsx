import { Redirect } from 'expo-router';
import { preview } from '../api/client';
import { Rewards } from '../live/rewards';
export default function Route() {
  return preview ? <Redirect href="/" /> : <Rewards />;
}
