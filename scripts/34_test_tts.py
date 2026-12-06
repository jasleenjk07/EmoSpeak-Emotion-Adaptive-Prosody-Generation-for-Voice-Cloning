"""Test EMOGEN text-to-speech generation."""

from emogen.tts.synthesizer import SpeechSynthesizer


def main():
    print("Initializing Kokoro TTS...")

    synthesizer = SpeechSynthesizer()

    print("Voice:", synthesizer.voice)
    print("Sample rate:", synthesizer.sample_rate)
    print("Speed:", synthesizer.speed)

    text = (
        "Hello! I am EMOSPEAK, your conversational assistant. "
        "I am here to listen and help you."
    )

    output_path = "data/outputs/tts_test.wav"

    try:
        print("\nGenerating speech...")

        result = synthesizer.synthesize(
            text=text,
            output_path=output_path,
        )

        print("\n========== TTS RESULT ==========")
        print("Output file:", output_path)
        print("Duration:", result.duration, "seconds")
        print("Sample rate:", result.sample_rate)
        print("Voice:", result.voice)

        from pathlib import Path

        assert Path(output_path).exists()
        assert Path(output_path).stat().st_size > 0
        assert result.duration > 0
        assert result.sample_rate == 24000
        assert result.voice == "af_heart"

        print("\nAll TTS tests passed!")

    finally:
        synthesizer.close()


if __name__ == "__main__":
    main()
