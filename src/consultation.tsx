import { useEffect, useState } from 'react';
import { playNarration, stopSpeech } from './speech';
import { consultationQuestions, originalExplanation, predictionExplanation } from './narration-text';
import { Icon } from './icon';

export function Consultation({ prediction = false }: { prediction?: boolean }) {
  const explanation = prediction ? predictionExplanation : originalExplanation;
  const [speechStatus, setSpeechStatus] = useState('');

  useEffect(() => stopSpeech, [prediction]);

  function readAloud() {
    playNarration(prediction ? 'prediction' : 'annotation', setSpeechStatus);
  }

  return (
    <section className="consultation-panel" aria-labelledby="consultation-heading">
      <h2 id="consultation-heading" tabIndex={-1}>About this finding</h2>
      <p>{explanation}</p>
      <div className="actions">
        <button onClick={readAloud}><Icon name="audio" />Read aloud</button>
        <button className="secondary-button" onClick={stopSpeech}>Stop reading</button>
      </div>
      {speechStatus && <p role="status">{speechStatus}</p>}
      <h3>Questions for a consultation</h3>
      <ul>{consultationQuestions.map((question) => <li key={question}>{question}</li>)}</ul>
      <details className="scan-reading-guide">
        <summary>How to read the three MRI views</summary>
        <dl>
          <div><dt>Axial</dt><dd>Looks across the brain from above or below.</dd></div>
          <div><dt>Coronal</dt><dd>Looks at the brain from the front or back.</dd></div>
          <div><dt>Sagittal</dt><dd>Looks at the brain from the side.</dd></div>
        </dl>
        <p>The crosshairs indicate the same location in all three views. Open the linked slices to see how the highlighted area changes across neighboring slices.</p>
      </details>
    </section>
  );
}
