import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { Image } from 'expo-image';
import { Bike, MapPin, Minus, Plus, type LucideIcon } from 'lucide-react-native';
import { useApp } from '../store';
import { C, IconBtn, T, Tap } from '../ui';

/**
 * A small map from picture tiles, like the website's: no map SDK and no key in the app. Set
 * EXPO_PUBLIC_MAP_TILE_URL to a provider you have an agreement with before real traffic.
 */
const TILE = 256;
const tiles = process.env.EXPO_PUBLIC_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const headers = Platform.OS === 'web' ? undefined : { 'User-Agent': 'RestaurantDK/1.0 (mobile app)' };
type Point = { lat: number; lng: number };
export type Pin = Point & { kind: 'driver' | 'home'; label: string };
const icons: Record<Pin['kind'], LucideIcon> = { driver: Bike, home: MapPin };

function project({ lat, lng }: Point, z: number) {
  const scale = TILE * 2 ** z,
    sin = Math.min(Math.max(Math.sin((lat * Math.PI) / 180), -0.9999), 0.9999);
  return { x: ((lng + 180) / 360) * scale, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale };
}
export function PinMap({ pins, label }: { pins: Pin[]; label: string }) {
  const { t } = useApp(),
    [size, setSize] = useState({ w: 0, h: 190 }),
    [zoom, setZoom] = useState(0);
  let z = 16;
  const box = (level: number) => {
    const at = pins.map((p) => project(p, level)),
      xs = at.map((p) => p.x),
      ys = at.map((p) => p.y);
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  };
  while (z > 5 && size.w && (box(z).right - box(z).left > size.w - 90 || box(z).bottom - box(z).top > size.h - 90)) z--;
  z = Math.min(18, Math.max(5, z + zoom));
  const b = box(z),
    left = (b.left + b.right) / 2 - size.w / 2,
    top = (b.top + b.bottom) / 2 - size.h / 2,
    n = 2 ** z,
    cells: { key: string; uri: string; x: number; y: number }[] = [];
  if (size.w && pins.length)
    for (let y = Math.max(0, Math.floor(top / TILE)); y <= Math.min(n - 1, Math.floor((top + size.h) / TILE)); y++)
      for (let x = Math.floor(left / TILE); x <= Math.floor((left + size.w) / TILE); x++)
        cells.push({
          key: `${z}/${x}/${y}`,
          uri: tiles.replace('{z}', String(z)).replace('{x}', String(((x % n) + n) % n)).replace('{y}', String(y)),
          x: x * TILE - left,
          y: y * TILE - top,
        });
  return (
    <View
      onLayout={(e) => setSize({ w: Math.round(e.nativeEvent.layout.width), h: 190 })}
      style={{ height: 190, borderRadius: 15, overflow: 'hidden', backgroundColor: '#eee9dc' }}
    >
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={label + ': ' + pins.map((p) => p.label).join(', ')}
        style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }}
      >
        {cells.map((c) => (
          <Image
            key={c.key}
            source={{ uri: c.uri, headers }}
            cachePolicy="disk"
            style={{ position: 'absolute', left: c.x, top: c.y, width: TILE, height: TILE }}
          />
        ))}
        {size.w > 0 &&
          pins.map((p) => {
            const at = project(p, z),
              Icon = icons[p.kind];
            return (
              <View
                key={p.kind}
                style={{
                  position: 'absolute',
                  left: at.x - left - 19,
                  top: at.y - top - 19,
                  width: 38,
                  height: 38,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 19,
                  borderWidth: 2,
                  borderColor: 'white',
                  backgroundColor: p.kind === 'driver' ? C.orange : C.ink,
                }}
              >
                <Icon color="white" size={18} />
              </View>
            );
          })}
      </View>
      <View style={{ position: 'absolute', right: 8, top: 8, gap: 6 }}>
        <IconBtn icon={Plus} label={t('Zoom ind', 'Zoom in')} on={() => setZoom(zoom + 1)} />
        <IconBtn icon={Minus} label={t('Zoom ud', 'Zoom out')} on={() => setZoom(zoom - 1)} />
      </View>
      <Tap
        label="OpenStreetMap"
        on={() => void Linking.openURL('https://www.openstreetmap.org/copyright')}
        style={{ position: 'absolute', left: 0, bottom: 0, minHeight: 0, backgroundColor: '#ffffffd9', paddingHorizontal: 6, paddingVertical: 2 }}
      >
        <T size={11}>© OpenStreetMap</T>
      </Tap>
    </View>
  );
}
