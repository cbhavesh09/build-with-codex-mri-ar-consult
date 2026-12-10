export function stopSpeech() {
  window.speechSynthesis?.cancel();
}

export function speakOnDevice(text: string, setStatus: (status: string) => void) {
  const speech = window.speechSynthesis;
  const voice = speech?.getVoices().find((candidate) =>
    candidate.localService && /^en\b/i.test(candidate.lang));
  if (!voice) {
    setStatus('No English device voice is available. The text is shown on screen.');
    return;
  }
  stopSpeech();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.onerror = (event) => {
    if (event.error !== 'canceled' && event.error !== 'interrupted') {
      setStatus('Read-aloud could not start on this device.');
    }
  };
  setStatus('');
  speech.speak(utterance);
}
