import { preview } from '../api/client';
import { Payment as Demo } from '../ordering';
import { Payment as Live } from '../live/payment';
export default function Route() {
  return preview ? <Demo /> : <Live />;
}
