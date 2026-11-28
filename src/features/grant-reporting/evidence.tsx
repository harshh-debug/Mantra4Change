import Image from "next/image";
import type { EvidenceAsset } from "../../lib/data/types";

export function EvidenceGallery({ evidence }: { evidence: EvidenceAsset[] }) {
  return <section className="evidence-gallery" id="evidence-index" aria-labelledby="evidence-heading">
    <h2 id="evidence-heading">Supporting evidence</h2>
    {evidence.length ? <>
      <p className="section-note">Synthetic materials for this grant and month. Outcome figures come from school responses.</p>
      <div className="gallery-grid">
        {evidence.map((asset) => <figure className="evidence-item" id={`evidence-${asset.recordId}`} key={asset.recordId}>
          <div className="evidence-preview">
            <Image src={asset.publicUrl} alt={asset.caption} fill sizes="(max-width: 640px) 90vw, (max-width: 900px) 45vw, 615px" />
          </div>
          <figcaption>
            <div className="evidence-meta"><span>{asset.district}</span><span className="synthetic-label">Synthetic</span></div>
            <h3>{asset.title}</h3>
            <p>{asset.caption}</p>
            <a className="text-action" href={asset.publicUrl} target="_blank" rel="noreferrer"
              aria-label={`Open full-size image in a new tab: ${asset.title}`}>Open full-size image</a>
          </figcaption>
        </figure>)}
      </div>
    </> : <p className="empty-evidence">No indexed evidence for this grant and month. You can still generate a report.</p>}
  </section>;
}
