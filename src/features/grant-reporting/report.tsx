"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { citation, citationText, draftAsText } from "./draft";
import type { Draft, Reference } from "./draft";

type Selection = {
  grantId: string;
  month: string;
  grants: { grantId: string; grantName: string; donor: string }[];
  months: { value: string; label: string }[];
};

export function Report({ draft, grantId, month, grants, months, overview, sourcePanels }: Selection & {
  draft?: Draft;
  overview?: ReactNode;
  sourcePanels?: Record<string, ReactNode>;
}) {
  const [pending, setPending] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const [showManualCopy, setShowManualCopy] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const sourcesRef = useRef<HTMLDetailsElement>(null);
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

  function focusSource(reference: Reference) {
    const sources = sourcesRef.current;
    if (!sources) return;
    sources.open = true;
    sources.querySelector<HTMLElement>(`#${CSS.escape(entryId(reference))}`)?.focus();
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
    {!generated && overview}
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
            return <a className="citation" href={`#${entryId(reference)}`} key={id}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
                event.preventDefault();
                focusSource(reference);
              }}>{citation(reference)} {reference.label}</a>;
          })}</p>
        </section>)}
        <p className="copy-status" role="status">{copyStatus}</p>
        {showManualCopy && <label>Report text<textarea className="manual-copy" readOnly value={draftAsText(draft)} onFocus={(event) => event.currentTarget.select()} /></label>}
      </div>
    </section>}
    {draft && <details className="source-details" id="sources-and-calculations" ref={sourcesRef}>
      <summary>Sources and calculations</summary>
      <ol className="source-entries">
        {draft.references.map((reference) => <li className="source-entry" id={entryId(reference)} tabIndex={-1} key={reference.id}>
          <h3>{citationText(reference)}</h3>
          {reference.context.map((line) => <p key={line}>{line}</p>)}
          {sourcePanels?.[reference.id]}
          {reference.gallery && <a className="text-action" href={`#${reference.gallery}`}>
            {reference.image ? "Go to evidence item" : "Go to evidence section"}
          </a>}
        </li>)}
      </ol>
    </details>}
  </>;
}

function entryId(reference: Reference) {
  return `source-${reference.id}`;
}
