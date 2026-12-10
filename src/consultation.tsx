import { useEffect, useState } from 'react';
import { playNarration, stopSpeech } from './speech';
import { originalExplanation, predictionExplanation } from './narration-text';

export function Consultation({ prediction = false }: { prediction?: boolean }) {
  const explanation = prediction ? predictionExplanation : originalExplanation;
  const [speechStatus, setSpeechStatus] = useState('');

  useEffect(() => stopSpeech, [prediction]);

  function readAloud() {
    playNarration(prediction ? 'prediction' : 'annotation', setSpeechStatus);
  }

  return (
    <section aria-labelledby="consultation-heading">
      <h2 id="consultation-heading">About this finding</h2>
      <p>{explanation}</p>
      <div className="actions">
        <button onClick={readAloud}>Read aloud</button>
        <button onClick={stopSpeech}>Stop reading</button>
      </div>
      {speechStatus && <p role="status">{speechStatus}</p>}
      <h3>Questions for a consultation</h3>
      <ul>
        <li>Can you show me where this area appears on the scan?</li>
        <li>What does the radiology report say about this area?</li>
      </ul>
    </section>
  );
}
