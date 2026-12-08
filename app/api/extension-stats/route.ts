import { NextResponse } from "next/server";

// Cache the route response for 24 hours — CWS user counts update daily at most
export const revalidate = 86400;

interface ExtensionStats {
  users: number;
  rating: number;
  ratingCount: number;
}

const FALLBACK: ExtensionStats = { users: 841, rating: 5.0, ratingCount: 8 };
const CACHE_TTL_MS = 86_400_000; // 24 hours
const UPSTREAM_TIMEOUT_MS = 4_000;
const STORE_ID_PATTERN = /^[a-z]{32}$/;

const CACHE_HEADERS = {
  "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
};

const FALLBACK_HEADERS = {
  "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=3600",
};

const memoryCache = new Map<string, { data: ExtensionStats; expiresAt: number }>();
const inFlightRequests = new Map<string, Promise<{ data: ExtensionStats; ok: boolean }>>();

function parseExtensionStats(html: string): ExtensionStats {
  // Find the last "<digits> users" occurrence without allocating an array of all matches
  const usersRegex = /([\d,]+)\s*users/g;
  let lastUsersRaw: string | null = null;
  let match: RegExpExecArray | null;
  while ((match = usersRegex.exec(html)) !== null) {
    lastUsersRaw = match[1];
  }

  const users = lastUsersRaw
    ? parseInt(lastUsersRaw.replace(/,/g, ""), 10)
    : FALLBACK.users;

  const ratingMatch = html.match(/<span[^>]*>\s*(\d+\.\d+)\s*<\/span>/);
  const rating = ratingMatch ? parseFloat(ratingMatch[1]) : FALLBACK.rating;

  const ratingCountMatch = html.match(/(\d+)\s*ratings/);
  const ratingCount = ratingCountMatch
    ? parseInt(ratingCountMatch[1], 10)
    : FALLBACK.ratingCount;

  return { users, rating, ratingCount };
}

async function fetchExtensionStats(storeId: string): Promise<{ data: ExtensionStats; ok: boolean }> {
  const existing = inFlightRequests.get(storeId);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const res = await fetch(
        `https://chromewebstore.google.com/detail/${storeId}`,
        {
          next: { revalidate: 86400 },
          signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            Accept: "text/html",
            "Accept-Language": "en-US,en;q=0.9",
          },
        }
      );

      if (!res.ok) {
        return { data: FALLBACK, ok: false };
      }

      const html = await res.text();
      const data = parseExtensionStats(html);
      memoryCache.set(storeId, { data, expiresAt: Date.now() + CACHE_TTL_MS });
      return { data, ok: true };
    } catch {
      return { data: FALLBACK, ok: false };
    } finally {
      inFlightRequests.delete(storeId);
    }
  })();

  inFlightRequests.set(storeId, promise);
  return promise;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const storeId = searchParams.get("id");

  if (!storeId || !STORE_ID_PATTERN.test(storeId)) {
    return NextResponse.json(FALLBACK, { headers: FALLBACK_HEADERS });
  }

  const cached = memoryCache.get(storeId);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json(cached.data, { headers: CACHE_HEADERS });
  }

  // Serve stale cached data immediately while refreshing in the background
  if (cached) {
    void fetchExtensionStats(storeId);
    return NextResponse.json(cached.data, { headers: CACHE_HEADERS });
  }

  const result = await fetchExtensionStats(storeId);
  return NextResponse.json(result.data, {
    headers: result.ok ? CACHE_HEADERS : FALLBACK_HEADERS,
  });
}
