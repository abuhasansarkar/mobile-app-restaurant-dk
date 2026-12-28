import { preview } from '../api/client';
import { Item as Demo } from '../discovery';
import { Item as Live } from '../live/restaurant';
export default function Route() {
  return preview ? <Demo /> : <Live />;
}
