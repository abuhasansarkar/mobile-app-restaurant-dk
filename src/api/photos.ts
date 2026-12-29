import { Platform } from 'react-native';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { api, ApiError } from './client';

/** F32: photos with a problem report. Only support opens them. */
export const PHOTOS_MAX = 3;
const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'] as const;
type ImageType = (typeof TYPES)[number];
export type Picked = ImagePicker.ImagePickerAsset;

/** The phone's own picker: the app gets the chosen photos only, so no permission is needed. */
export async function pickPhotos(room: number): Promise<Picked[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: room > 1,
    selectionLimit: room,
    quality: 0.8,
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  });
  return result.canceled ? [] : (result.assets ?? []).slice(0, room);
}
const byName = (name: string): string | undefined =>
  ({ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif' })[
    name.split('.').pop()?.toLowerCase() ?? ''
  ];
/** Sends one photo and returns its id, which goes along with the report. */
export async function uploadComplaintPhoto(orderId: string, asset: Picked): Promise<string> {
  const file = Platform.OS === 'web' ? asset.file : new File(asset.uri);
  if (!file) throw new ApiError('PHOTO_NOT_USABLE', 400);
  const contentType = (asset.mimeType || byName(asset.uri)) as ImageType | undefined;
  if (!contentType || !TYPES.includes(contentType)) throw new ApiError('UNSUPPORTED_FORMAT', 400);
  const size = file.size ?? 0;
  if (size > MAX_BYTES) throw new ApiError('FILE_TOO_LARGE', 400);
  const { data } = await api.POST('/api/v1/orders/{orderId}/complaints/photos', {
    params: { path: { orderId } },
    body: { contentType, size },
  });
  const { id, upload } = data!;
  const form = new FormData();
  for (const [name, value] of Object.entries(upload.fields)) form.append(name, value);
  form.append('file', file as Blob);
  // Straight to the storage, without any of this app's credentials.
  const stored = await fetch(upload.url, { method: 'POST', body: form, credentials: 'omit' });
  if (!stored.ok) throw new ApiError('PHOTO_NOT_USABLE', 400);
  await api.POST('/api/v1/orders/{orderId}/complaints/photos/{photoId}/complete', {
    params: { path: { orderId, photoId: id } },
  });
  return id;
}
