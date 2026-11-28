import { GrantScreen } from "../../features/grant-reporting/screen";
import type { GrantSearch } from "../../features/grant-reporting/facts";
import { readSeed } from "../../lib/data/seed";

export default async function GrantsPage({ searchParams }: { searchParams: Promise<GrantSearch> }) {
  return <GrantScreen seed={readSeed()} search={await searchParams} />;
}
