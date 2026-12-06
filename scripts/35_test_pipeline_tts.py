"""Test the complete EMOSPEAK conversation and speech pipeline."""

from pathlib import Path

from emogen.pipeline.conversation import ConversationPipeline


def main():
    audio_path = Path("data/raw/sample.wav")

    if not audio_path.exists():
        raise FileNotFoundError(
            f"Test audio file not found: {audio_path}"
        )

    pipeline = ConversationPipeline()

    try:
        print("=" * 55)
        print("EMOSPEAK PIPELINE + TTS INTEGRATION TEST")
        print("=" * 55)

        print("\nLoading input audio...")

        from emogen.audio.io import load_wav

        audio, sample_rate = load_wav(audio_path)

        print("Audio shape:", audio.shape)
        print("Sample rate:", sample_rate)

        print("\nProcessing audio and generating response...")
        print("Please wait. EMOSPEAK will speak its response.")

        result = pipeline.process_audio(
            audio,
            sample_rate=sample_rate,
        )

        print("\n========== PIPELINE RESULT ==========")
        print("Status:", result["status"])

        if result["status"] != "success":
            print("Message:", result.get("message"))
            return

        print("Recognized text:", result["text"])
        print("Detected language:", result["language"])
        print("Detected emotion:", result["emotion"])
        print("Assistant response:", result["assistant_response"])
        print("Speech status:", result["speech_status"])

        if result["speech_status"] == "failed":
            print("Speech error:", result.get("speech_error"))

        assert result["assistant_response"].strip()

        assert result["speech_status"] in {
            "played",
            "failed",
            "skipped_unsupported_language",
        }

        assert len(pipeline.session.conversation_history) == 2

        print("\nConversation history:")
        for message in pipeline.session.conversation_history:
            print(message)

        print("\nPipeline and TTS integration test completed!")

    finally:
        pipeline.close()


if __name__ == "__main__":
    main()
