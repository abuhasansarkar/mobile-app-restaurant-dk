import { preview } from '../api/client';
import { Redirect } from 'expo-router';
import { AuthForm } from '../auth/forms';
export default function Route() {
  return preview ? <Redirect href="/" /> : <AuthForm initial="register" />;
}
