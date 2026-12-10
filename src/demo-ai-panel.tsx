import { useEffect, useState } from 'react';
import { caseBase } from './mri-case';

export function DemoAiPanel() {
  const [answer, setAnswer] = useState<{ model: string; text: string }>();

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`${caseBase}explanation.json`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : undefined)
      .then((data) => {
        if (!controller.signal.aborted && data?.source === 'gemini' &&
          typeof data.text === 'string' && typeof data.model === 'string') {
          setAnswer({ text: data.text, model: data.model });
        }
      }).catch(() => {});
    return () => controller.abort();
  }, []);

  return answer && (
    <details>
      <summary>Gemini explanation</summary>
      <p>{answer.text}</p>
      <p>Generated from the public demo description by {answer.model}.</p>
    </details>
  );
}
