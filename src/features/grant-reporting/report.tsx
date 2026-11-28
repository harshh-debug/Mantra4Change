"use client";

import { useEffect, useRef, useState } from "react";
import { citation, citationText, draftAsText } from "./draft";
import type { Draft } from "./draft";

type Selection = {
  grantId: string;
  month: string;
  grants: { grantId: string; grantName: string; donor: string }[];
  months: { value: string; label: string }[];
};

export function Report({ draft, grantId, month, grants, months }: Selection & { draft?: Draft }) {
  const [pending, setPending] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const [showManualCopy, setShowManualCopy] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const version = useRef(0);

  useEffect(() => {
    if (generated) titleRef.current?.focus();
  }, [generated]);

  function changeSelection(form: HTMLFormElement) {
    const values = new FormData(form);
    version.current++;
    setPending(values.get("grant") !== grantId || values.get("month") !== month);
    setGenerated(false);
    setCopyStatus("");
    setShowManualCopy(false);
  }

  async function copy() {
    if (!draft || !generated || pending) return;
    const selectedVersion = version.current;
    try {
      await navigator.clipboard.writeText(draftAsText(draft));
      if (selectedVersion === version.current) setCopyStatus("Report copied with references.");
    } catch {
      if (selectedVersion === version.current) {
        setCopyStatus("Clipboard access is unavailable. Copy the text below.");
        setShowManualCopy(true);
      }
    }
  }

  const references = new Map(draft?.references.map((reference) => [reference.id, reference]));

  return <>
    <section className="filter-panel" aria-labelledby="selection-title">
      <h2 id="selection-title">Report selection</h2>
      <form action="/grants" className="grant-filter" onChange={(event) => changeSelection(event.currentTarget)}>
        <label>Grant<select name="grant" defaultValue={grantId}>{grants.map((grant) =>
          <option key={grant.grantId} value={grant.grantId}>{grant.grantName} · {grant.donor}</option>)}</select></label>
        <label>Reporting month<select name="month" defaultValue={month}>{months.map((item) =>
          <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
        <button type="submit" className="secondary-button">Apply selection</button>
      </form>
      {draft && <div className="applied-report">
        <div><p className="applied-label">Applied selection</p><p>{draft.title}</p></div>
        {generated ? <a className="text-action" href="#report-preview">Go to report</a> :
          <button type="button" disabled={pending} onClick={() => setGenerated(true)}>Generate report</button>}
        {pending && <p className="selection-status" role="status">Apply the selection to generate its report.</p>}
      </div>}
    </section>
    {generated && draft && <section className="report-section" aria-labelledby="report-preview">
      <div className="section-title">
        <div><h2 id="report-preview" tabIndex={-1} ref={titleRef}>Report preview</h2><p>{draft.title} · Synthetic assessment data</p></div>
        <button type="button" onClick={copy}>Copy report</button>
      </div>
      <div className="draft-body">
        <p className="muted">{draft.scope}</p>
        {draft.sections.map((section) => <section className="draft-section" key={section.heading}>
          <h3>{section.heading}</h3>
          {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          <p className="citation-links">{section.references.map((id) => {
            const reference = references.get(id)!;
            return <a className="citation" href={`#${reference.target}`} aria-label={citationText(reference)} key={id}>{citation(reference)}</a>;
          })}</p>
        </section>)}
        <h3>References</h3>
        <ul className="source-list">{draft.references.map((reference) =>
          <li key={reference.id}><a href={`#${reference.target}`}>{citationText(reference)}</a></li>)}</ul>
        <a className="text-action" href="#source-details">View source details</a>
        <p className="copy-status" role="status">{copyStatus}</p>
        {showManualCopy && <label>Report text<textarea className="manual-copy" readOnly value={draftAsText(draft)} onFocus={(event) => event.currentTarget.select()} /></label>}
      </div>
    </section>}
  </>;
}
