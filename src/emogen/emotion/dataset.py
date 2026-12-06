"""PyTorch dataset loader for EMOGEN emotion recognition."""

import csv
from pathlib import Path

import torch
from torch.utils.data import Dataset

from emogen.emotion.features import extract_log_mel
from emogen.emotion.augmentation import apply_spec_augment
from emogen.emotion.labels import EMOTION_LABELS


# Find the root folder of the EMOSPEAK project.
PROJECT_ROOT = Path(__file__).resolve().parents[3]

# Required columns in the dataset manifest.
REQUIRED_COLUMNS = {
    "file_path",
    "actor_id",
    "sentence",
    "emotion",
    "intensity",
    "split",
}


class EmotionDataset(Dataset):
    """Load audio features and emotion labels from a CSV manifest."""

    def __init__(
        self,
        csv_path: str | Path,
        verify_files: bool = True,
        augment=False,
    ):
        """Initialise the dataset using a CSV manifest."""

        self.csv_path = Path(csv_path).expanduser()
        self.augment = augment

        if not self.csv_path.is_absolute():
            self.csv_path = PROJECT_ROOT / self.csv_path

        if not self.csv_path.is_file():
            raise FileNotFoundError(
                f"Dataset CSV not found: {self.csv_path}"
            )

        # Read all recording metadata from the CSV.
        with self.csv_path.open(
            "r",
            newline="",
            encoding="utf-8",
        ) as csv_file:

            reader = csv.DictReader(csv_file)

            if reader.fieldnames is None:
                raise ValueError("Dataset CSV is empty.")

            missing_columns = REQUIRED_COLUMNS - set(reader.fieldnames)

            if missing_columns:
                raise ValueError(
                    f"Missing CSV columns: {sorted(missing_columns)}"
                )

            self.records = list(reader)

        if not self.records:
            raise ValueError("Dataset contains no recordings.")

        # Validate every record's metadata.
        for index, record in enumerate(self.records):

            emotion = record["emotion"].strip()
            audio_path = Path(record["file_path"]).expanduser()

            if emotion not in EMOTION_LABELS:
                raise ValueError(
                    f"Unknown emotion '{emotion}' in CSV row {index + 2}."
                )

            if not audio_path.is_absolute():
                audio_path = PROJECT_ROOT / audio_path

            record["file_path"] = str(audio_path)

            if verify_files and not audio_path.is_file():
                raise FileNotFoundError(
                    f"Audio file not found in CSV row {index + 2}: "
                    f"{audio_path}"
                )

    def __len__(self) -> int:
        """Return the number of recordings in the dataset."""

        return len(self.records)

    def __getitem__(self, index: int) -> tuple[torch.Tensor, torch.Tensor]:
        """Load one recording and return its features and emotion label."""

        record = self.records[index]

        audio_path = record["file_path"]
        emotion = record["emotion"].strip()

        # Extract the Log-Mel Spectrogram from the audio file.
        features = extract_log_mel(audio_path)

        # Apply SpecAugment only when enabled.
        if self.augment:
            features = apply_spec_augment(features)

        # Add channel dimension.
        features = features.unsqueeze(0)

        # Convert the emotion name into its numerical class ID.
        label = torch.tensor(
            EMOTION_LABELS[emotion],
            dtype=torch.long,
        )

        return features, label
