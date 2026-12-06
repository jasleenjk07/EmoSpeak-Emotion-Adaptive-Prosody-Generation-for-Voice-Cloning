"""Smoke test for EMOGEN training and evaluation utilities."""

import torch
import torch.nn as nn

from torch.utils.data import DataLoader, Subset

from emogen.emotion.dataset import EmotionDataset
from emogen.emotion.labels import NUM_CLASSES, INDEX_TO_EMOTION
from emogen.emotion.model import EmotionCNN
from emogen.emotion.training import (
    train_one_epoch,
    evaluate_one_epoch,
)


def main() -> None:
    # Select MPS when available, otherwise use CPU.
    if torch.backends.mps.is_available():
        device = torch.device("mps")
    else:
        device = torch.device("cpu")

    print(f"Using device: {device}")

    # Load the existing training and validation datasets.
    train_dataset = EmotionDataset("data/metadata/train.csv")
    validation_dataset = EmotionDataset(
        "data/metadata/validation.csv"
    )

    # Use only 64 samples for this test.
    train_subset = Subset(train_dataset, range(64))
    validation_subset = Subset(validation_dataset, range(64))

    train_loader = DataLoader(
        train_subset,
        batch_size=32,
        shuffle=False,
        num_workers=0,
    )

    validation_loader = DataLoader(
        validation_subset,
        batch_size=32,
        shuffle=False,
        num_workers=0,
    )

    # Create model, loss function, and optimizer.
    model = EmotionCNN().to(device)
    criterion = nn.CrossEntropyLoss()
    optimizer = torch.optim.AdamW(
        model.parameters(),
        lr=0.001,
        weight_decay=0.0001,
    )

    # Run one small training epoch.
    print("\nRunning training test...")
    train_metrics = train_one_epoch(
        model,
        train_loader,
        criterion,
        optimizer,
        device,
    )

    # Run one small validation epoch.
    print("\nRunning validation test...")
    validation_metrics = evaluate_one_epoch(
        model,
        validation_loader,
        criterion,
        device,
    )

    # Display results.
    print("\n========== TRAINING TEST ==========")
    print(f"Training loss: {train_metrics['loss']:.4f}")
    print(f"Training accuracy: {train_metrics['accuracy']:.4f}")
    print(f"Training macro F1: {train_metrics['macro_f1']:.4f}")

    print("\n========== VALIDATION TEST ==========")
    print(f"Validation loss: {validation_metrics['loss']:.4f}")
    print(f"Validation accuracy: {validation_metrics['accuracy']:.4f}")
    print(f"Validation macro F1: {validation_metrics['macro_f1']:.4f}")

    print("\nPer-emotion validation F1:")
    for index, score in enumerate(validation_metrics["f1"]):
        print(f"{INDEX_TO_EMOTION[index]}: {score:.4f}")

    print("\nValidation confusion matrix:")
    for row in validation_metrics["confusion_matrix"]:
        print(row)

    # Basic correctness checks.
    assert train_metrics["loss"] >= 0
    assert validation_metrics["loss"] >= 0
    assert 0 <= train_metrics["accuracy"] <= 1
    assert 0 <= validation_metrics["accuracy"] <= 1
    assert len(validation_metrics["f1"]) == NUM_CLASSES
    assert len(validation_metrics["confusion_matrix"]) == NUM_CLASSES

    print("\nAll training-engine tests passed!")


if __name__ == "__main__":
    main()
