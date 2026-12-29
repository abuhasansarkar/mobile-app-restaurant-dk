import { Redirect } from 'expo-router';
import { preview } from '../api/client';
import { Details } from '../live/details';
export default function Route() {
  return preview ? <Redirect href="/" /> : <Details />;
}
