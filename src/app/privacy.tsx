import { preview } from '../api/client';
import { Privacy as Demo } from '../account';
import { Privacy as Live } from '../live/privacy';
export default function Route() {
  return preview ? <Demo /> : <Live />;
}
