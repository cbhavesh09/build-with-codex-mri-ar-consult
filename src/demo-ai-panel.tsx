import { useRef, useState, type FormEvent } from 'react';
import { generateDemoExplanation } from './demo-ai';

export function DemoAiPanel() {
  const keyInput = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = keyInput.current;
    const key = input?.value.trim();
    if (!input || !key || loading) return;
    input.value = '';
    setLoading(true);
    setError('');
    setAnswer('');
    try {
      setAnswer(await generateDemoExplanation(key));
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not reach Gemini.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <details>
      <summary>Try a Gemini explanation</summary>
      <p>This optional request sends fixed demo facts to Google. It never sends the scan, imported files, or selected coordinates.</p>
      <form onSubmit={(event) => void submit(event)} autoComplete="off">
        <div className="actions">
          <label>Your Gemini API key <input ref={keyInput} type="password" autoComplete="off" required /></label>
          <button type="submit" disabled={loading}>{loading ? 'Generating…' : 'Generate explanation'}</button>
        </div>
      </form>
      {error && <p role="alert">{error}</p>}
      {answer && <p aria-live="polite"><strong>Gemini draft:</strong> {answer}</p>}
    </details>
  );
}
