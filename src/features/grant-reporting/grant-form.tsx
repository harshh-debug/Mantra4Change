"use client";

export function GrantForm({ grantId, month, grants, months }: {
  grantId: string;
  month: string;
  grants: { grantId: string; grantName: string; donor: string }[];
  months: { value: string; label: string }[];
}) {
  return <form action="/grants" className="grant-filter"
    onChange={() => window.dispatchEvent(new Event("grant-selection-change"))}>
    <label>Grant<select name="grant" defaultValue={grantId}>{grants.map((grant) =>
      <option key={grant.grantId} value={grant.grantId}>{grant.grantName} · {grant.donor}</option>)}</select></label>
    <label>Reporting month<select name="month" defaultValue={month}>{months.map((item) =>
      <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
    <button type="submit">Apply selection</button>
  </form>;
}
