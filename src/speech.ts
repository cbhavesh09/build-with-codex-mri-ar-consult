import { caseBase } from './mri-case';

let current: HTMLAudioElement | undefined;

export function stopSpeech() {
  current?.pause();
  current = undefined;
}

export function playNarration(clip: string, setStatus: (status: string) => void) {
  stopSpeech();
  setStatus('');
  const audio = new Audio(`${caseBase}narration/${clip}.mp3?v=consultation-2`);
  current = audio;
  void audio.play().catch((error) => {
    if (current !== audio) return;
    current = undefined;
    setStatus(error?.name === 'NotAllowedError'
      ? 'The browser blocked automatic playback. Tap the read button.'
      : 'Audio could not play. The explanation is shown on screen.');
  });
}
