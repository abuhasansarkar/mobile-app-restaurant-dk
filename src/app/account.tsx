import { preview } from '../api/client';
import { Account as Demo } from '../account';
import { Profile } from '../live/profile';
export default function Route() {
  return preview ? <Demo /> : <Profile />;
}
