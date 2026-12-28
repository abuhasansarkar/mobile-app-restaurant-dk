import { preview } from '../api/client';
import { Checkout as Demo } from '../ordering';
import { Checkout as Live } from '../live/checkout';
export default function Route() {
  return preview ? <Demo /> : <Live />;
}
