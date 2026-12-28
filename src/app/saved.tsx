import { preview } from '../api/client';
import { Browse as Demo } from '../discovery';
import { Saved } from '../live/home';
export default function Route() {
  return preview ? <Demo saved /> : <Saved />;
}
