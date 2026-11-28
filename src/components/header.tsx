import Link from "next/link";

export function Header({ current }: { current: "review" | "grants" }) {
  return <header className="topbar"><div className="shell topbar-inner">
    <span className="brand">Mantra4Change <span>/</span> PBL Intelligence</span>
    <nav className="main-nav" aria-label="Main navigation">
      <Link href="/" aria-current={current === "review" ? "page" : undefined}>Program Review</Link>
      <Link href="/grants" aria-current={current === "grants" ? "page" : undefined}>Grant Reporting</Link>
    </nav>
    <span className="synthetic">Candidate project · Synthetic data</span>
  </div></header>;
}
