import { mkdir, writeFile } from 'node:fs/promises';
import { demoAiModel, GroqRequestError, generateDemoExplanation } from './demo-ai.ts';

const key = process.env.GROQ_API_KEY?.trim();
let explanation = { source: 'built-in' };
if (key) {
  try {
    const text = await generateDemoExplanation(key);
    if (text.length <= 2000 && !text.includes(key)) {
      explanation = { source: 'groq', model: demoAiModel, text };
      console.log('Groq generated the public demo explanation.');
    } else {
      console.warn('Groq output did not pass the publication check. Publishing the built-in explanation.');
    }
  } catch (error) {
    const reason = error instanceof GroqRequestError ? `HTTP ${error.status}` : 'request or response error';
    console.warn(`Groq generation was unavailable (${reason}). Publishing the built-in explanation.`);
  }
}

await mkdir('dist/cases/ucsf-0004', { recursive: true });
await writeFile('dist/cases/ucsf-0004/explanation.json', JSON.stringify(explanation) + '\n');
