"""Test EMOSPEAK's continuous multi-turn conversation."""

from emogen.pipeline.conversation import ConversationPipeline


def main():
    print("=" * 60)
    print("EMOSPEAK CONTINUOUS CONVERSATION TEST")
    print("=" * 60)

    pipeline = ConversationPipeline()

    try:
        result = pipeline.run_conversation()

        print("\n========== FINAL SESSION SUMMARY ==========")
        print("Status:", result["status"])
        print("End reason:", result["reason"])
        print("Session ID:", result["session_id"])

        history = result["conversation_history"]

        print("\nTotal conversation messages:", len(history))
        print("\nComplete conversation:")

        for message in history:
            role = message["role"].upper()
            print(f"\n{role}: {message['content']}")

        print("\nContinuous conversation test completed!")

    finally:
        pipeline.close()


if __name__ == "__main__":
    main()
