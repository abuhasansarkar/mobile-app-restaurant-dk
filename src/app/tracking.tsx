import { preview } from '../api/client';
import { Tracking as Demo } from '../ordering';
import { Tracking as Live } from '../live/orders';
export default function Route() {
  return preview ? <Demo /> : <Live />;
}
