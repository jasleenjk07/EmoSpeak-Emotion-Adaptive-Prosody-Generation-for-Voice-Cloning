"""Test the EMOGEN PyTorch emotion dataset."""

import torch
from torch.utils.data import DataLoader

from emogen.emotion.dataset import EmotionDataset
from emogen.emotion.labels import (
    EMOTION_LABELS,
    INDEX_TO_EMOTION,
    NUM_CLASSES,
)


# Location of the training manifest.
TRAIN_CSV = "data/metadata/train.csv"

# Small batch for initial testing.
BATCH_SIZE = 4


def main():
    """Load a batch and validate its features and labels."""

    print("========== EMOGEN DATASET TEST ==========")

    # Create the PyTorch dataset.
    dataset = EmotionDataset(TRAIN_CSV)

    print("Dataset size:", len(dataset))

    # Create a DataLoader to combine individual samples into a batch.
    data_loader = DataLoader(
        dataset,
        batch_size=BATCH_SIZE,
        shuffle=False,
        num_workers=0,
    )

    # Load the first batch.
    features, labels = next(iter(data_loader))

    print("\n========== BATCH INFORMATION ==========")
    print("Feature shape:", tuple(features.shape))
    print("Label shape:", tuple(labels.shape))
    print("Feature data type:", features.dtype)
    print("Label data type:", labels.dtype)

    print("\n========== LABEL INFORMATION ==========")

    for emotion, index in EMOTION_LABELS.items():
        print(f"{emotion}: {index}")

    print("\nBatch emotion labels:")

    for index, label in enumerate(labels):
        emotion = INDEX_TO_EMOTION[label.item()]
        print(f"Sample {index + 1}: {emotion}")

    # Validate the batch.
    assert features.shape == (BATCH_SIZE, 1, 64, 501)
    assert labels.shape == (BATCH_SIZE,)
    assert features.dtype == torch.float32
    assert labels.dtype == torch.long

    assert torch.isfinite(features).all()
    assert torch.all(labels >= 0)
    assert torch.all(labels < NUM_CLASSES)

    print("\nAll dataset tests passed!")


if __name__ == "__main__":
    main()
