import { preview } from '../api/client';
import { Driver as Demo } from '../driver';
import { Driver as Live } from '../live/driver';
export default function Route() {
  return preview ? <Demo /> : <Live />;
}
