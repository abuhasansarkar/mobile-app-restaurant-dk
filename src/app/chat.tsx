import { Redirect } from 'expo-router';
import { preview } from '../api/client';
import { Chat } from '../live/chat';
export default function Route() {
  return preview ? <Redirect href="/" /> : <Chat />;
}
