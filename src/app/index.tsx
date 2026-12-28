import { preview, useSession } from '../api/client';
import Welcome from '../auth/welcome';
import { useApp } from '../store';
import { Browse as Demo } from '../discovery';
import { Catalog } from '../live/home';
export default function Route() {
  const { welcomed } = useApp(),
    session = useSession();
  return preview ? <Demo /> : !welcomed && !session ? <Welcome /> : <Catalog />;
}
