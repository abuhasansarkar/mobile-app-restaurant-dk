import { Redirect } from 'expo-router';
import { preview } from '../api/client';
import { GroupHost } from '../live/group';
export default function Route() {
  return preview ? <Redirect href="/" /> : <GroupHost />;
}
