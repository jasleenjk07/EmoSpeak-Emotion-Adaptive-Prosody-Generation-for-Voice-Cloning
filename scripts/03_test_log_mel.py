"""Test Log-Mel Spectrogram extraction using CREMA-D recordings."""

import csv
from pathlib import Path

import torch

from emogen.emotion.features import extract_log_mel


PROJECT_ROOT = Path(__file__).resolve().parents[1]
TRAIN_CSV = PROJECT_ROOT / "data" / "metadata" / "train.csv"

NUMBER_OF_SAMPLES = 5


def main():
    """Extract and validate features from five training recordings."""

    with TRAIN_CSV.open(
        "r",
        newline="",
        encoding="utf-8",
    ) as csv_file:

        reader = csv.DictReader(csv_file)

        records = []

        for record in reader:
            records.append(record)

            if len(records) == NUMBER_OF_SAMPLES:
                break

    if len(records) < NUMBER_OF_SAMPLES:
        raise ValueError("Not enough recordings in the training CSV.")

    print("========== LOG-MEL FEATURE EXTRACTION TEST ==========")

    for index, record in enumerate(records, start=1):

        audio_path = Path(record["file_path"])

        features = extract_log_mel(audio_path)

        print(f"\nRecording {index}")
        print("File:", audio_path.name)
        print("Actor:", record["actor_id"])
        print("Emotion:", record["emotion"])
        print("Feature shape:", tuple(features.shape))
        print("Data type:", features.dtype)
        print("Minimum:", features.min().item())
        print("Maximum:", features.max().item())
        print("All values finite:", torch.isfinite(features).all().item())

        assert features.shape == (64, 501)
        assert features.dtype == torch.float32
        assert torch.isfinite(features).all()

    print("\nAll five feature extraction tests passed!")


if __name__ == "__main__":
    main()
