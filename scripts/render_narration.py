"""Render the public demo narration with a local Piper voice."""

import argparse
import io
import json
from pathlib import Path
import subprocess
import sys
import wave

from piper_tts import PiperVoice, SynthesisConfig


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    clips = json.load(sys.stdin)
    voice = PiperVoice.load(args.model)
    tone = SynthesisConfig(length_scale=1.13, sentence_silence=0.32, volume=0.83)
    args.output.mkdir(parents=True, exist_ok=True)
    for name, text in clips.items():
        audio = io.BytesIO()
        with wave.open(audio, "wb") as wav:
            voice.synthesize_wav(text, wav, syn_config=tone)
        subprocess.run([
            "ffmpeg", "-v", "error", "-y", "-f", "wav", "-i", "pipe:0",
            "-codec:a", "libmp3lame", "-b:a", "48k", str(args.output / f"{name}.mp3"),
        ], input=audio.getvalue(), check=True)
    print(f"Rendered {len(clips)} consultation and region clips.")


if __name__ == "__main__":
    main()
