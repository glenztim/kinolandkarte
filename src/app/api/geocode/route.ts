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
const cache = new Map<string, GeocodeResult>();

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim();

  if (!query) {
    return NextResponse.json({ error: "Missing query" }, { status: 400 });
  }

  const normalized = query.toLowerCase();
  const cached = cache.get(normalized);
  if (cached) {
    return NextResponse.json(cached);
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

  cache.set(normalized, result);
  return NextResponse.json(result);
}
