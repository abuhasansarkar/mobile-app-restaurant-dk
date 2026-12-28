import { preview } from '../api/client';
import { Shift as Demo } from '../driver';
import { Shift as Live } from '../live/driver';
export default function Route() {
  return preview ? <Demo /> : <Live />;
}
