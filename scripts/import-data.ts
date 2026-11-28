import { mkdir, readFile, realpath, rename, rm, stat, writeFile } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";
import sharp from "sharp";
import type { EvidenceAsset, Seed } from "../src/lib/data/types.ts";
import { auditSeed } from "./audit-data.ts";
import { grantDirectory, readEvidence, readFinance, readPerformance, readSchools } from "./normalize-data.ts";

async function readImage(root: string, asset: EvidenceAsset) {
  const source = join(root, grantDirectory, asset.relativePath);
  const images = await realpath(join(root, grantDirectory, "images"));
  const file = await realpath(source);
  const location = relative(images, file);
  if (!location || location === ".." || location.startsWith(`..${sep}`) ||
    resolve(images, location) !== file || !(await stat(file)).isFile()) {
    throw new Error(`image must resolve to a file inside the supplied images folder: ${asset.relativePath}`);
  }

  const bytes = await readFile(file);
  const image = sharp(bytes, { failOn: "warning", limitInputPixels: 20_000_000 });
  if ((await image.metadata()).format !== "png") throw new Error(`expected PNG: ${asset.relativePath}`);
  await image.raw().toBuffer();
  return bytes;
}

async function replaceEvidence(staging: string, destination: string) {
  const previous = join(staging, "previous-evidence");
  let hadPrevious = true;
  try {
    await rename(destination, previous);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    hadPrevious = false;
  }
  try {
    await rename(join(staging, "evidence"), destination);
  } catch (error) {
    if (hadPrevious) await rename(previous, destination);
    throw error;
  }
}

const root = resolve(import.meta.dirname, "..");
const generated = join(root, "data", "generated");
const publicDirectory = join(root, "public");
const staging = join(generated, ".import-staging");

async function main() {
  await mkdir(generated, { recursive: true });
  try {
    await mkdir(staging);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    throw new Error("An import already owns data/generated/.import-staging");
  }

  try {
    const schools = readSchools(root);
    const seed: Seed = {
      schemaVersion: 1,
      synthetic: true,
      months: [...new Set(schools.map((school) => school.reportingMonth))].sort(),
      schools,
      financeLines: readFinance(root),
      grantPerformance: readPerformance(root),
      evidence: readEvidence(root),
    };
    const diagnostics = auditSeed(seed);
    await mkdir(join(staging, "evidence"));
    for (const asset of seed.evidence) {
      try {
        const bytes = await readImage(root, asset);
        await writeFile(join(staging, "evidence", asset.fileName), bytes);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`${asset.source.file}:${asset.source.row}: ${asset.recordId}: ${message}`, { cause: error });
      }
    }
    await writeFile(join(staging, "seed.json"), `${JSON.stringify(seed)}\n`);
    await writeFile(join(staging, "diagnostics.json"), `${JSON.stringify(diagnostics, null, 2)}\n`);

    await mkdir(publicDirectory, { recursive: true });
    await replaceEvidence(staging, join(publicDirectory, "evidence"));
    await rename(join(staging, "diagnostics.json"), join(generated, "diagnostics.json"));
    await rename(join(staging, "seed.json"), join(generated, "seed.json"));

    console.log(`Imported ${schools.length} school responses, ${seed.financeLines.length} finance lines, ` +
      `${seed.grantPerformance.length} grant reports and ${seed.evidence.length} checked evidence records.`);
    console.log(`Recorded ${diagnostics.financeRateDiscrepancies.length} supplied finance rate discrepancies and ` +
      `${diagnostics.cumulativeDiscrepancies.length} cumulative rollup discrepancies.`);
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
