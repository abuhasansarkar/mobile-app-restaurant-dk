import { preview } from '../api/client';
import { Support as Demo } from '../account';
import { Support as Live } from '../live/support';
export default function Route() {
  return preview ? <Demo /> : <Live />;
}
