import { useEffect, useState } from 'react';
import { playNarration, stopSpeech } from './speech';
import { consultationQuestions, originalExplanation, predictionExplanation } from './narration-text';
import { DemoAiPanel } from './demo-ai-panel';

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
        <button onClick={readAloud}>Read aloud</button>
        <button onClick={stopSpeech}>Stop reading</button>
      </div>
      {speechStatus && <p role="status">{speechStatus}</p>}
      <h3>Questions for a consultation</h3>
      <ul>{consultationQuestions.map((question) => <li key={question}>{question}</li>)}</ul>
      {!prediction && <DemoAiPanel />}
    </section>
  );
}
