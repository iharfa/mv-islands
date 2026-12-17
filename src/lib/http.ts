import { NextResponse } from "next/server";

/**
 * Cache-Control for public, read-only API responses. `s-maxage` lets Vercel's CDN
 * serve repeat requests without invoking a function; stale-while-revalidate keeps
 * responses fast while the CDN refreshes in the background.
 */
export const PUBLIC_CACHE = "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400";

export function cachedJson(data: unknown, init?: { status?: number }) {
  return NextResponse.json(data, { status: init?.status, headers: { "Cache-Control": PUBLIC_CACHE } });
}
