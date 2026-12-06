"""Test the complete EMOSPEAK automatic conversation pipeline."""

from emogen.pipeline.conversation import ConversationPipeline


def main():
    print("=" * 60)
    print("EMOSPEAK AUTOMATIC CONVERSATION PIPELINE TEST")
    print("=" * 60)

    pipeline = ConversationPipeline()

    try:
        # Automatically record until the user finishes speaking.
        result = pipeline.process_recording()

        print("\n========== PIPELINE RESULTS ==========")

        print("Status:", result["status"])

        if result["status"] != "success":
            print("Message:", result.get("message"))
            return

        print("Recognized text:", result["text"])
        print("Detected language:", result["language"])
        print("Detected emotion:", result["emotion"])

        print("\nAssistant response:")
        print(result["assistant_response"])

        print("\nSpeech status:", result["speech_status"])

        print("\nConversation history:")
        print(pipeline.session.conversation_history)

        assert result["text"].strip()
        assert result["assistant_response"].strip()
        assert len(pipeline.session.conversation_history) == 2

        print("\nAutomatic conversation pipeline test passed!")

    finally:
        pipeline.close()


if __name__ == "__main__":
    main()
