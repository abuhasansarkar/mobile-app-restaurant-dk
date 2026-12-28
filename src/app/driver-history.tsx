import { preview } from '../api/client';
import { DriverHistory as Demo } from '../driver';
import { DriverHistory as Live } from '../live/driver';
export default function Route() {
  return preview ? <Demo /> : <Live />;
}
