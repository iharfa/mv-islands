/**
 * Cached reads for data that does not depend on a request's filters.
 * The islands and conflicts pages stay dynamic (they read searchParams), but
 * their dashboard numbers and dropdown lists are the same for every visitor,
 * so they are cached here instead of re-queried on every request.
 * Admin edits call revalidateTag(REGISTRY_TAG, "max").
 */
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";

export const REGISTRY_TAG = "registry";
const opts = { revalidate: 3600, tags: [REGISTRY_TAG] };

export const getAtollOptions = unstable_cache(
  () => prisma.atoll.findMany({ select: { code: true, name: true }, orderBy: { code: "asc" } }),
  ["atoll-options"],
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
  ["conflict-dashboard"],
  opts,
);
