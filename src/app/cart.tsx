import { preview } from '../api/client';
import { Cart as Demo } from '../ordering';
import { Cart as Live } from '../live/cart';
export default function Route() {
  return preview ? <Demo /> : <Live />;
}
