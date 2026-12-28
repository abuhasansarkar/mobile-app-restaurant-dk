import { preview } from '../api/client';
import { Login as Demo } from '../account';
import { AuthForm } from '../auth/forms';
export default function Route() {
  return preview ? <Demo /> : <AuthForm initial="login" />;
}
