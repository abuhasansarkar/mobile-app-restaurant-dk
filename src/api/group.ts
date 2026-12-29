import { api, ApiError, vault, type Entity } from './client';

/** F39: a group order. The link opens the list; the key says which person on the list you are. */
export type GroupOrder = Entity['GroupOrder'];
export const GROUP_NAME_MAX = 40;
/** People on the list have no account and get no live events, so a running list is fetched often. */
export const GROUP_POLL = 8000;
export type NewLine = {
  itemId?: string;
  variantId?: string;
  optionIds?: string[];
  comboId?: string;
  choices?: { slotId: string; choiceId: string; qty: number }[];
  qty: number;
};
const slot = (token: string) => 'group.' + token;
const withKey = async (token: string) => ({ 'x-group-key': (await vault.read(slot(token))) ?? '' });

export async function readGroup(token: string): Promise<GroupOrder> {
  const key = await vault.read(slot(token));
  const { data } = await api.GET('/api/v1/group-orders/{token}', {
    params: { path: { token }, header: key ? { 'x-group-key': key } : {} },
  });
  return data as GroupOrder;
}
export async function joinGroup(token: string, name: string) {
  const { data } = await api.POST('/api/v1/group-orders/{token}/join', { params: { path: { token } }, body: { name } });
  await vault.write(slot(token), data!.key);
}
export async function addToGroup(token: string, body: NewLine) {
  await api.POST('/api/v1/group-orders/{token}/items', { params: { path: { token }, header: await withKey(token) }, body });
}
/** 0 takes the line off the list. */
export async function setGroupQty(token: string, lineId: string, qty: number): Promise<GroupOrder> {
  const params = { path: { token, lineId }, header: await withKey(token) };
  const { data } = qty
    ? await api.PATCH('/api/v1/group-orders/{token}/items/{lineId}', { params, body: { qty } })
    : await api.DELETE('/api/v1/group-orders/{token}/items/{lineId}', { params });
  return data as GroupOrder;
}
/** The link no longer works: ordered, ended or never there. */
export const groupGone = (error: unknown) => error instanceof ApiError && [400, 404].includes(error.status);
