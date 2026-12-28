import { preview } from '../api/client';
import { Restaurant as Demo } from '../discovery';
import { Restaurant as Live } from '../live/restaurant';
export default function Route() {
  return preview ? <Demo /> : <Live />;
}
