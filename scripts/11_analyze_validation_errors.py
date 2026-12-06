"""Analyze validation errors by sentence and recording intensity."""

import csv
from collections import Counter, defaultdict
from pathlib import Path

import torch
from torch.utils.data import DataLoader

from emogen.emotion.dataset import EmotionDataset
from emogen.emotion.labels import (
    EMOTION_LABELS,
    INDEX_TO_EMOTION,
    NUM_CLASSES,
)
from emogen.emotion.model import EmotionCNN


# --------------------------------------------------
# 1. Project paths and configuration
# --------------------------------------------------

PROJECT_ROOT = Path(__file__).resolve().parents[1]

VALIDATION_CSV = (
    PROJECT_ROOT / "data" / "metadata" / "validation.csv"
)

CHECKPOINT_PATH = (
    PROJECT_ROOT
    / "data"
    / "outputs"
    / "checkpoints"
    / "emotion_cnn_best.pt"
)

BATCH_SIZE = 32


# --------------------------------------------------
# 2. Select computing device
# --------------------------------------------------

def select_device() -> torch.device:
    """Use Apple MPS when available, otherwise CPU."""

    if torch.backends.mps.is_available():
        return torch.device("mps")

    return torch.device("cpu")


# --------------------------------------------------
# 3. Calculate metrics for a group of recordings
# --------------------------------------------------

def calculate_group_metrics(records):
    """Calculate accuracy, macro F1 and common errors."""

    confusion = [
        [0 for _ in range(NUM_CLASSES)]
        for _ in range(NUM_CLASSES)
    ]

    for record in records:
        actual = record["actual"]
        predicted = record["predicted"]

        confusion[actual][predicted] += 1

    total = len(records)

    correct = sum(
        confusion[index][index]
        for index in range(NUM_CLASSES)
    )

    accuracy = correct / total if total else 0.0

    class_f1_scores = []

    for index in range(NUM_CLASSES):

        true_positive = confusion[index][index]

        actual_count = sum(confusion[index])

        predicted_count = sum(
            confusion[row][index]
            for row in range(NUM_CLASSES)
        )

        # Ignore classes that do not occur in this group.
        if actual_count == 0:
            continue

        precision = (
            true_positive / predicted_count
            if predicted_count > 0
            else 0.0
        )

        recall = true_positive / actual_count

        denominator = precision + recall

        f1 = (
            2 * precision * recall / denominator
            if denominator > 0
            else 0.0
        )

        class_f1_scores.append(f1)

    macro_f1 = (
        sum(class_f1_scores) / len(class_f1_scores)
        if class_f1_scores
        else 0.0
    )

    # Find the most frequent incorrect predictions.
    errors = []

    for actual in range(NUM_CLASSES):
        for predicted in range(NUM_CLASSES):

            if actual == predicted:
                continue

            count = confusion[actual][predicted]

            if count > 0:
                errors.append(
                    (
                        count,
                        INDEX_TO_EMOTION[actual],
                        INDEX_TO_EMOTION[predicted],
                    )
                )

    errors.sort(reverse=True)

    return {
        "total": total,
        "accuracy": accuracy,
        "macro_f1": macro_f1,
        "errors": errors,
    }


# --------------------------------------------------
# 4. Main analysis
# --------------------------------------------------

def main():

    device = select_device()

    print(f"Analysis device: {device}")

    # Check required files.
    if not VALIDATION_CSV.exists():
        raise FileNotFoundError(
            f"Validation CSV not found: {VALIDATION_CSV}"
        )

    if not CHECKPOINT_PATH.exists():
        raise FileNotFoundError(
            f"Checkpoint not found: {CHECKPOINT_PATH}"
        )

    # Read validation metadata in its original CSV order.
    with VALIDATION_CSV.open(
        "r",
        newline="",
        encoding="utf-8",
    ) as file:

        metadata = list(csv.DictReader(file))

    # Load the validation dataset.
    dataset = EmotionDataset(
        str(VALIDATION_CSV)
    )

    if len(metadata) != len(dataset):
        raise ValueError(
            "Validation metadata and dataset sizes do not match."
        )

    # Create batches without shuffling.
    loader = DataLoader(
        dataset,
        batch_size=BATCH_SIZE,
        shuffle=False,
        num_workers=0,
        pin_memory=False,
    )

    # Load the saved best checkpoint.
    checkpoint = torch.load(
        CHECKPOINT_PATH,
        map_location=device,
        weights_only=True,
    )

    expected_labels = {
        emotion: index
        for index, emotion in INDEX_TO_EMOTION.items()
    }

    if checkpoint["emotion_labels"] != expected_labels:
        raise ValueError(
            "Checkpoint emotion labels do not match."
        )

    # Reconstruct the trained CNN.
    model = EmotionCNN(
        num_classes=NUM_CLASSES
    ).to(device)

    model.load_state_dict(
        checkpoint["model_state_dict"]
    )

    model.eval()

    # --------------------------------------------------
    # 5. Generate predictions
    # --------------------------------------------------

    predictions = []
    actual_labels = []

    print(f"Validation recordings: {len(dataset)}")
    print("\nGenerating predictions...")

    with torch.inference_mode():

        for features, labels in loader:

            features = features.to(device)

            outputs = model(features)

            predicted_labels = torch.argmax(
                outputs,
                dim=1,
            )

            predictions.extend(
                predicted_labels.cpu().tolist()
            )

            actual_labels.extend(
                labels.cpu().tolist()
            )

    if len(predictions) != len(metadata):
        raise ValueError(
            "Prediction count does not match validation metadata."
        )

    # --------------------------------------------------
    # 6. Attach predictions to recording metadata
    # --------------------------------------------------

    analyzed_records = []

    for row, actual, predicted in zip(
        metadata,
        actual_labels,
        predictions,
    ):

        # Verify that metadata and dataset ordering match.
        expected_actual = EMOTION_LABELS[row["emotion"]]

        if actual != expected_actual:
            raise ValueError(
                f"Label mismatch for {row['file_path']}"
            )

        analyzed_records.append(
            {
                "sentence": row["sentence"],
                "intensity": row["intensity"],
                "actual": actual,
                "predicted": predicted,
            }
        )

    print("Predictions generated successfully.")

    # --------------------------------------------------
    # 7. Analyze results by sentence
    # --------------------------------------------------

    sentence_groups = defaultdict(list)

    for record in analyzed_records:
        sentence_groups[record["sentence"]].append(record)

    print("\n========== ANALYSIS BY SENTENCE ==========")

    for sentence in sorted(sentence_groups):

        records = sentence_groups[sentence]

        metrics = calculate_group_metrics(records)

        print(
            f"\nSentence: {sentence} | "
            f"Recordings: {metrics['total']} | "
            f"Accuracy: {metrics['accuracy']:.4f} | "
            f"Macro F1: {metrics['macro_f1']:.4f}"
        )

        if metrics["errors"]:

            print("  Most common errors:")

            for count, actual, predicted in metrics["errors"][:3]:

                print(
                    f"    {actual} predicted as "
                    f"{predicted}: {count}"
                )

    # --------------------------------------------------
    # 8. Analyze results by recording intensity
    # --------------------------------------------------

    intensity_groups = defaultdict(list)

    for record in analyzed_records:
        intensity_groups[record["intensity"]].append(record)

    print("\n========== ANALYSIS BY INTENSITY ==========")

    for intensity in sorted(intensity_groups):

        records = intensity_groups[intensity]

        metrics = calculate_group_metrics(records)

        print(
            f"\nIntensity: {intensity} | "
            f"Recordings: {metrics['total']} | "
            f"Accuracy: {metrics['accuracy']:.4f} | "
            f"Macro F1: {metrics['macro_f1']:.4f}"
        )

        if metrics["errors"]:

            print("  Most common errors:")

            for count, actual, predicted in metrics["errors"][:3]:

                print(
                    f"    {actual} predicted as "
                    f"{predicted}: {count}"
                )

    # --------------------------------------------------
    # 9. Final summary
    # --------------------------------------------------

    overall = calculate_group_metrics(analyzed_records)

    print("\n========== OVERALL VALIDATION SUMMARY ==========")

    print(f"Checkpoint epoch: {checkpoint['epoch']}")
    print(f"Total recordings: {overall['total']}")
    print(f"Accuracy: {overall['accuracy']:.4f}")
    print(f"Macro F1: {overall['macro_f1']:.4f}")

    print("\nValidation error analysis completed.")


if __name__ == "__main__":
    main()
