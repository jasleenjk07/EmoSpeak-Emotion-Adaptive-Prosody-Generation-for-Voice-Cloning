
"""Train the four-emotion CNN-BiLSTM-Attention model
with increased sampling probability for low-intensity recordings.
"""

import argparse
import csv
import random
import time
from collections import Counter
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, WeightedRandomSampler

from emogen.emotion.dataset_four import FourEmotionDataset
from emogen.emotion.labels_four import EMOTION_LABELS
from emogen.emotion.model_attention import EmotionCNNAttention
from emogen.emotion.training import (
    train_one_epoch,
    evaluate_one_epoch,
)


# ============================================================
# PROJECT PATHS
# ============================================================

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

CHECKPOINT_DIR = (
    PROJECT_ROOT
    / "data"
    / "outputs"
    / "checkpoints"
)

# Separate checkpoint: the existing best model is protected.
CHECKPOINT_PATH = (
    CHECKPOINT_DIR
    / "emotion_cnn_bilstm_attention_four_emotions_low_intensity_best.pt"
)


# ============================================================
# TRAINING CONFIGURATION
# ============================================================

BATCH_SIZE = 32
MAX_EPOCHS = 50
LEARNING_RATE = 0.0005
WEIGHT_DECAY = 0.0001

EARLY_STOPPING_PATIENCE = 8
SCHEDULER_PATIENCE = 3

RANDOM_SEED = 42

# Low-intensity recordings receive twice the sampling weight.
INTENSITY_WEIGHTS = {
    "HI": 1.0,
    "LO": 2.0,
    "MD": 1.0,
    "XX": 1.0,
}


# ============================================================
# REPRODUCIBILITY AND DEVICE
# ============================================================

def set_seed(seed: int) -> None:
    """Set random seeds for repeatable experiments."""

    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)


def select_device() -> torch.device:
    """Select Apple MPS when available, otherwise CPU."""

    if torch.backends.mps.is_available():
        return torch.device("mps")

    return torch.device("cpu")


# ============================================================
# CLASS WEIGHTS
# ============================================================

def calculate_class_weights() -> torch.Tensor:
    """Calculate inverse-frequency weights using training labels only."""

    emotion_counts = Counter()

    with TRAIN_CSV.open(
        "r",
        newline="",
        encoding="utf-8",
    ) as file:

        reader = csv.DictReader(file)

        for row in reader:
            emotion = row["emotion"].strip()
            emotion_counts[emotion] += 1

    total_samples = sum(emotion_counts.values())
    weights = []

    for emotion, label in sorted(
        EMOTION_LABELS.items(),
        key=lambda item: item[1],
    ):
        count = emotion_counts.get(emotion, 0)

        if count == 0:
            raise ValueError(
                f"No training recordings found for {emotion}."
            )

        weight = total_samples / (
            len(EMOTION_LABELS) * count
        )

        weights.append(weight)

    unexpected_emotions = (
        set(emotion_counts) - set(EMOTION_LABELS)
    )

    if unexpected_emotions:
        raise ValueError(
            f"Unexpected training emotions: {unexpected_emotions}"
        )

    print("\nFour-emotion training distribution:")

    for emotion in EMOTION_LABELS:
        print(f"{emotion}: {emotion_counts[emotion]}")

    print("\nClass weights:")

    for emotion, weight in zip(
        EMOTION_LABELS,
        weights,
    ):
        print(f"{emotion}: {weight:.4f}")

    return torch.tensor(
        weights,
        dtype=torch.float32,
    )


# ============================================================
# INTENSITY-AWARE SAMPLER
# ============================================================

def create_intensity_sampler(
    csv_path: Path,
    dataset_size: int,
) -> WeightedRandomSampler:
    """Create a sampler that gives LO recordings twice the weight."""

    sample_weights = []
    intensity_counts = Counter()

    with csv_path.open(
        "r",
        newline="",
        encoding="utf-8",
    ) as file:

        reader = csv.DictReader(file)

        if not reader.fieldnames or "intensity" not in reader.fieldnames:
            raise ValueError(
                "Training manifest must contain an intensity column."
            )

        for record in reader:
            intensity = record["intensity"].strip()

            if intensity not in INTENSITY_WEIGHTS:
                raise ValueError(
                    f"Unknown intensity label: {intensity}"
                )

            sample_weights.append(
                INTENSITY_WEIGHTS[intensity]
            )

            intensity_counts[intensity] += 1

    if not sample_weights:
        raise ValueError("No training samples found.")

    # Ensure CSV order and dataset order have the same number of records.
    if len(sample_weights) != dataset_size:
        raise ValueError(
            "Sampler and dataset sizes do not match: "
            f"{len(sample_weights)} weights versus "
            f"{dataset_size} dataset records."
        )

    total_weight = sum(sample_weights)

    print("\n========== INTENSITY SAMPLING CONFIGURATION ==========")

    print(f"Training recordings: {len(sample_weights)}")

    print("\nOriginal intensity distribution:")

    for intensity in INTENSITY_WEIGHTS:
        count = intensity_counts[intensity]
        percentage = count / len(sample_weights) * 100

        print(
            f"{intensity}: {count} recordings "
            f"({percentage:.2f}%)"
        )

    print("\nSampling weights:")

    for intensity, weight in INTENSITY_WEIGHTS.items():
        count = intensity_counts[intensity]

        expected_percentage = (
            count * weight / total_weight
        ) * 100

        print(
            f"{intensity}: weight={weight:.1f}, "
            f"expected sampled share={expected_percentage:.2f}%"
        )

    sampler = WeightedRandomSampler(
        weights=torch.DoubleTensor(sample_weights),
        num_samples=len(sample_weights),
        replacement=True,
        generator=torch.Generator().manual_seed(RANDOM_SEED),
    )

    return sampler


# ============================================================
# CHECKPOINT SAVING
# ============================================================

def save_checkpoint(
    model: nn.Module,
    optimizer: torch.optim.Optimizer,
    epoch: int,
    validation_metrics: dict,
    class_weights: torch.Tensor,
) -> None:
    """Save the best model and experiment configuration."""

    CHECKPOINT_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    checkpoint = {
        "architecture": "CNN-BiLSTM-Attention",
        "experiment": "low_intensity_oversampling_2x",
        "epoch": epoch,
        "model_state_dict": model.state_dict(),
        "optimizer_state_dict": optimizer.state_dict(),
        "validation_macro_f1": validation_metrics["macro_f1"],
        "validation_accuracy": validation_metrics["accuracy"],
        "emotion_labels": EMOTION_LABELS,
        "class_weights": class_weights.cpu(),
        "config": {
            "batch_size": BATCH_SIZE,
            "learning_rate": LEARNING_RATE,
            "weight_decay": WEIGHT_DECAY,
            "max_epochs": MAX_EPOCHS,
            "early_stopping_patience": EARLY_STOPPING_PATIENCE,
            "scheduler_patience": SCHEDULER_PATIENCE,
            "random_seed": RANDOM_SEED,
            "cnn_channels": [32, 64, 128],
            "bilstm_hidden_size": 128,
            "bilstm_layers": 1,
            "bidirectional": True,
            "attention": True,
            "num_classes": len(EMOTION_LABELS),
            "augmentation": {
                "enabled": False,
                "method": "None",
            },
            "intensity_sampling": INTENSITY_WEIGHTS,
            "sampling_replacement": True,
        },
    }

    torch.save(
        checkpoint,
        CHECKPOINT_PATH,
    )


# ============================================================
# MAIN TRAINING FUNCTION
# ============================================================

def main() -> None:

    parser = argparse.ArgumentParser(
        description=(
            "Train the four-emotion CNN-BiLSTM-Attention "
            "model with low-intensity oversampling."
        )
    )

    parser.add_argument(
        "--overwrite",
        action="store_true",
        help="Allow replacing this experiment's checkpoint.",
    )

    args = parser.parse_args()

    # Protect the experiment checkpoint from accidental replacement.
    if CHECKPOINT_PATH.exists() and not args.overwrite:
        raise FileExistsError(
            f"Checkpoint already exists: {CHECKPOINT_PATH}\n"
            "Use --overwrite only if you intentionally want to replace it."
        )

    if not TRAIN_CSV.is_file():
        raise FileNotFoundError(
            f"Training manifest not found: {TRAIN_CSV}"
        )

    if not VALIDATION_CSV.is_file():
        raise FileNotFoundError(
            f"Validation manifest not found: {VALIDATION_CSV}"
        )

    set_seed(RANDOM_SEED)

    device = select_device()

    print(f"Training device: {device}")

    # Load training data without augmentation.
    train_dataset = FourEmotionDataset(
        TRAIN_CSV,
        augment=False,
    )

    # Keep validation data unchanged.
    validation_dataset = FourEmotionDataset(
        VALIDATION_CSV,
        augment=False,
    )

    # Create the intensity-aware sampler.
    train_sampler = create_intensity_sampler(
        TRAIN_CSV,
        len(train_dataset),
    )

    # The sampler replaces shuffle=True.
    train_loader = DataLoader(
        train_dataset,
        batch_size=BATCH_SIZE,
        sampler=train_sampler,
        num_workers=0,
        pin_memory=False,
    )

    # Validation retains its original distribution.
    validation_loader = DataLoader(
        validation_dataset,
        batch_size=BATCH_SIZE,
        shuffle=False,
        num_workers=0,
        pin_memory=False,
    )

    print(f"\nTraining recordings: {len(train_dataset)}")
    print(f"Validation recordings: {len(validation_dataset)}")
    print(f"Training batches per epoch: {len(train_loader)}")

    # Calculate class weights from training data only.
    class_weights = calculate_class_weights().to(device)

    # Create the four-output-class model.
    model = EmotionCNNAttention(
        num_classes=len(EMOTION_LABELS)
    ).to(device)

    # Keep the existing weighted classification loss.
    criterion = nn.CrossEntropyLoss(
        weight=class_weights,
    )

    # AdamW optimizer.
    optimizer = torch.optim.AdamW(
        model.parameters(),
        lr=LEARNING_RATE,
        weight_decay=WEIGHT_DECAY,
    )

    # Reduce learning rate when validation macro F1 stops improving.
    scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(
        optimizer,
        mode="max",
        factor=0.5,
        patience=SCHEDULER_PATIENCE,
        min_lr=0.000001,
    )

    best_macro_f1 = -1.0
    epochs_without_improvement = 0

    print("\nStarting low-intensity oversampling experiment...")
    print("Emotion classes:", list(EMOTION_LABELS))
    print("Low-intensity sampling weight: 2.0")
    print("SpecAugment: Disabled")
    print("The test dataset will not be used during training.")

    # Training loop.
    for epoch in range(1, MAX_EPOCHS + 1):

        epoch_start = time.perf_counter()

        train_metrics = train_one_epoch(
            model,
            train_loader,
            criterion,
            optimizer,
            device,
        )

        validation_metrics = evaluate_one_epoch(
            model,
            validation_loader,
            criterion,
            device,
        )

        validation_macro_f1 = validation_metrics["macro_f1"]

        scheduler.step(validation_macro_f1)

        current_lr = optimizer.param_groups[0]["lr"]
        epoch_seconds = time.perf_counter() - epoch_start

        print(f"\n========== EPOCH {epoch}/{MAX_EPOCHS} ==========")

        print(f"Training loss: {train_metrics['loss']:.4f}")
        print(f"Training accuracy: {train_metrics['accuracy']:.4f}")
        print(f"Training macro F1: {train_metrics['macro_f1']:.4f}")

        print(f"Validation loss: {validation_metrics['loss']:.4f}")
        print(
            "Validation accuracy: "
            f"{validation_metrics['accuracy']:.4f}"
        )
        print(f"Validation macro F1: {validation_macro_f1:.4f}")

        print(f"Learning rate: {current_lr:.7f}")
        print(f"Epoch duration: {epoch_seconds:.2f} seconds")

        # Save only when validation macro F1 improves.
        if validation_macro_f1 > best_macro_f1:

            best_macro_f1 = validation_macro_f1
            epochs_without_improvement = 0

            save_checkpoint(
                model,
                optimizer,
                epoch,
                validation_metrics,
                class_weights,
            )

            print("Best low-intensity experiment checkpoint saved.")

        else:

            epochs_without_improvement += 1

            print(
                "No validation macro F1 improvement: "
                f"{epochs_without_improvement}/"
                f"{EARLY_STOPPING_PATIENCE}"
            )

        if epochs_without_improvement >= EARLY_STOPPING_PATIENCE:

            print("\nEarly stopping triggered.")
            break

    print("\n========== TRAINING COMPLETE ==========")
    print(f"Best validation macro F1: {best_macro_f1:.4f}")
    print(f"Best model saved at: {CHECKPOINT_PATH}")


if __name__ == "__main__":
    main()
