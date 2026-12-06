"""Analyze speaker-level and emotion-level validation performance."""

import csv
from collections import Counter
from pathlib import Path

import numpy as np
import torch
from torch.utils.data import DataLoader

from emogen.emotion.dataset_four import FourEmotionDataset
from emogen.emotion.labels_four import EMOTION_LABELS
from emogen.emotion.model_attention import EmotionCNNAttention


# ============================================================
# PROJECT PATHS
# ============================================================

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

EMOTIONS = [
    emotion
    for emotion, label in sorted(
        EMOTION_LABELS.items(),
        key=lambda item: item[1],
    )
]

NUM_CLASSES = len(EMOTIONS)


# ============================================================
# DEVICE SELECTION
# ============================================================

def select_device() -> torch.device:
    """Select Apple MPS when available, otherwise CPU."""

    if torch.backends.mps.is_available():
        return torch.device("mps")

    return torch.device("cpu")


# ============================================================
# LOAD VALIDATION METADATA
# ============================================================

def load_validation_metadata(csv_path: Path) -> list:
    """Load speaker, emotion, sentence and intensity information."""

    records = []

    with csv_path.open(
        "r",
        newline="",
        encoding="utf-8",
    ) as file:

        reader = csv.DictReader(file)

        required_columns = {
            "actor_id",
            "emotion",
            "sentence",
            "intensity",
        }

        missing_columns = required_columns - set(
            reader.fieldnames or []
        )

        if missing_columns:
            raise ValueError(
                f"Missing validation columns: {missing_columns}"
            )

        for row in reader:

            emotion = row["emotion"].strip()
            actor_id = row["actor_id"].strip()
            sentence = row["sentence"].strip()
            intensity = row["intensity"].strip()

            if emotion not in EMOTION_LABELS:
                raise ValueError(
                    f"Unknown emotion: {emotion}"
                )

            if not actor_id:
                raise ValueError("Empty actor ID found.")

            records.append({
                "actor_id": actor_id,
                "emotion": emotion,
                "sentence": sentence,
                "intensity": intensity,
            })

    return records


# ============================================================
# LOAD MODEL
# ============================================================

def load_model(
    checkpoint_path: Path,
    device: torch.device,
):
    """Load the original four-emotion baseline model."""

    if not checkpoint_path.is_file():
        raise FileNotFoundError(
            f"Checkpoint not found: {checkpoint_path}"
        )

    checkpoint = torch.load(
        checkpoint_path,
        map_location="cpu",
        weights_only=True,
    )

    if checkpoint["emotion_labels"] != EMOTION_LABELS:
        raise ValueError(
            "Checkpoint emotion labels do not match."
        )

    model = EmotionCNNAttention(
        num_classes=NUM_CLASSES
    )

    model.load_state_dict(
        checkpoint["model_state_dict"]
    )

    model = model.to(device)
    model.eval()

    return model, checkpoint


# ============================================================
# GENERATE PREDICTIONS
# ============================================================

def generate_predictions(
    model,
    loader: DataLoader,
    device: torch.device,
) -> tuple:
    """Generate predictions without calculating gradients."""

    actual_labels = []
    predicted_labels = []

    model.eval()

    with torch.inference_mode():

        for features, labels in loader:

            features = features.to(device)

            logits = model(features)

            predictions = torch.argmax(
                logits,
                dim=1,
            )

            actual_labels.extend(
                labels.cpu().numpy().tolist()
            )

            predicted_labels.extend(
                predictions.cpu().numpy().tolist()
            )

    return (
        np.asarray(actual_labels, dtype=np.int64),
        np.asarray(predicted_labels, dtype=np.int64),
    )


# ============================================================
# CONFUSION MATRIX
# ============================================================

def calculate_confusion_matrix(
    actual: np.ndarray,
    predicted: np.ndarray,
) -> np.ndarray:
    """Calculate confusion matrix."""

    confusion = np.zeros(
        (NUM_CLASSES, NUM_CLASSES),
        dtype=np.int64,
    )

    for true_label, predicted_label in zip(
        actual,
        predicted,
    ):

        confusion[true_label, predicted_label] += 1

    return confusion


# ============================================================
# SPEAKER-LEVEL DIAGNOSTICS
# ============================================================

def analyze_speakers(
    metadata: list,
    actual: np.ndarray,
    predicted: np.ndarray,
) -> None:
    """Calculate performance separately for every validation speaker."""

    print("\n" + "=" * 70)
    print("SPEAKER-LEVEL VALIDATION PERFORMANCE")
    print("=" * 70)

    speaker_indices = {}

    for index, record in enumerate(metadata):

        actor_id = record["actor_id"]

        speaker_indices.setdefault(
            actor_id,
            [],
        ).append(index)

    print(f"\nNumber of validation speakers: {len(speaker_indices)}")

    print(
        f"\n{'Actor ID':12s}"
        f"{'Samples':>10s}"
        f"{'Correct':>10s}"
        f"{'Accuracy':>12s}"
        f"{'Macro F1':>12s}"
    )

    speaker_results = []

    for actor_id, indices in sorted(
        speaker_indices.items()
    ):

        speaker_actual = actual[indices]
        speaker_predicted = predicted[indices]

        confusion = calculate_confusion_matrix(
            speaker_actual,
            speaker_predicted,
        )

        correct = int(np.trace(confusion))
        total = len(indices)

        accuracy = correct / total

        f1_scores = []

        for class_index in range(NUM_CLASSES):

            true_positive = confusion[
                class_index,
                class_index,
            ]

            false_positive = (
                confusion[:, class_index].sum()
                - true_positive
            )

            false_negative = (
                confusion[class_index, :].sum()
                - true_positive
            )

            precision = (
                true_positive / (true_positive + false_positive)
                if true_positive + false_positive > 0
                else 0.0
            )

            recall = (
                true_positive / (true_positive + false_negative)
                if true_positive + false_negative > 0
                else 0.0
            )

            f1 = (
                2 * precision * recall / (precision + recall)
                if precision + recall > 0
                else 0.0
            )

            # Ignore classes with no actual samples for this speaker.
            if confusion[class_index, :].sum() > 0:
                f1_scores.append(f1)

        macro_f1 = float(np.mean(f1_scores))

        speaker_results.append({
            "actor_id": actor_id,
            "samples": total,
            "correct": correct,
            "accuracy": accuracy,
            "macro_f1": macro_f1,
        })

    # Display speakers from lowest to highest accuracy.
    speaker_results.sort(
        key=lambda item: (
            item["accuracy"],
            item["macro_f1"],
        )
    )

    for result in speaker_results:

        print(
            f"{result['actor_id']:12s}"
            f"{result['samples']:10d}"
            f"{result['correct']:10d}"
            f"{result['accuracy']:12.4f}"
            f"{result['macro_f1']:12.4f}"
        )

    print("\nFive lowest-performing speakers:")

    for result in speaker_results[:5]:

        print(
            f"Actor {result['actor_id']}: "
            f"accuracy={result['accuracy']:.4f}, "
            f"macro F1={result['macro_f1']:.4f}"
        )

    print("\nFive highest-performing speakers:")

    for result in speaker_results[-5:]:

        print(
            f"Actor {result['actor_id']}: "
            f"accuracy={result['accuracy']:.4f}, "
            f"macro F1={result['macro_f1']:.4f}"
        )


# ============================================================
# EMOTION CONFUSION ANALYSIS
# ============================================================

def analyze_emotion_confusion(
    actual: np.ndarray,
    predicted: np.ndarray,
) -> None:
    """Identify the most common emotion misclassifications."""

    print("\n" + "=" * 70)
    print("OVERALL EMOTION CONFUSION ANALYSIS")
    print("=" * 70)

    confusion = calculate_confusion_matrix(
        actual,
        predicted,
    )

    print("\nEmotion order:", EMOTIONS)

    print("\nConfusion matrix:")
    print(confusion)

    errors = []

    for actual_index in range(NUM_CLASSES):

        for predicted_index in range(NUM_CLASSES):

            if actual_index == predicted_index:
                continue

            count = int(
                confusion[actual_index, predicted_index]
            )

            if count > 0:

                errors.append({
                    "actual": EMOTIONS[actual_index],
                    "predicted": EMOTIONS[predicted_index],
                    "count": count,
                })

    errors.sort(
        key=lambda item: item["count"],
        reverse=True,
    )

    print("\nMost frequent emotion confusions:")

    for error in errors[:10]:

        print(
            f"{error['actual']} -> {error['predicted']}: "
            f"{error['count']} recordings"
        )


# ============================================================
# SPEAKER-LEVEL EMOTION CONFUSION
# ============================================================

def analyze_speaker_confusion(
    metadata: list,
    actual: np.ndarray,
    predicted: np.ndarray,
) -> None:
    """Identify emotion confusion patterns for each speaker."""

    print("\n" + "=" * 70)
    print("SPEAKER-LEVEL EMOTION CONFUSION")
    print("=" * 70)

    speaker_indices = {}

    for index, record in enumerate(metadata):

        actor_id = record["actor_id"]

        speaker_indices.setdefault(
            actor_id,
            [],
        ).append(index)

    for actor_id, indices in sorted(
        speaker_indices.items()
    ):

        confusion = calculate_confusion_matrix(
            actual[indices],
            predicted[indices],
        )

        errors = []

        for actual_index in range(NUM_CLASSES):

            for predicted_index in range(NUM_CLASSES):

                if actual_index == predicted_index:
                    continue

                count = int(
                    confusion[
                        actual_index,
                        predicted_index,
                    ]
                )

                if count > 0:

                    errors.append((
                        count,
                        EMOTIONS[actual_index],
                        EMOTIONS[predicted_index],
                    ))

        errors.sort(
            key=lambda item: item[0],
            reverse=True,
        )

        top_errors = errors[:2]

        if top_errors:

            description = ", ".join(
                f"{actual_emotion}->{predicted_emotion} ({count})"
                for count, actual_emotion, predicted_emotion
                in top_errors
            )

        else:
            description = "No classification errors"

        print(f"Actor {actor_id}: {description}")


# ============================================================
# SENTENCE-LEVEL DIAGNOSTICS
# ============================================================

def analyze_sentences(
    metadata: list,
    actual: np.ndarray,
    predicted: np.ndarray,
) -> None:
    """Analyze accuracy for each sentence."""

    print("\n" + "=" * 70)
    print("SENTENCE-LEVEL VALIDATION PERFORMANCE")
    print("=" * 70)

    sentence_indices = {}

    for index, record in enumerate(metadata):

        sentence = record["sentence"]

        sentence_indices.setdefault(
            sentence,
            [],
        ).append(index)

    print(
        f"\n{'Sentence':12s}"
        f"{'Samples':>10s}"
        f"{'Correct':>10s}"
        f"{'Accuracy':>12s}"
    )

    for sentence, indices in sorted(
        sentence_indices.items()
    ):

        correct = int(
            np.sum(actual[indices] == predicted[indices])
        )

        total = len(indices)

        accuracy = correct / total

        print(
            f"{sentence:12s}"
            f"{total:10d}"
            f"{correct:10d}"
            f"{accuracy:12.4f}"
        )


# ============================================================
# MAIN
# ============================================================

def main() -> None:

    for path in [
        VALIDATION_CSV,
        CHECKPOINT_PATH,
    ]:

        if not path.is_file():
            raise FileNotFoundError(
                f"Required file not found: {path}"
            )

    device = select_device()

    print(f"Diagnostic device: {device}")

    # Load validation data without augmentation.
    validation_dataset = FourEmotionDataset(
        VALIDATION_CSV,
        augment=False,
    )

    validation_loader = DataLoader(
        validation_dataset,
        batch_size=BATCH_SIZE,
        shuffle=False,
        num_workers=0,
        pin_memory=False,
    )

    # Read metadata in the same order as the dataset.
    metadata = load_validation_metadata(
        VALIDATION_CSV
    )

    if len(metadata) != len(validation_dataset):
        raise ValueError(
            "Metadata count does not match validation dataset size."
        )

    print(f"Validation recordings: {len(validation_dataset)}")

    # Load the original baseline checkpoint.
    model, checkpoint = load_model(
        CHECKPOINT_PATH,
        device,
    )

    print(f"Checkpoint epoch: {checkpoint['epoch']}")

    # Generate predictions.
    actual, predicted = generate_predictions(
        model,
        validation_loader,
        device,
    )

    if len(actual) != len(metadata):
        raise ValueError(
            "Prediction count does not match validation metadata."
        )

    print("\nOverall validation accuracy: "
          f"{np.mean(actual == predicted):.4f}")

    # Run diagnostic analyses.
    analyze_speakers(
        metadata,
        actual,
        predicted,
    )

    analyze_emotion_confusion(
        actual,
        predicted,
    )

    analyze_speaker_confusion(
        metadata,
        actual,
        predicted,
    )

    analyze_sentences(
        metadata,
        actual,
        predicted,
    )

    print("\nSpeaker-level diagnostic analysis completed.")
    print("The test dataset was not accessed.")


if __name__ == "__main__":
    main()
