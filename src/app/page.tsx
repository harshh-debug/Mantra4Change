import { Dashboard } from "../features/program-review/dashboard";
import type { Search } from "../features/program-review/review";
import { readSeed } from "../lib/data/seed";

export default async function Home({ searchParams }: { searchParams: Promise<Search> }) {
  return <Dashboard seed={readSeed()} search={await searchParams} />;
}
