"use client";

import { useEffect, useState } from "react";
import { draftAsText } from "./draft";
import type { Draft } from "./draft";

export function Report({ draft }: { draft: Draft }) {
  const [generated, setGenerated] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const [selectionChanged, setSelectionChanged] = useState(false);
  useEffect(() => {
    const clearDraft = () => { setGenerated(false); setCopyStatus(""); setSelectionChanged(true); };
    window.addEventListener("grant-selection-change", clearDraft);
    return () => window.removeEventListener("grant-selection-change", clearDraft);
  }, []);
  async function copy() {
    try {
      await navigator.clipboard.writeText(draftAsText(draft));
      setCopyStatus("Report copied with source references.");
    } catch {
      setCopyStatus("Copy failed. Select the report and sources below to copy manually.");
    }
  }
  return <section className="report-section" aria-labelledby="draft-title">
    <div className="section-title"><div><h2 id="draft-title">Report draft</h2><p>Generated from the selected facts using a rule-based template.</p></div>
      <div className="draft-actions"><button type="button" disabled={selectionChanged} onClick={() => { setGenerated(true); setCopyStatus(""); }}>Generate report</button>
        {generated && <button className="secondary-button" type="button" onClick={copy}>Copy report</button>}</div>
    </div>
    {generated ? <div className="draft-body">
      {draft.sections.map((section) => <div className="draft-section" key={section.heading}><h3>{section.heading}</h3><p>{section.text}{" "}
        {section.references.map((id) => <a className="citation" href={id === "scope" || id === "outcomes" || id === "finance" || id === "status" ? `#fact-${id}` : id === "evidence-index" ? "#evidence-index" : `#evidence-${id}`} key={id}>[{id}]</a>)}</p></div>)}
      <h3>Sources</h3><ul className="source-list">{draft.references.map((ref) => <li key={ref.id}><strong>[{ref.id}] {ref.label}</strong> · {ref.source}</li>)}</ul>
      <p className="copy-status" role="status">{copyStatus}</p>
    </div> : <p className="draft-placeholder">{selectionChanged ? "Apply the selection to generate its report." : "Generate a report to review its text and references."}</p>}
  </section>;
}
