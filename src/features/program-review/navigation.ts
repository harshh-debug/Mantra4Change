import type { Filters, Search } from "./review";

export function reviewNavigation(search: Search) {
  return {
    view: search.view === "compare" ? "compare" as const : "overview" as const,
    order: search.order === "highest" ? "highest" as const : "lowest" as const,
    districtPage: pageNumber(search.districtPage),
    blockPage: pageNumber(search.blockPage),
  };
}

function pageNumber(value: Search[string]) {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return 1;
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

export function reviewHref(filters: Filters, navigation: Partial<ReturnType<typeof reviewNavigation>> = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  if (navigation.view === "compare") {
    query.set("view", "compare");
    if (navigation.order === "highest") query.set("order", "highest");
    if (navigation.districtPage && navigation.districtPage > 1) query.set("districtPage", String(navigation.districtPage));
    if (navigation.blockPage && navigation.blockPage > 1) query.set("blockPage", String(navigation.blockPage));
  }
  return `/?${query}`;
}
