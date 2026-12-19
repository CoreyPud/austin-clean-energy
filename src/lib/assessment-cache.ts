// Browser copy of a finished roof lookup, so reopening the same property is instant and makes no
// new Google roof lookups. Keyed by address, property type and (when given) the exact map point.
const PREFIX = "assessment-result-v2-campus:";
export const ASSESSMENT_CACHE_DAYS = 30;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;
export interface AssessmentCacheKey { address: string; propertyType: string; location?: { lat: number; lng: number } | null }

export function assessmentCacheKey({ address, propertyType, location }: AssessmentCacheKey): string {
  const point = location ? `${location.lat.toFixed(5)},${location.lng.toFixed(5)}` : "";
  return `${PREFIX}${address.trim().toLowerCase().replace(/\s+/g, " ")}|${propertyType}|${point}`;
}

const entries = (store: Store) =>
  Array.from({ length: store.length }, (_, i) => store.key(i)).filter((k): k is string => !!k && k.startsWith(PREFIX));

export function readAssessmentCache<T = unknown>(store: Store, key: AssessmentCacheKey, now = Date.now()): T | null {
  const k = assessmentCacheKey(key);
  try {
    const raw = store.getItem(k);
    if (!raw) return null;
    const { savedAt, data } = JSON.parse(raw);
    if (!data || !(now - savedAt <= ASSESSMENT_CACHE_DAYS * 86400000)) { store.removeItem(k); return null; }
    return data as T;
  } catch { return null; }
}

/** Saves the result; when the browser's storage is full, drops the oldest saved lookups and retries. */
export function writeAssessmentCache(store: Store, key: AssessmentCacheKey, data: unknown, now = Date.now()): boolean {
  const k = assessmentCacheKey(key);
  const value = JSON.stringify({ savedAt: now, data });
  for (;;) {
    try { store.setItem(k, value); return true; } catch {
      const oldest = entries(store).filter((e) => e !== k)
        .map((e) => { try { return { e, at: JSON.parse(store.getItem(e) || "{}").savedAt ?? 0 }; } catch { return { e, at: 0 }; } })
        .sort((a, b) => a.at - b.at)[0];
      if (!oldest) return false;
      store.removeItem(oldest.e);
    }
  }
}
