"""Test the EMOGEN four-emotion inference module."""

import argparse
from pathlib import Path

from emogen.emotion.inference import EmotionPredictor


# Find the root folder of the project.
PROJECT_ROOT = Path(__file__).resolve().parents[1]

# Use the existing sample recording by default.
DEFAULT_AUDIO = PROJECT_ROOT / "data" / "raw" / "sample.wav"


def main() -> None:
    """Run one emotion prediction and validate its output."""

    parser = argparse.ArgumentParser(
        description="Test the EMOGEN emotion inference module."
    )

    parser.add_argument(
        "audio_path",
        nargs="?",
        default=str(DEFAULT_AUDIO),
        help="Path to the WAV file to analyse.",
    )

    args = parser.parse_args()

    audio_path = Path(args.audio_path).expanduser()

    if not audio_path.is_file():
        raise FileNotFoundError(
            f"Test audio file not found: {audio_path}"
        )

    print("Loading the four-emotion model...")

    predictor = EmotionPredictor()

    print(f"Model device: {predictor.device}")
    print(f"Checkpoint epoch: {predictor.checkpoint_epoch}")

    print("\nAnalysing audio...")
    result = predictor.predict(audio_path)

    print("\n========== EMOTION PREDICTION ==========")
    print(f"Audio file: {audio_path}")
    print(f"Predicted emotion: {result['emotion']}")
    print(f"Device: {result['device']}")

    print("\nEmotion scores:")

    for emotion, score in result["scores"].items():
        print(f"{emotion:10s}: {score * 100:.2f}%")

    # Verify that all four scores are present.
    assert set(result["scores"]) == {
        "Angry",
        "Happy",
        "Neutral",
        "Sad",
    }

    # Verify that the scores add up to approximately 1.
    total_score = sum(result["scores"].values())

    assert abs(total_score - 1.0) < 0.0001

    # Verify that the predicted emotion is one of the four classes.
    assert result["emotion"] in result["scores"]

    print("\nAll inference tests passed!")


if __name__ == "__main__":
    main()
