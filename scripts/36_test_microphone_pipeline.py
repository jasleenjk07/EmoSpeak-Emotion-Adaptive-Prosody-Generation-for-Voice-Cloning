"""Test EMOSPEAK using the live MacBook microphone."""

from emogen.pipeline.conversation import ConversationPipeline


def main():
    pipeline = ConversationPipeline()

    try:
        print("=" * 55)
        print("EMOSPEAK LIVE MICROPHONE TEST")
        print("=" * 55)

        print("\nMicrophone recording duration: 7 seconds")
        print("Get ready to speak.")
        input("\nPress ENTER when you are ready to start recording...")

        print("\nRecording started. Speak now!")

        result = pipeline.process_recording(
            duration_sec=7,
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

        print("\n========== CONVERSATION HISTORY ==========")

        for message in pipeline.session.conversation_history:
            print(message)

        print("\nLive microphone test completed!")

    finally:
        pipeline.close()


if __name__ == "__main__":
    main()
