import { preview } from '../api/client';
import { Browse as Demo } from '../discovery';
import { Catalog } from '../live/home';
export default function Route() {
  return preview ? <Demo search /> : <Catalog search />;
}
