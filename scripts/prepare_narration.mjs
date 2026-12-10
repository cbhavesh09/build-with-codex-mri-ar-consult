import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { explainRegion, originalExplanation, predictionExplanation } from '../src/narration-text.ts';

const requireGenerator = createRequire(resolve('case-input/speech-tools/package.json'));
const { createEspeak, encodeWav } = await import(
  pathToFileURL(requireGenerator.resolve('@spelling-creator/spellophone/node')).href
);
const synthesizer = await createEspeak({ languages: ['en'] });
const source = 'public/cases/ucsf-0004';
const { names, annotatedRegions } = JSON.parse(readFileSync(`${source}/regions.json`, 'utf8'));
const output = `${source}/narration`;
mkdirSync(output, { recursive: true });

function generate(id, text) {
  const { samples, sampleRate } = synthesizer.synthesize(text, { voice: 'en-gb' });
  const result = spawnSync('ffmpeg', [
    '-v', 'error', '-y', '-f', 'wav', '-i', 'pipe:0', '-codec:a', 'libmp3lame',
    '-b:a', '32k', `${output}/${id}.mp3`,
  ], { input: Buffer.from(encodeWav(samples, sampleRate)) });
  if (result.error || result.status !== 0) throw new Error(String(result.error ?? result.stderr));
}

for (const [id, name] of Object.entries(names)) {
  generate(`region-${id}`, `${name}. ${explainRegion(annotatedRegions.includes(name))}`);
}
generate('annotation', originalExplanation);
generate('prediction', predictionExplanation);
