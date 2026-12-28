import { preview } from '../api/client';
import { Address as Demo } from '../discovery';
import { Address as Live } from '../live/address';
export default function Route() {
  return preview ? <Demo /> : <Live />;
}
