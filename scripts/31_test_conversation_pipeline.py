"""Test the EMOGEN audio understanding pipeline."""

from emogen.audio.io import load_wav
from emogen.config import DATA_RAW
from emogen.pipeline.conversation import ConversationPipeline


def main():
    audio_path = DATA_RAW / "sample.wav"

    print("Loading sample audio...")

    audio, sample_rate = load_wav(audio_path)

    print("Audio shape:", audio.shape)
    print("Sample rate:", sample_rate)

    print("\nInitializing conversation pipeline...")

    pipeline = ConversationPipeline()

    print("Session ID:", pipeline.session.session_id)

    print("\nProcessing audio...")

    result = pipeline.process_audio(
        audio,
        sample_rate=sample_rate,
    )

    print("\n========== PIPELINE RESULT ==========")

    for key, value in result.items():
        print(f"{key}: {value}")

    if result["status"] == "success":
        assert result["text"].strip()
        assert result["language"]
        assert result["emotion"] in {
            "Angry",
            "Happy",
            "Neutral",
            "Sad",
        }

        assert len(pipeline.session.conversation_history) == 2

        assert pipeline.session.conversation_history[0]["role"] == "user"

        assert pipeline.session.conversation_history[1]["role"] == "assistant"

        assert pipeline.session.assistant_response == result["assistant_response"]

        assert result["assistant_response"].strip()

        print("\nConversation history:")
        print(pipeline.session.conversation_history)

        print("\nAll conversation pipeline tests passed!")

    elif result["status"] == "no_speech":
        print("\nNo speech detected. Pipeline handled this correctly.")

    elif result["status"] == "empty_transcription":
        print("\nSpeech was detected, but transcription was empty.")

    else:
        raise AssertionError("Unexpected pipeline status.")


if __name__ == "__main__":
    main()