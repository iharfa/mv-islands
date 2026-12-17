import { cachedJson } from "@/lib/http";
import { prisma } from "@/lib/db";

export async function GET() {
  const snapshots = await prisma.snapshot.findMany({
    include: { files: true },
    orderBy: { snapshotDate: "desc" },
  });
  return cachedJson({ snapshots });
}
