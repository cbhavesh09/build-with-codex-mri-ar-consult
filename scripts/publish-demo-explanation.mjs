import { mkdir, writeFile } from 'node:fs/promises';
import { demoAiModel, GeminiRequestError, generateDemoExplanation } from './demo-ai.ts';

const key = process.env.GEMINI_API_KEY?.trim();
let explanation = { source: 'built-in' };
if (key) {
  try {
    const text = await generateDemoExplanation(key);
    if (text.length <= 2000 && !text.includes(key)) {
      explanation = { source: 'gemini', model: demoAiModel, text };
      console.log('Gemini generated the public demo explanation.');
    } else {
      console.warn('Gemini output did not pass the publication check. Publishing the built-in explanation.');
    }
  } catch (error) {
    const reason = error instanceof GeminiRequestError
      ? `HTTP ${error.status}${error.reason ? ` / ${error.reason}` : ''}`
      : 'request or response error';
    console.warn(`Gemini generation was unavailable (${reason}). Publishing the built-in explanation.`);
  }
}

await mkdir('dist/cases/ucsf-0004', { recursive: true });
await writeFile('dist/cases/ucsf-0004/explanation.json', JSON.stringify(explanation) + '\n');
