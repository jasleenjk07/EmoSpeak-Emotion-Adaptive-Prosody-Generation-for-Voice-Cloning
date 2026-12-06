"""Diagnose four-emotion model performance on validation data."""

import csv
from collections import defaultdict
from pathlib import Path

import torch
from torch.utils.data import DataLoader

from emogen.emotion.dataset_four import FourEmotionDataset
from emogen.emotion.labels_four import (
    EMOTION_LABELS,
    INDEX_TO_EMOTION,
    NUM_CLASSES,
)
from emogen.emotion.model_attention import EmotionCNNAttention


PROJECT_ROOT = Path(__file__).resolve().parents[1]

VALIDATION_CSV = (
    PROJECT_ROOT
    / "data"
    / "metadata"
    / "validation_four_emotion.csv"
)

CHECKPOINT_PATH = (
    PROJECT_ROOT
    / "data"
    / "outputs"
    / "checkpoints"
    / "emotion_cnn_bilstm_attention_four_emotions_best.pt"
)

BATCH_SIZE = 32


def select_device() -> torch.device:
    """Select MPS when available, otherwise CPU."""

    if torch.backends.mps.is_available():
        return torch.device("mps")

    return torch.device("cpu")


def load_metadata() -> list:
    """Load sentence and intensity information in dataset order."""

    with VALIDATION_CSV.open(
        "r",
        newline="",
        encoding="utf-8",
    ) as file:
        reader = csv.DictReader(file)
        records = list(reader)

    if not records:
        raise ValueError("Validation manifest is empty.")

    return records


def calculate_class_metrics(
    confusion_matrix: torch.Tensor,
) -> None:
    """Calculate precision, recall and F1 for each emotion."""

    print("\n========== PER-EMOTION VALIDATION RESULTS ==========")

    f1_scores = []

    for index in range(NUM_CLASSES):
        true_positive = confusion_matrix[index, index].item()

        actual_count = confusion_matrix[index, :].sum().item()
        predicted_count = confusion_matrix[:, index].sum().item()

        precision = (
            true_positive / predicted_count
            if predicted_count > 0 else 0.0
        )

        recall = (
            true_positive / actual_count
            if actual_count > 0 else 0.0
        )

        f1 = (
            2 * precision * recall / (precision + recall)
            if precision + recall > 0 else 0.0
        )

        f1_scores.append(f1)

        emotion = INDEX_TO_EMOTION[index]

        print(
            f"{emotion:10s} | "
            f"Precision: {precision:.4f} | "
            f"Recall: {recall:.4f} | "
            f"F1: {f1:.4f}"
        )

    macro_f1 = sum(f1_scores) / NUM_CLASSES

    total = confusion_matrix.sum().item()
    correct = confusion_matrix.diag().sum().item()

    accuracy = correct / total

    print(f"\nValidation accuracy: {accuracy:.4f}")
    print(f"Validation macro F1: {macro_f1:.4f}")


def print_group_results(
    group_stats: dict,
    title: str,
) -> None:
    """Print accuracy grouped by sentence or intensity."""

    print(f"\n========== {title} ==========")

    for group_name in sorted(group_stats):
        stats = group_stats[group_name]

        accuracy = stats["correct"] / stats["total"]

        print(
            f"{group_name:10s} | "
            f"Recordings: {stats['total']:3d} | "
            f"Accuracy: {accuracy:.4f}"
        )


def main() -> None:
    device = select_device()

    print(f"Diagnostic device: {device}")

    if not VALIDATION_CSV.is_file():
        raise FileNotFoundError(
            f"Validation manifest not found: {VALIDATION_CSV}"
        )

    if not CHECKPOINT_PATH.is_file():
        raise FileNotFoundError(
            f"Checkpoint not found: {CHECKPOINT_PATH}"
        )

    # Load the saved best checkpoint.
    checkpoint = torch.load(
        CHECKPOINT_PATH,
        map_location=device,
        weights_only=True,
    )

    expected_labels = {
        emotion: index
        for emotion, index in EMOTION_LABELS.items()
    }

    if checkpoint["emotion_labels"] != expected_labels:
        raise ValueError(
            "Checkpoint emotion labels do not match."
        )

    # Load validation recordings without augmentation.
    dataset = FourEmotionDataset(
        VALIDATION_CSV,
        augment=False,
    )

    loader = DataLoader(
        dataset,
        batch_size=BATCH_SIZE,
        shuffle=False,
        num_workers=0,
        pin_memory=False,
    )

    metadata = load_metadata()

    if len(metadata) != len(dataset):
        raise ValueError(
            "Validation metadata and dataset sizes do not match."
        )

    # Reconstruct the trained model.
    model = EmotionCNNAttention(
        num_classes=NUM_CLASSES
    ).to(device)

    model.load_state_dict(
        checkpoint["model_state_dict"]
    )

    model.eval()

    # Confusion matrix: rows = actual, columns = predicted.
    confusion_matrix = torch.zeros(
        NUM_CLASSES,
        NUM_CLASSES,
        dtype=torch.int64,
    )

    sentence_stats = defaultdict(
        lambda: {"correct": 0, "total": 0}
    )

    intensity_stats = defaultdict(
        lambda: {"correct": 0, "total": 0}
    )

    metadata_index = 0

    print(f"Checkpoint epoch: {checkpoint['epoch']}")
    print(f"Validation recordings: {len(dataset)}")
    print("\nRunning validation diagnostics...")

    # Inference only: no gradients or model updates.
    with torch.inference_mode():

        for features, labels in loader:
            features = features.to(device)

            outputs = model(features)

            predictions = outputs.argmax(dim=1)

            actual_labels = labels.cpu().tolist()
            predicted_labels = predictions.cpu().tolist()

            for actual, predicted in zip(
                actual_labels,
                predicted_labels,
            ):
                record = metadata[metadata_index]
                metadata_index += 1

                # Verify metadata and dataset label ordering.
                expected_actual = EMOTION_LABELS[
                    record["emotion"].strip()
                ]

                if actual != expected_actual:
                    raise ValueError(
                        "Dataset and manifest ordering do not match."
                    )

                confusion_matrix[actual, predicted] += 1

                is_correct = actual == predicted

                sentence = record["sentence"].strip()
                intensity = record["intensity"].strip()

                sentence_stats[sentence]["total"] += 1
                intensity_stats[intensity]["total"] += 1

                if is_correct:
                    sentence_stats[sentence]["correct"] += 1
                    intensity_stats[intensity]["correct"] += 1

    if metadata_index != len(metadata):
        raise ValueError(
            "Not all validation recordings were evaluated."
        )

    print("\n========== OVERALL VALIDATION DIAGNOSTICS ==========")

    print(
        "Emotion order:",
        [INDEX_TO_EMOTION[i] for i in range(NUM_CLASSES)],
    )

    print("Confusion matrix:")

    for row in confusion_matrix.tolist():
        print(row)

    calculate_class_metrics(confusion_matrix)

    print_group_results(
        sentence_stats,
        "ACCURACY BY SENTENCE",
    )

    print_group_results(
        intensity_stats,
        "ACCURACY BY RECORDING INTENSITY",
    )

    print("\nValidation diagnostics completed.")


if __name__ == "__main__":
    main()
