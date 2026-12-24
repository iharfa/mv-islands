import Link from "next/link";
import { getAtollOptions, getConflictDashboard, getConflictList, pageNumber, PAGE_SIZE } from "@/lib/cached";
import { SectionTitle, StatCard, Badge, severityBadgeKind } from "@/components/ui";
import { prettyFieldName } from "@/components/FieldValueTable";
import ConflictCharts from "@/components/ConflictCharts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Data Conflicts Dashboard" };

const STATUSES = ["unresolved", "under_review", "resolved", "source_outdated", "needs_external_confirmation"];
const SEVERITIES = ["low", "medium", "high", "critical"];
const STATUS_HELP: Record<string, string> = {
  unresolved: "Disagreement detected, not yet reviewed",
  under_review: "A reviewer is actively investigating",
  resolved: "Reviewed; canonical value confirmed with reason",
  source_outdated: "One source is known to carry stale data",
  needs_external_confirmation: "Requires confirmation from the source agency",
};

export default async function ConflictsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; severity?: string; field?: string; atoll?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const page = pageNumber(sp.page);
  const [dash, atolls] = await Promise.all([getConflictDashboard(), getAtollOptions()]);
  const known = (!sp.status || STATUSES.includes(sp.status))
    && (!sp.severity || SEVERITIES.includes(sp.severity))
    && (!sp.field || dash.fieldsAll.some((f) => f.fieldName === sp.field))
    && (!sp.atoll || atolls.some((a) => a.code === sp.atoll));
  const { conflicts, total: filteredTotal } = await getConflictList(
    { status: sp.status, severity: sp.severity, field: sp.field, atoll: sp.atoll, page }, known);
  const { total, unresolved, severe, recentResolved, fieldsAll, byAtoll } = dash;

  const pages = Math.ceil(filteredTotal / PAGE_SIZE);
  const qs = (overrides: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...sp, ...overrides })) if (v) params.set(k, String(v));
    return `?${params.toString()}`;
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 md:px-10 py-8 w-full">
      <SectionTitle action={<a className="btn btn-secondary" href="/api/downloads/conflicts.csv">Download conflicts.csv</a>}>
        Data Conflicts Dashboard
      </SectionTitle>
      <p className="text-sm text-ink-soft mb-6 max-w-3xl">
        When sources disagree, the registry records every value and publishes the disagreement here.
        Conflicts are never silently resolved — resolutions carry a reviewer note and an audit trail.
      </p>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-8">
        <StatCard label="Total conflicts" value={total.toLocaleString()} />
        <StatCard label="Unresolved" value={unresolved.toLocaleString()} hint="awaiting review" />
        <StatCard label="High / critical severity" value={severe.toLocaleString()} />
        <StatCard label="Resolved (30 days)" value={recentResolved.toLocaleString()} />
      </div>

      <ConflictCharts
        byField={dash.byField.map((g) => ({ name: prettyFieldName(g.fieldName), count: g.count }))}
        bySeverity={dash.bySeverity}
        byAtoll={byAtoll}
      />

      <details className="card p-4 mb-5 lg:open" open>
        <summary className="font-semibold text-ocean cursor-pointer min-h-[44px] flex items-center">Filters</summary>
        <form method="GET" className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <select name="status" defaultValue={sp.status ?? ""} aria-label="Status" className="border border-border-subtle rounded px-3 py-2.5 min-h-[44px] bg-white">
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select name="severity" defaultValue={sp.severity ?? ""} aria-label="Severity" className="border border-border-subtle rounded px-3 py-2.5 min-h-[44px] bg-white">
            <option value="">All severities</option>
            {SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select name="field" defaultValue={sp.field ?? ""} aria-label="Field" className="border border-border-subtle rounded px-3 py-2.5 min-h-[44px] bg-white">
            <option value="">All fields</option>
            {fieldsAll.map((f) => <option key={f.fieldName} value={f.fieldName}>{prettyFieldName(f.fieldName)}</option>)}
          </select>
          <select name="atoll" defaultValue={sp.atoll ?? ""} aria-label="Atoll" className="border border-border-subtle rounded px-3 py-2.5 min-h-[44px] bg-white">
            <option value="">All atolls</option>
            {atolls.map((a) => <option key={a.code} value={a.code}>{a.name} ({a.code})</option>)}
          </select>
          <button className="btn btn-ocean" type="submit">Apply</button>
        </form>
      </details>

      <p className="text-xs text-ink-soft mb-3 tabular-nums">{filteredTotal.toLocaleString()} conflicts match.</p>

      {/* Desktop table */}
      <div className="hidden lg:block card overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr><th>ID</th><th>Island</th><th>Atoll</th><th>Field</th><th>Canonical</th><th>Source values</th><th>Severity</th><th>Status</th><th>Detected</th><th>Reviewed</th></tr>
          </thead>
          <tbody>
            {conflicts.map((c) => {
              const values: { source: string; rawValue?: string; normalizedValue?: string; note?: string }[] = JSON.parse(c.sourceValues);
              return (
                <tr key={c.id}>
                  <td className="text-xs tabular-nums">{c.id.slice(-6)}</td>
                  <td>{c.island ? <Link prefetch={false} className="text-ocean underline" href={`/islands/${c.island.slug}?tab=conflicts`}>{c.island.name}</Link> : "—"}</td>
                  <td>{c.island?.atoll?.code ?? "—"}</td>
                  <td className="text-xs">{prettyFieldName(c.fieldName)}</td>
                  <td className="max-w-[160px] truncate" title={c.canonicalValue ?? ""}>{c.canonicalValue ?? "—"}</td>
                  <td className="max-w-[260px]">
                    <details>
                      <summary className="cursor-pointer text-xs text-ocean">{values.length} value{values.length > 1 ? "s" : ""}</summary>
                      <ul className="mt-1 text-xs space-y-0.5">
                        {values.map((v, i) => (
                          <li key={i}><strong>{v.source}:</strong> {v.note ?? v.normalizedValue ?? v.rawValue ?? "—"}</li>
                        ))}
                      </ul>
                    </details>
                  </td>
                  <td><Badge kind={severityBadgeKind(c.severity)}>{c.severity}</Badge></td>
                  <td><Badge kind={c.status === "resolved" ? "verified" : c.status === "unresolved" ? "error" : "pending"}>{c.status}</Badge></td>
                  <td className="text-xs tabular-nums">{c.detectedAt.slice(0, 10)}</td>
                  <td className="text-xs tabular-nums">{c.reviewedAt?.slice(0, 10) ?? "—"}{c.reviewerNote ? ` · ${c.reviewerNote}` : ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <ul className="lg:hidden space-y-3">
        {conflicts.map((c) => {
          const values: { source: string; rawValue?: string; normalizedValue?: string; note?: string }[] = JSON.parse(c.sourceValues);
          return (
            <li key={c.id} className="card p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm">
                  {c.island ? <Link prefetch={false} className="text-ocean underline" href={`/islands/${c.island.slug}?tab=conflicts`}>{c.island.name}</Link> : "Registry"}
                  <span className="text-ink-soft font-normal"> · {prettyFieldName(c.fieldName)}</span>
                </span>
                <Badge kind={severityBadgeKind(c.severity)}>{c.severity}</Badge>
              </div>
              <ul className="mt-2 text-xs space-y-0.5">
                {values.map((v, i) => (
                  <li key={i}><strong>{v.source}:</strong> {v.note ?? v.normalizedValue ?? v.rawValue ?? "—"}</li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] text-ink-soft">
                <Badge kind={c.status === "resolved" ? "verified" : c.status === "unresolved" ? "error" : "pending"}>{c.status}</Badge>
                <span className="ml-2 tabular-nums">detected {c.detectedAt.slice(0, 10)}</span>
              </p>
            </li>
          );
        })}
      </ul>

      {pages > 1 && (
        <nav className="mt-6 flex items-center justify-center gap-2" aria-label="Pagination">
          {page > 1 && <Link prefetch={false} className="btn btn-secondary" href={qs({ page: String(page - 1) })}>← Prev</Link>}
          <span className="text-sm text-ink-soft px-2 tabular-nums">Page {page} / {pages}</span>
          {page < pages && <Link prefetch={false} className="btn btn-secondary" href={qs({ page: String(page + 1) })}>Next →</Link>}
        </nav>
      )}

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-ocean mb-3">Conflict status definitions</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {STATUSES.map((s) => (
            <div key={s} className="card p-4">
              <Badge kind={s === "resolved" ? "verified" : s === "unresolved" ? "error" : "pending"}>{s}</Badge>
              <p className="text-sm text-ink-soft mt-2">{STATUS_HELP[s]}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
