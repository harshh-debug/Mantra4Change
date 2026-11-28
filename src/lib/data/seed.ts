import "server-only";

import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Seed } from "./types";

let seed: Seed | undefined;

export function readSeed(): Readonly<Seed> {
  if (!seed) {
    const file = join(process.cwd(), "data/generated/seed.json");
    seed = JSON.parse(readFileSync(file, "utf-8")) as Seed;
  }
  return seed;
}
