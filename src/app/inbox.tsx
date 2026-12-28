import { preview } from '../api/client';
import { Redirect } from 'expo-router';
import { Inbox } from '../live/profile';
export default function Route() {
  return preview ? <Redirect href="/" /> : <Inbox />;
}
