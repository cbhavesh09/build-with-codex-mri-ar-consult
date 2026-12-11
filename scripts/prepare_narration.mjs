import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { explainRegion, originalExplanation, predictionExplanation } from '../src/narration-text.ts';

const source = 'public/cases/ucsf-0004';
const { names, annotatedRegions } = JSON.parse(readFileSync(`${source}/regions.json`, 'utf8'));
const clips = { annotation: originalExplanation, prediction: predictionExplanation };
for (const [id, name] of Object.entries(names)) {
  clips[`region-${id}`] = `${name}. ${explainRegion(annotatedRegions.includes(name))}`;
}

const model = process.argv[2] ?? 'case-input/speech-tools/en_US-mike-medium.onnx';
const output = process.argv[3] ?? `${source}/narration`;
const result = spawnSync(process.env.NARRATION_PYTHON ?? 'python',
  ['scripts/render_narration.py', model, output], { input: JSON.stringify(clips), stdio: ['pipe', 'inherit', 'inherit'] });
if (result.error || result.status !== 0) throw result.error ?? new Error('Narration generation failed.');
