"""Test EMOGEN's emotion-aware conversation manager."""

from emogen.llm.conversation import EmotionAwareConversation
from emogen.pipeline.session import ConversationSession


class MockGroqClient:
    """Simulate a Groq client for testing."""

    def __init__(self):
        self.received_messages = []

    def generate_response(
        self,
        messages,
        max_tokens=500,
        temperature=0.7,
    ):
        self.received_messages = messages

        return "I'm here to listen. Would you like to tell me more?"


def main():
    # Create a conversation session.
    session = ConversationSession()

    session.add_user_message(
        text="I have been feeling sad today.",
        language="en",
        emotion="Sad",
    )

    # Inject the mock client.
    mock_client = MockGroqClient()

    conversation = EmotionAwareConversation(
        client=mock_client,
    )

    # Generate the assistant response.
    response = conversation.generate_reply(session)

    print("Assistant response:")
    print(response)

    print("\nConversation history:")
    print(session.conversation_history)

    # Verify the generated response.
    assert response == (
        "I'm here to listen. Would you like to tell me more?"
    )

    # Verify that the system prompt was included.
    assert mock_client.received_messages[0]["role"] == "system"
    assert "Sad" in mock_client.received_messages[0]["content"]

    # Verify conversation history.
    assert len(session.conversation_history) == 2
    assert session.conversation_history[-1]["role"] == "assistant"

    # Verify the response is stored.
    assert session.assistant_response == response

    print("\nAll conversation manager tests passed!")


if __name__ == "__main__":
    main()
