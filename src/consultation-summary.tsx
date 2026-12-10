import type { Point3 } from './coordinates';
import { consultationQuestions } from './narration-text';

export function ConsultationSummary({
  prediction, region, regionExplanation, point, onClose,
}: {
  prediction: boolean;
  region?: string;
  regionExplanation?: string;
  point?: Point3;
  onClose: () => void;
}) {
  return (
    <section className="consultation-summary" aria-labelledby="summary-heading">
      <h2 id="summary-heading">Consultation summary</h2>
      <p>Sample MRI case UCSF-PDGM-0004</p>
      <dl>
        <dt>Finding shown in the viewer</dt>
        <dd>{prediction ? 'Experimental AI prediction' : 'Original supplied annotation'}</dd>
        <dt>Finding source</dt>
        <dd>The sample includes a tumor outline supplied with the UCSF-PDGM dataset.</dd>
        {region && (
          <>
            <dt>Selected atlas region</dt>
            <dd>{region} (approximate). {regionExplanation}</dd>
          </>
        )}
        {point && (
          <>
            <dt>Tapped scan location (RAS, mm)</dt>
            <dd>{point.map((coordinate) => coordinate.toFixed(1)).join(', ')}</dd>
          </>
        )}
      </dl>
      {prediction && <p>The displayed prediction is experimental. Region overlap is based on the supplied annotation.</p>}
      <h3>Questions for a consultation</h3>
      <ul>{consultationQuestions.map((question) => <li key={question}>{question}</li>)}</ul>
      <p>Educational sample. Use the source images and the radiology report for clinical interpretation.</p>
      <p>Source: <a href="https://doi.org/10.7937/tcia.bdgf-8v37">UCSF-PDGM via The Cancer Imaging Archive</a> (CC BY 4.0).</p>
      <div className="actions summary-actions">
        <button onClick={() => window.print()}>Print or save PDF</button>
        <button onClick={onClose}>Close summary</button>
      </div>
    </section>
  );
}
