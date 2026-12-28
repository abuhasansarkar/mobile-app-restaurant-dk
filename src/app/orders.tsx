import { preview } from '../api/client';
import { Orders as Demo } from '../ordering';
import { Orders as Live } from '../live/orders';
export default function Route() {
  return preview ? <Demo /> : <Live />;
}
