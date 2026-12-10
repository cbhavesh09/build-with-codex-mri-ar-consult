import { mkdir, writeFile } from 'node:fs/promises';
import { demoAiModel, generateDemoExplanation } from './demo-ai.ts';

const key = process.env.GEMINI_API_KEY?.trim();
let explanation = { source: 'built-in' };
if (key) {
  try {
    const text = await generateDemoExplanation(key);
    if (text.length <= 2000 && !text.includes(key)) {
      explanation = { source: 'gemini', model: demoAiModel, text };
    }
  } catch {
    console.warn('Gemini generation was unavailable. Publishing the built-in explanation.');
  }
}

await mkdir('dist/cases/ucsf-0004', { recursive: true });
await writeFile('dist/cases/ucsf-0004/explanation.json', JSON.stringify(explanation) + '\n');
