"""Analyze emotion and intensity distribution in CREMA-D manifests."""

import csv
from collections import Counter, defaultdict
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]

TRAIN_CSV = (
    PROJECT_ROOT
    / "data"
    / "metadata"
    / "train_four_emotion.csv"
)

VALIDATION_CSV = (
    PROJECT_ROOT
    / "data"
    / "metadata"
    / "validation_four_emotion.csv"
)

EMOTIONS = ["Angry", "Happy", "Neutral", "Sad"]
INTENSITIES = ["HI", "LO", "MD", "XX"]


def load_records(csv_path: Path) -> list:
    """Read manifest records."""

    with csv_path.open(
        "r",
        newline="",
        encoding="utf-8",
    ) as file:
        return list(csv.DictReader(file))


def analyze_split(name: str, records: list) -> None:
    """Print emotion and intensity distributions."""

    print(f"\n========== {name} ==========")
    print(f"Total recordings: {len(records)}")

    intensity_counts = Counter()
    emotion_counts = Counter()

    emotion_intensity = defaultdict(Counter)

    for record in records:
        emotion = record["emotion"].strip()
        intensity = record["intensity"].strip()

        emotion_counts[emotion] += 1
        intensity_counts[intensity] += 1
        emotion_intensity[emotion][intensity] += 1

    print("\nEmotion distribution:")

    for emotion in EMOTIONS:
        print(f"{emotion:10s}: {emotion_counts[emotion]}")

    print("\nIntensity distribution:")

    for intensity in INTENSITIES:
        count = intensity_counts[intensity]
        percentage = count / len(records) * 100

        print(
            f"{intensity:5s}: "
            f"{count:4d} recordings "
            f"({percentage:.2f}%)"
        )

    print("\nEmotion distribution within each intensity:")

    print(
        f"{'Emotion':10s}"
        + "".join(f"{intensity:>10s}" for intensity in INTENSITIES)
    )

    for emotion in EMOTIONS:
        values = emotion_intensity[emotion]

        print(
            f"{emotion:10s}"
            + "".join(
                f"{values[intensity]:10d}"
                for intensity in INTENSITIES
            )
        )


def main() -> None:
    for path in [TRAIN_CSV, VALIDATION_CSV]:
        if not path.is_file():
            raise FileNotFoundError(
                f"Manifest not found: {path}"
            )

    train_records = load_records(TRAIN_CSV)
    validation_records = load_records(VALIDATION_CSV)

    analyze_split("TRAINING DISTRIBUTION", train_records)
    analyze_split("VALIDATION DISTRIBUTION", validation_records)

    print("\nIntensity distribution analysis completed.")


if __name__ == "__main__":
    main()
