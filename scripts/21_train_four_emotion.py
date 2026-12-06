"""Train the four-emotion CNN-BiLSTM-Attention model for EMOGEN."""

import argparse
import csv
import random
import time
from collections import Counter
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import DataLoader

from emogen.emotion.dataset_four import FourEmotionDataset
from emogen.emotion.labels_four import EMOTION_LABELS
from emogen.emotion.model_attention import EmotionCNNAttention
from emogen.emotion.training import (
    train_one_epoch,
    evaluate_one_epoch,
)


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

CHECKPOINT_PATH = (
    CHECKPOINT_DIR
    / "emotion_cnn_bilstm_attention_four_emotions_best.pt"
)

BATCH_SIZE = 32
MAX_EPOCHS = 50
LEARNING_RATE = 0.0005
WEIGHT_DECAY = 0.0001

EARLY_STOPPING_PATIENCE = 8
SCHEDULER_PATIENCE = 3

RANDOM_SEED = 42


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


def save_checkpoint(
    model: nn.Module,
    optimizer: torch.optim.Optimizer,
    epoch: int,
    validation_metrics: dict,
    class_weights: torch.Tensor,
) -> None:
    """Save the best four-emotion model and training information."""

    CHECKPOINT_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    checkpoint = {
        "architecture": "CNN-BiLSTM-Attention",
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
        },
    }

    torch.save(
        checkpoint,
        CHECKPOINT_PATH,
    )


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Train the four-emotion CNN-BiLSTM-Attention model."
    )

    parser.add_argument(
        "--overwrite",
        action="store_true",
        help="Allow replacing an existing four-emotion checkpoint.",
    )

    args = parser.parse_args()

    # Protect an existing checkpoint from accidental replacement.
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

    train_loader = DataLoader(
        train_dataset,
        batch_size=BATCH_SIZE,
        shuffle=True,
        num_workers=0,
        pin_memory=False,
    )

    validation_loader = DataLoader(
        validation_dataset,
        batch_size=BATCH_SIZE,
        shuffle=False,
        num_workers=0,
        pin_memory=False,
    )

    print(f"Training recordings: {len(train_dataset)}")
    print(f"Validation recordings: {len(validation_dataset)}")
    print(f"Training batches per epoch: {len(train_loader)}")

    # Calculate class weights from training data only.
    class_weights = calculate_class_weights().to(device)

    # Create the model with exactly four output classes.
    model = EmotionCNNAttention(
        num_classes=len(EMOTION_LABELS)
    ).to(device)

    # Weighted classification loss.
    criterion = nn.CrossEntropyLoss(
        weight=class_weights,
    )

    # AdamW optimizer.
    optimizer = torch.optim.AdamW(
        model.parameters(),
        lr=LEARNING_RATE,
        weight_decay=WEIGHT_DECAY,
    )

    # Reduce the learning rate when validation macro F1 stops improving.
    scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(
        optimizer,
        mode="max",
        factor=0.5,
        patience=SCHEDULER_PATIENCE,
        min_lr=0.000001,
    )

    best_macro_f1 = -1.0
    epochs_without_improvement = 0

    print("\nStarting four-emotion model training...")
    print("Emotion classes:", list(EMOTION_LABELS))
    print("SpecAugment: Disabled")
    print("The test dataset will not be used during training.")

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

        # Save a checkpoint whenever validation macro F1 improves.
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

            print("Best four-emotion checkpoint saved.")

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

    print("\n========== FOUR-EMOTION TRAINING COMPLETE ==========")
    print(f"Best validation macro F1: {best_macro_f1:.4f}")
    print(f"Best model saved at: {CHECKPOINT_PATH}")


if __name__ == "__main__":
    main()
