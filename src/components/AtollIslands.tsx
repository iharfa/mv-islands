"use client";

import { useEffect, useMemo, useState } from "react";
import { SectionTitle, StatCard } from "@/components/ui";
import IslandListRows, { IslandRow } from "@/components/IslandListRows";

const STATUSES = ["inhabited", "uninhabited", "resort", "industrial", "airport", "agricultural"];
const SORTS: Record<string, (a: IslandRow, b: IslandRow) => number> = {
  population: (a, b) => (b.population ?? -1) - (a.population ?? -1),
  area: (a, b) => (b.areaSqKm ?? -1) - (a.areaSqKm ?? -1),
  completeness: (a, b) => b.overallScore - a.overallScore,
  conflicts: (a, b) => b.unresolvedConflicts - a.unresolvedConflicts,
};
const NO_FILTERS = { q: "", status: "", sort: "" };

/**
 * An atoll's totals, filters and island list. Filtering happens in the browser so the page itself
 * can be served from the CDN; the filters stay in the URL, so filtered links can still be shared.
 * `islands` arrives sorted by name.
 */
export default function AtollIslands({ code, islands }: { code: string; islands: IslandRow[] }) {
  const [f, setF] = useState(NO_FILTERS);

  // After hydration: the cached HTML is the same for every query string.
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the URL during render would break hydration
    if (sp.size) setF({ q: sp.get("q") ?? "", status: sp.get("status") ?? "", sort: sp.get("sort") ?? "" });
  }, []);

  function update(change: Partial<typeof NO_FILTERS>) {
    const next = { ...f, ...change };
    setF(next);
    const sp = new URLSearchParams(Object.entries(next).filter(([, v]) => v));
    window.history.replaceState(null, "", sp.size ? `?${sp}` : window.location.pathname);
  }

  const rows = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const out = islands.filter((i) => (!q || i.name.toLowerCase().includes(q)) && (!f.status || i.status === f.status));
    const sort = Object.hasOwn(SORTS, f.sort) ? SORTS[f.sort] : null;
    return sort ? out.sort(sort) : out;
  }, [islands, f]);

  const totalPop = rows.reduce((s, r) => s + (r.population ?? 0), 0);
  const totalArea = rows.reduce((s, r) => s + (r.areaSqKm ?? 0), 0);
  const avgScore = rows.length ? Math.round(rows.reduce((s, r) => s + r.overallScore, 0) / rows.length) : 0;
  const conflicts = rows.reduce((s, r) => s + r.unresolvedConflicts, 0);
  const byStatus = new Map<string, number>();
  for (const r of rows) byStatus.set(r.status ?? "unknown", (byStatus.get(r.status ?? "unknown") ?? 0) + 1);

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-4 mb-8">
        <StatCard label="Islands" value={rows.length} />
        <StatCard label="Census 2022 population" value={totalPop.toLocaleString("en-US")} hint="Sum of island records" />
        <StatCard label="Land area" value={`${totalArea.toFixed(1)} km²`} />
        <StatCard label="Avg completeness" value={`${avgScore}%`} />
        <StatCard label="Unresolved conflicts" value={conflicts} href={`/conflicts?atoll=${code}`} />
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        {[...byStatus.entries()].map(([status, n]) => (
          <span key={status} className="badge badge-neutral">{status}: {n}</span>
        ))}
      </div>

      <SectionTitle
        action={
          <span className="flex gap-2">
            <a className="btn btn-secondary" href="/api/downloads/islands.csv">CSV</a>
            <a className="btn btn-secondary" href="/api/downloads/islands.geojson">GeoJSON</a>
          </span>
        }
      >
        Islands
      </SectionTitle>

      <form onSubmit={(e) => e.preventDefault()} className="card p-4 mb-5 grid gap-3 sm:grid-cols-3">
        <input name="q" value={f.q} onChange={(e) => update({ q: e.target.value })} placeholder="Search within atoll…" aria-label="Search islands"
          className="border border-border-subtle rounded px-3 py-2.5 min-h-[44px] focus:border-reef outline-none" />
        <select name="status" value={f.status} onChange={(e) => update({ status: e.target.value })} aria-label="Status" className="border border-border-subtle rounded px-3 py-2.5 min-h-[44px] bg-white">
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select name="sort" value={f.sort} onChange={(e) => update({ sort: e.target.value })} aria-label="Sort" className="border border-border-subtle rounded px-3 py-2.5 min-h-[44px] bg-white">
          <option value="">Sort: name</option>
          {Object.keys(SORTS).map((s) => <option key={s} value={s}>Sort: {s}</option>)}
        </select>
      </form>

      <IslandListRows islands={rows} />
    </>
  );
}
