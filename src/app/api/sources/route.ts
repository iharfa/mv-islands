import { cachedJson } from "@/lib/http";
import { sourceRegistryRows } from "@/lib/exports";

export async function GET() {
  return cachedJson({ sources: await sourceRegistryRows() });
}
