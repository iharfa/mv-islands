/**
 * Files pre-generated at build time by scripts/build/static-exports.ts and
 * served as static assets under /static-data/. next.config.ts rewrites the
 * public /api/downloads/:file and /api/layers/:name URLs to them.
 */
export const DOWNLOAD_FILES = [
  "islands.geojson",
  "islands.csv",
  "islands-all-source-values.csv",
  "conflicts.csv",
  "aom-data-issues.csv",
  "source-registry.csv",
  "atolls.csv",
  "population.csv",
] as const;

// Whitelisted StatsMap-derived layers, copied from the raw archive.
export const LAYER_FILES: Record<string, string> = {
  "protected-areas": "ProtectedAreaEPA_25.geojson",
  "reefs": "Reef_0.geojson",
  "wetlands": "wetland_6.geojson",
  "vegetation": "veg_3.geojson",
  "resorts": "Resort_16.geojson",
  "airports": "Airport_10.geojson",
  "atoll-boundaries": "AtollBoundaryLine_20.geojson",
};
