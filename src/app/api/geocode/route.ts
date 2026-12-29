import { NextResponse } from "next/server";

interface GeocodeResult {
  latitude: number;
  longitude: number;
  label: string;
}

interface NominatimResult {
  lat: string;
  lon: string;
  display_name: string;
}

// Per Nominatim's usage policy: identify the application, and never exceed
// 1 request/second — module-level state, so this throttles every request
// this server process makes, not per browser session. That is in fact
// stricter than a per-session limiter would be, since it's the total load
// this app puts on Nominatim, which is what the policy actually governs.
const USER_AGENT = "Kinokarte/1.0 (+glenztim@gmail.com)";
const MIN_REQUEST_INTERVAL_MS = 1000;
let lastRequestAt = 0;

// Cache successful lookups by normalized query so a repeat search for the
// same place never re-hits Nominatim. Best-effort (resets on cold start),
// same tradeoff as the existing Wikimedia image cache in this codebase.
//
// Privacy: the keys are user-typed search texts, so entries are deleted after
// CACHE_TTL_MS (24 h) at the latest and the cache is capped. Nothing is
// persisted (no DB/file) and no IP or timestamp of the request is stored.
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX_ENTRIES = 500;

interface CacheEntry {
  result: GeocodeResult;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry>();

/**
 * Deletes every expired entry. Runs on each request (not only on a cache hit)
 * so an expired search text is removed from memory even if nobody searches for
 * it again. A Map iterates in insertion order and every entry has the same
 * TTL, so the oldest (= first to expire) entries come first and the loop can
 * stop at the first live one.
 */
function purgeExpired(now: number) {
  for (const [key, entry] of cache) {
    if (entry.expiresAt > now) break;
    cache.delete(key);
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim();

  if (!query) {
    return NextResponse.json({ error: "Missing query" }, { status: 400 });
  }

  const normalized = query.toLowerCase();
  purgeExpired(Date.now());
  const cached = cache.get(normalized);
  if (cached) {
    return NextResponse.json(cached.result);
  }

  const waitMs = Math.max(0, lastRequestAt + MIN_REQUEST_INTERVAL_MS - Date.now());
  if (waitMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  lastRequestAt = Date.now();

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", query);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "1");
  url.searchParams.set("countrycodes", "de");

  let result: GeocodeResult | null = null;
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT },
    });
    if (response.ok) {
      const data = (await response.json()) as NominatimResult[];
      const first = data[0];
      if (first) {
        result = {
          latitude: parseFloat(first.lat),
          longitude: parseFloat(first.lon),
          label: first.display_name.split(",")[0]?.trim() || query,
        };
      }
    }
  } catch {
    result = null;
  }

  if (!result) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  // Insert after (re)deleting so the entry moves to the end of the Map and
  // insertion order stays equal to expiry order (see purgeExpired).
  const now = Date.now();
  purgeExpired(now);
  cache.delete(normalized);
  while (cache.size >= CACHE_MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
  cache.set(normalized, { result, expiresAt: now + CACHE_TTL_MS });
  return NextResponse.json(result);
}
