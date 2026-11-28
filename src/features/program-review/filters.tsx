"use client";

import { useState } from "react";
import Link from "next/link";
import type { Filters } from "./review";

type Props = {
  filters: Filters;
  months: string[];
  districts: string[];
  blocks: { district: string; block: string }[];
};

export function FilterForm({ filters, months, districts, blocks }: Props) {
  const [district, setDistrict] = useState(filters.district ?? "");
  const [block, setBlock] = useState(filters.block ?? "");
  return (
    <form action="/" className="filter-grid">
      <label>Month<select name="month" defaultValue={filters.month}>{months.map((month) =>
        <option key={month} value={month}>{new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en", { month: "long", year: "numeric", timeZone: "UTC" })}</option>)}</select></label>
      <label>District<select name="district" value={district} onChange={(event) => { setDistrict(event.target.value); setBlock(""); }}>
        <option value="">All districts</option>{districts.map((item) => <option key={item} value={item}>{item}</option>)}
      </select></label>
      <label>Block<select name="block" value={block} disabled={!district} onChange={(event) => setBlock(event.target.value)}>
        <option value="">All blocks</option>{blocks.filter((item) => item.district === district).map((item) => <option key={item.block} value={item.block}>{item.block}</option>)}
      </select></label>
      <label>Grade<select name="grade" defaultValue={filters.grade ?? ""}><option value="">All grades</option>{[6, 7, 8].map((grade) => <option key={grade} value={grade}>Grade {grade}</option>)}</select></label>
      <label>Subject<select name="subject" defaultValue={filters.subject ?? ""}><option value="">All subjects</option><option>Math</option><option>Science</option></select></label>
      <div className="filter-actions"><button type="submit">Apply filters</button><Link href="/">Reset</Link></div>
    </form>
  );
}
