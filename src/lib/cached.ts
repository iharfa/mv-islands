/**
 * Cached reads for data that does not depend on a request's filters.
 * The islands and conflicts pages stay dynamic (they read searchParams), but
 * their numbers, dropdowns and list pages are the same for every visitor with
 * the same filters, so they are cached here instead of re-queried each time.
 * Admin edits call revalidateTag(REGISTRY_TAG, "max").
 */
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";

export const REGISTRY_TAG = "registry";
// This cache outlives a deploy, but new data arrives with one, so each deployment gets its own entries.
const DEPLOY = process.env.VERCEL_DEPLOYMENT_ID ?? "local";
const opts = { revalidate: 604800, tags: [REGISTRY_TAG] };
export const PAGE_SIZE = 50;

export const getAtollOptions = unstable_cache(
  () => prisma.atoll.findMany({ select: { code: true, name: true }, orderBy: { code: "asc" } }),
  ["atoll-options", DEPLOY],
  opts,
);

export const getConflictDashboard = unstable_cache(
  async () => {
    const monthAgo = new Date(Date.now() - 30 * 86400e3);
    const [total, unresolved, severe, recentResolved, fieldGroups, sevGroups, fieldsAll, byAtollRaw] = await Promise.all([
      prisma.dataConflict.count(),
      prisma.dataConflict.count({ where: { status: "unresolved" } }),
      prisma.dataConflict.count({ where: { severity: { in: ["high", "critical"] } } }),
      prisma.dataConflict.count({ where: { status: "resolved", reviewedAt: { gte: monthAgo } } }),
      prisma.dataConflict.groupBy({ by: ["fieldName"], _count: { _all: true }, orderBy: { _count: { fieldName: "desc" } }, take: 10 }),
      prisma.dataConflict.groupBy({ by: ["severity"], _count: { _all: true } }),
      prisma.dataConflict.findMany({ distinct: ["fieldName"], select: { fieldName: true }, orderBy: { fieldName: "asc" } }),
      prisma.island.findMany({
        where: { unresolvedConflicts: { gt: 0 } },
        select: { unresolvedConflicts: true, atoll: { select: { code: true } } },
      }),
    ]);

    // Conflicts by atoll (top 10)
    const atollCounts = new Map<string, number>();
    for (const i of byAtollRaw) {
      const code = i.atoll?.code ?? "—";
      atollCounts.set(code, (atollCounts.get(code) ?? 0) + i.unresolvedConflicts);
    }
    const byAtoll = [...atollCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10)
      .map(([name, count]) => ({ name, count }));

    return {
      total, unresolved, severe, recentResolved, fieldsAll, byAtoll,
      byField: fieldGroups.map((g) => ({ fieldName: g.fieldName, count: g._count._all })),
      bySeverity: sevGroups.map((g) => ({ name: g.severity, count: g._count._all })),
    };
  },
  ["conflict-dashboard", DEPLOY],
  { ...opts, revalidate: 86400 }, // "resolved in the last 30 days" moves daily
);

/**
 * One page of a filtered list. Pass `known: true` only when every filter is one of the offered
 * values: free text would let anyone fill the cache with one-off entries.
 * Results must be plain JSON (dates as strings), because that is how a cached copy comes back.
 */
function cachedList<A, R>(name: string, read: (args: A) => Promise<R>) {
  const cached = unstable_cache(read, [name, DEPLOY], opts);
  return (args: A, known: boolean) => (known ? cached(args) : read(args));
}

/** Page number from the URL; anything that is not a positive whole number is page 1. */
export const pageNumber = (v: string | undefined) => {
  const n = Math.trunc(Number(v));
  return n >= 1 && n <= 1000 ? n : 1;
};

type IslandFilters = { q?: string; atoll?: string; status?: string; sort?: string; page: number };
export const getIslandList = cachedList("island-list", async ({ q, atoll, status, sort, page }: IslandFilters) => {
  const where = {
    ...(q ? { OR: [{ name: { contains: q } }, { dhivehiName: { contains: q } }] } : {}),
    ...(atoll ? { atoll: { code: atoll } } : {}),
    ...(status ? { status } : {}),
  };
  const orderBy =
    sort === "area" ? { areaSqKm: "desc" as const }
    : sort === "completeness" ? { overallScore: "desc" as const }
    : sort === "conflicts" ? { unresolvedConflicts: "desc" as const }
    : { name: "asc" as const };

  const [islands, total] = await Promise.all([
    prisma.island.findMany({
      where,
      include: { atoll: { select: { code: true, name: true } } },
      orderBy,
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
    }),
    prisma.island.count({ where }),
  ]);
  // Only the census rows for the islands on this page.
  const populations = await prisma.islandPopulation.findMany({
    where: { sourceSlug: "census-2022", islandId: { in: islands.map((i) => i.id) } },
    select: { islandId: true, total: true },
  });
  const popByIsland = new Map(populations.map((p) => [p.islandId, p.total]));
  return {
    total,
    rows: islands.map((i) => ({
      id: i.id,
      slug: i.slug,
      name: i.name,
      dhivehiName: i.dhivehiName,
      atollName: i.atoll ? `${i.atoll.name} (${i.atoll.code})` : null,
      status: i.status,
      areaSqKm: i.areaSqKm,
      population: popByIsland.get(i.id) ?? null,
      overallScore: i.overallScore,
      unresolvedConflicts: i.unresolvedConflicts,
    })),
  };
});

type ConflictFilters = { status?: string; severity?: string; field?: string; atoll?: string; page: number };
export const getConflictList = cachedList("conflict-list", async ({ status, severity, field, atoll, page }: ConflictFilters) => {
  const where = {
    ...(status ? { status } : {}),
    ...(severity ? { severity } : {}),
    ...(field ? { fieldName: field } : {}),
    ...(atoll ? { island: { atoll: { code: atoll } } } : {}),
  };
  const [conflicts, total] = await Promise.all([
    prisma.dataConflict.findMany({
      where,
      include: { island: { select: { slug: true, name: true, atoll: { select: { code: true, name: true } } } } },
      orderBy: [{ status: "asc" }, { detectedAt: "desc" }],
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
    }),
    prisma.dataConflict.count({ where }),
  ]);
  return {
    total,
    conflicts: conflicts.map((c) => ({
      ...c,
      detectedAt: c.detectedAt.toISOString(),
      reviewedAt: c.reviewedAt?.toISOString() ?? null,
    })),
  };
});
