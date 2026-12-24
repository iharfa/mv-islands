import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import AtollIslands from "@/components/AtollIslands";

// Cached (ISR): rendered on first visit, then served from the CDN. Filters run in the browser.
// Refreshed weekly, on every deploy, and when an admin edit revalidates it.
export const revalidate = 604800;
export function generateStaticParams() {
  return [];
}

export default async function AtollPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const atoll = await prisma.atoll.findFirst({ where: { code } });
  if (!atoll) notFound();

  const islands = await prisma.island.findMany({
    where: { atollId: atoll.id },
    include: { population: { where: { sourceSlug: "census-2022" }, take: 1 } },
  });
  const rows = islands.map((i) => ({
    id: i.id, slug: i.slug, name: i.name, dhivehiName: i.dhivehiName,
    atollName: `${atoll.name} (${atoll.code})`, status: i.status, areaSqKm: i.areaSqKm,
    population: i.population[0]?.total ?? null,
    overallScore: i.overallScore, unresolvedConflicts: i.unresolvedConflicts,
  })).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="mx-auto max-w-[1440px] px-4 md:px-10 py-8 w-full">
      <nav className="text-xs text-ink-soft mb-3"><Link href="/atolls" className="underline">Atolls</Link> / {atoll.name}</nav>
      <div className="flex flex-wrap items-baseline gap-3 mb-1">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-ocean">{atoll.name}</h1>
        <span className="badge badge-info">{atoll.code}</span>
      </div>
      <p className="text-sm text-ink-soft mb-6">Natural atoll: {atoll.naturalAtoll ?? "—"}</p>

      <AtollIslands code={atoll.code} islands={rows} />
    </div>
  );
}
