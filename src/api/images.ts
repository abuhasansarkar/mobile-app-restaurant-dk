import { useEffect, useSyncExternalStore } from "react";
import type { ImageSource } from "expo-image";
import { api, type Entity } from "./client";

type Slot = Entity["PlatformImage"]["slot"];
type Images = Partial<Record<Slot, Entity["Image"]>>;

/** Photos the platform's administrators chose for fixed places in the app. The built-in ones stay until these arrive. */
let images: Images = {};
let at = 0;
const FRESH = 5 * 60_000;
const listeners = new Set<() => void>();

function refresh() {
  if (Date.now() - at < FRESH) return;
  at = Date.now();
  api.GET("/api/v1/platform-images").then(
    (r) => {
      images = Object.fromEntries(r.data!.items.map((i) => [i.slot, i.image]));
      listeners.forEach((fn) => fn());
    },
    // Offline or not reachable: keep what there is and ask again next time.
    () => void (at = 0),
  );
}
export function usePlatformImages() {
  useEffect(refresh, []);
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => images,
    () => images,
  );
}
/** The chosen photo of a place, or the built-in one. */
export function usePlatformImage(
  slot: Slot,
  builtIn: number,
): number | ImageSource {
  const chosen = usePlatformImages()[slot]?.full.webp;
  return chosen ? { uri: chosen } : builtIn;
}
