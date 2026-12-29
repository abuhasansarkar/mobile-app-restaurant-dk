import { api } from './client';
import { useResource } from './hooks';

export const readStatus = async () => (await api.GET('/api/v1/status')).data!;
/** F37: items with an age limit are shown, but only ordered online where the platform allows it. */
export function useAgeBlocked() {
  const allowed = useResource(readStatus, 'status').data?.ageRestrictedOrdering === true;
  return (minAge: number | null | undefined) => !!minAge && !allowed;
}
