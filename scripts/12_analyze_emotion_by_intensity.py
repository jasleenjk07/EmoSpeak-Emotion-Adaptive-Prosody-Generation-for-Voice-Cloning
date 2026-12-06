"""Analyze emotion recognition performance at each CREMA-D intensity."""

import csv
from collections import defaultdict
from pathlib import Path

import torch
from torch.utils.data import DataLoader

from emogen.emotion.dataset import EmotionDataset
from emogen.emotion.labels import INDEX_TO_EMOTION, NUM_CLASSES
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
# 3. Calculate metrics for one emotion
# --------------------------------------------------

def calculate_emotion_metrics(records, emotion_index):
    """Calculate precision, recall and F1 for one emotion."""

    true_positive = 0
    actual_count = 0
    predicted_count = 0

    incorrect_predictions = defaultdict(int)

    for record in records:

        actual = record["actual"]
        predicted = record["predicted"]

        if actual == emotion_index:
            actual_count += 1

            if predicted == emotion_index:
                true_positive += 1
            else:
                incorrect_predictions[
                    INDEX_TO_EMOTION[predicted]
                ] += 1

        if predicted == emotion_index:
            predicted_count += 1

    precision = (
        true_positive / predicted_count
        if predicted_count > 0
        else 0.0
    )

    recall = (
        true_positive / actual_count
        if actual_count > 0
        else 0.0
    )

    denominator = precision + recall

    f1 = (
        2 * precision * recall / denominator
        if denominator > 0
        else 0.0
    )

    return {
        "support": actual_count,
        "true_positive": true_positive,
        "precision": precision,
        "recall": recall,
        "f1": f1,
        "errors": incorrect_predictions,
    }


# --------------------------------------------------
# 4. Generate model predictions
# --------------------------------------------------

def main():

    device = select_device()

    print(f"Analysis device: {device}")

    if not VALIDATION_CSV.exists():
        raise FileNotFoundError(
            f"Validation CSV not found: {VALIDATION_CSV}"
        )

    if not CHECKPOINT_PATH.exists():
        raise FileNotFoundError(
            f"Checkpoint not found: {CHECKPOINT_PATH}"
        )

    # Read the validation metadata.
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
            "Metadata and validation dataset sizes do not match."
        )

    loader = DataLoader(
        dataset,
        batch_size=BATCH_SIZE,
        shuffle=False,
        num_workers=0,
        pin_memory=False,
    )

    # Load the best saved checkpoint.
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
            "Prediction count does not match metadata."
        )

    # Attach predictions to their corresponding metadata.
    analyzed_records = []

    for row, actual, predicted in zip(
        metadata,
        actual_labels,
        predictions,
    ):

        if INDEX_TO_EMOTION[actual] != row["emotion"]:
            raise ValueError(
                f"Emotion mismatch for {row['file_path']}"
            )

        analyzed_records.append(
            {
                "intensity": row["intensity"],
                "actual": actual,
                "predicted": predicted,
            }
        )

    print("Predictions generated successfully.")

    # --------------------------------------------------
    # 5. Group recordings by intensity
    # --------------------------------------------------

    intensity_groups = defaultdict(list)

    for record in analyzed_records:
        intensity_groups[record["intensity"]].append(record)

    # --------------------------------------------------
    # 6. Analyze every emotion within each intensity
    # --------------------------------------------------

    print("\n========== EMOTION PERFORMANCE BY INTENSITY ==========")

    for intensity in sorted(intensity_groups):

        records = intensity_groups[intensity]

        correct = sum(
            record["actual"] == record["predicted"]
            for record in records
        )

        accuracy = correct / len(records)

        print("\n" + "=" * 65)
        print(f"INTENSITY: {intensity}")
        print(f"Total recordings: {len(records)}")
        print(f"Overall accuracy: {accuracy:.4f}")
        print("=" * 65)

        for emotion_index in range(NUM_CLASSES):

            emotion = INDEX_TO_EMOTION[emotion_index]

            metrics = calculate_emotion_metrics(
                records,
                emotion_index,
            )

            print(
                f"\n{emotion:10s} | "
                f"Samples: {metrics['support']:3d} | "
                f"Precision: {metrics['precision']:.4f} | "
                f"Recall: {metrics['recall']:.4f} | "
                f"F1: {metrics['f1']:.4f}"
            )

            # Show the most frequent incorrect predictions.
            if metrics["errors"]:

                common_errors = sorted(
                    metrics["errors"].items(),
                    key=lambda item: item[1],
                    reverse=True,
                )

                print("  Common incorrect predictions:")

                for predicted_emotion, count in common_errors[:3]:

                    print(
                        f"    Predicted as "
                        f"{predicted_emotion}: {count}"
                    )

    # --------------------------------------------------
    # 7. Final summary
    # --------------------------------------------------

    print("\n========== FINAL SUMMARY ==========")

    print(f"Checkpoint epoch: {checkpoint['epoch']}")
    print(f"Total recordings: {len(analyzed_records)}")

    print("\nEmotion order:", [
        INDEX_TO_EMOTION[index]
        for index in range(NUM_CLASSES)
    ])

    print("\nEmotion-by-intensity analysis completed.")


if __name__ == "__main__":
    main()
