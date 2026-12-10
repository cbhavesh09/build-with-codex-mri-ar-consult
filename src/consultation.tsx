import { useEffect, useState } from 'react';
import { speakOnDevice, stopSpeech } from './speech';

const originalExplanation = 'The orange area marks tissue outlined in the supplied tumor annotation for this sample MRI. The yellow marker points to a spot inside that outline. The crosshair shows that same spot from three directions on the scan.';
const predictionExplanation = 'The blue-green area shows where the experimental AI model predicted tumor tissue in this sample MRI. Tap the yellow marker to locate a point inside the prediction on the three scan views.';

export function Consultation({ prediction = false }: { prediction?: boolean }) {
  const explanation = prediction ? predictionExplanation : originalExplanation;
  const [speechStatus, setSpeechStatus] = useState('');

  useEffect(() => stopSpeech, [prediction]);

  function readAloud() {
    speakOnDevice(explanation, setSpeechStatus);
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
