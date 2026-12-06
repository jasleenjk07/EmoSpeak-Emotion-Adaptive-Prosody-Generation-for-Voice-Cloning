"""Test EMOGEN system prompt generation."""

from emogen.llm.prompts import build_system_prompt


def main():
    prompt = build_system_prompt(
        language="en",
        emotion="Sad",
    )

    print("Generated system prompt:")
    print(prompt)

    assert "Sad" in prompt
    assert "en" in prompt
    assert "EMOGEN" in prompt

    # Test unsupported emotion.
    try:
        build_system_prompt(
            language="en",
            emotion="Fear",
        )
    except ValueError:
        print("\nUnsupported emotion validation: PASSED")
    else:
        raise AssertionError("Unsupported emotion was accepted.")

    print("\nAll prompt tests passed!")


if __name__ == "__main__":
    main()
