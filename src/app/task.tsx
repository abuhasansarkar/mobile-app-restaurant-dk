import { preview } from '../api/client';
import { TaskView as Demo } from '../driver';
import { TaskView as Live } from '../live/driver';
export default function Route() {
  return preview ? <Demo /> : <Live />;
}
