/**
 * Build step: writes the public download files and StatsMap map layers into
 * public/static-data/ so Vercel serves them from its CDN as static files.
 *
 * Before this, /api/downloads/* and /api/layers/* were serverless functions
 * that rebuilt multi-megabyte GeoJSON/CSV on every request (islands.geojson is
 * ~12 MB and is fetched by every Map Explorer visit), which was the main source
 * of Fluid Active CPU. next.config.ts rewrites the old URLs to these files, so
 * links and the public API paths are unchanged.
 *
 * Data is refreshed on every deploy (the ETL → commit → deploy cycle).
 */
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../../src/lib/db";
import {
  toCsv, islandsCanonicalRows, islandsGeoJson, conflictsRows, sourceRegistryRows,
  allSourceValuesRows, atollsRows, populationRows, aomDataIssuesRows,
} from "../../src/lib/exports";
import { DOWNLOAD_FILES, LAYER_FILES } from "../../src/lib/static-data";

const OUT = path.join(process.cwd(), "public", "static-data");

const GENERATORS: Record<(typeof DOWNLOAD_FILES)[number], () => Promise<string>> = {
  "islands.geojson": async () => JSON.stringify(await islandsGeoJson()),
  "islands.csv": async () => toCsv(await islandsCanonicalRows()),
  "islands-all-source-values.csv": async () => toCsv(await allSourceValuesRows()),
  "conflicts.csv": async () => toCsv(await conflictsRows()),
  "aom-data-issues.csv": async () => toCsv(await aomDataIssuesRows()),
  "source-registry.csv": async () => toCsv(await sourceRegistryRows()),
  "atolls.csv": async () => toCsv(await atollsRows()),
  "population.csv": async () => toCsv(await populationRows()),
};

async function main() {
  const downloadsDir = path.join(OUT, "downloads");
  const layersDir = path.join(OUT, "layers");
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(downloadsDir, { recursive: true });
  fs.mkdirSync(layersDir, { recursive: true });

  // Sequential: keeps peak DB connections and memory low during the build.
  for (const file of DOWNLOAD_FILES) {
    const body = await GENERATORS[file]();
    fs.writeFileSync(path.join(downloadsDir, file), body);
    console.log(`static-exports: downloads/${file} (${(Buffer.byteLength(body) / 1e6).toFixed(2)} MB)`);
  }

  for (const [name, file] of Object.entries(LAYER_FILES)) {
    const src = path.join(process.cwd(), "data", "raw", "statsmap", file);
    if (!fs.existsSync(src)) {
      console.warn(`static-exports: layer ${name} skipped — ${file} not found`);
      continue;
    }
    fs.copyFileSync(src, path.join(layersDir, `${name}.geojson`));
    console.log(`static-exports: layers/${name}.geojson`);
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
