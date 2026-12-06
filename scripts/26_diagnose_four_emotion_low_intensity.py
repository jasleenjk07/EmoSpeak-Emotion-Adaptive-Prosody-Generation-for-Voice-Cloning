"""Compare the original and low-intensity oversampling models.

Both models are evaluated on the same four-emotion validation dataset.
The test dataset is never accessed.
"""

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

BASELINE_CHECKPOINT = (
    PROJECT_ROOT
    / "data"
    / "outputs"
    / "checkpoints"
    / "emotion_cnn_bilstm_attention_four_emotions_best.pt"
)

OVERSAMPLING_CHECKPOINT = (
    PROJECT_ROOT
    / "data"
    / "outputs"
    / "checkpoints"
    / "emotion_cnn_bilstm_attention_four_emotions_low_intensity_best.pt"
)

BATCH_SIZE = 32

EMOTIONS = [
    emotion
    for emotion, label in sorted(
        EMOTION_LABELS.items(),
        key=lambda item: item[1],
    )
]

INTENSITIES = ["HI", "LO", "MD", "XX"]


# ============================================================
# DEVICE SELECTION
# ============================================================

def select_device() -> torch.device:
    """Select Apple MPS when available, otherwise CPU."""

    if torch.backends.mps.is_available():
        return torch.device("mps")

    return torch.device("cpu")


# ============================================================
# LOAD VALIDATION INTENSITY LABELS
# ============================================================

def load_intensities(csv_path: Path) -> list:
    """Read intensity labels in the same order as the dataset."""

    intensities = []

    with csv_path.open(
        "r",
        newline="",
        encoding="utf-8",
    ) as file:

        reader = csv.DictReader(file)

        if not reader.fieldnames or "intensity" not in reader.fieldnames:
            raise ValueError(
                "Validation manifest must contain an intensity column."
            )

        for record in reader:
            intensity = record["intensity"].strip()

            if intensity not in INTENSITIES:
                raise ValueError(
                    f"Unknown intensity label: {intensity}"
                )

            intensities.append(intensity)

    return intensities


# ============================================================
# LOAD MODEL CHECKPOINT
# ============================================================

def load_model(
    checkpoint_path: Path,
    device: torch.device,
):
    """Load a four-emotion model from its checkpoint."""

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
            f"Emotion labels do not match in {checkpoint_path.name}"
        )

    model = EmotionCNNAttention(
        num_classes=len(EMOTION_LABELS)
    )

    model.load_state_dict(
        checkpoint["model_state_dict"]
    )

    model = model.to(device)
    model.eval()

    return model, checkpoint


# ============================================================
# CALCULATE CLASSIFICATION METRICS
# ============================================================

def calculate_metrics(
    actual: np.ndarray,
    predicted: np.ndarray,
) -> dict:
    """Calculate accuracy, precision, recall and F1."""

    num_classes = len(EMOTIONS)

    confusion = np.zeros(
        (num_classes, num_classes),
        dtype=np.int64,
    )

    for true_label, predicted_label in zip(actual, predicted):
        confusion[true_label, predicted_label] += 1

    total = confusion.sum()

    accuracy = (
        np.trace(confusion) / total
        if total > 0 else 0.0
    )

    class_results = {}

    f1_scores = []

    for index, emotion in enumerate(EMOTIONS):

        true_positive = confusion[index, index]

        false_positive = (
            confusion[:, index].sum() - true_positive
        )

        false_negative = (
            confusion[index, :].sum() - true_positive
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

        class_results[emotion] = {
            "precision": precision,
            "recall": recall,
            "f1": f1,
            "support": int(confusion[index, :].sum()),
        }

        f1_scores.append(f1)

    macro_f1 = float(np.mean(f1_scores))

    return {
        "accuracy": accuracy,
        "macro_f1": macro_f1,
        "confusion_matrix": confusion,
        "per_class": class_results,
    }


# ============================================================
# EVALUATE ONE MODEL
# ============================================================

def evaluate_model(
    model,
    loader: DataLoader,
    intensities: list,
    device: torch.device,
) -> dict:
    """Collect predictions and evaluate overall and by intensity."""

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

    actual = np.asarray(actual_labels, dtype=np.int64)
    predicted = np.asarray(predicted_labels, dtype=np.int64)

    if len(actual) != len(intensities):
        raise ValueError(
            "Prediction count does not match intensity label count."
        )

    overall = calculate_metrics(
        actual,
        predicted,
    )

    intensity_results = {}

    for intensity in INTENSITIES:

        indices = np.asarray(
            [
                index
                for index, value in enumerate(intensities)
                if value == intensity
            ],
            dtype=np.int64,
        )

        if len(indices) == 0:
            continue

        correct = np.sum(
            actual[indices] == predicted[indices]
        )

        intensity_results[intensity] = {
            "count": len(indices),
            "correct": int(correct),
            "accuracy": float(correct / len(indices)),
        }

    return {
        "overall": overall,
        "intensity": intensity_results,
    }


# ============================================================
# PRINT RESULTS
# ============================================================

def print_results(
    model_name: str,
    checkpoint: dict,
    results: dict,
) -> None:
    """Print evaluation results for one model."""

    overall = results["overall"]

    print("\n" + "=" * 65)
    print(f"{model_name}")
    print("=" * 65)

    print(f"Checkpoint epoch: {checkpoint['epoch']}")

    print(
        "Best validation macro F1 during training: "
        f"{checkpoint['validation_macro_f1']:.4f}"
    )

    print(
        "Best validation accuracy during training: "
        f"{checkpoint['validation_accuracy']:.4f}"
    )

    print("\nOverall validation results:")

    print(f"Accuracy: {overall['accuracy']:.4f}")
    print(f"Macro F1: {overall['macro_f1']:.4f}")

    print("\nPer-emotion results:")

    print(
        f"{'Emotion':10s}"
        f"{'Precision':>12s}"
        f"{'Recall':>10s}"
        f"{'F1':>10s}"
        f"{'Count':>10s}"
    )

    for emotion, metrics in overall["per_class"].items():

        print(
            f"{emotion:10s}"
            f"{metrics['precision']:12.4f}"
            f"{metrics['recall']:10.4f}"
            f"{metrics['f1']:10.4f}"
            f"{metrics['support']:10d}"
        )

    print("\nConfusion matrix:")

    print("Emotion order:", EMOTIONS)

    print(overall["confusion_matrix"])

    print("\nAccuracy by intensity:")

    for intensity, metrics in results["intensity"].items():

        print(
            f"{intensity}: "
            f"{metrics['accuracy']:.4f} "
            f"({metrics['correct']}/{metrics['count']})"
        )


# ============================================================
# COMPARE BOTH MODELS
# ============================================================

def print_comparison(
    baseline_results: dict,
    oversampling_results: dict,
) -> None:
    """Compare baseline and oversampling validation performance."""

    print("\n" + "=" * 65)
    print("BASELINE VS LOW-INTENSITY OVERSAMPLING")
    print("=" * 65)

    baseline = baseline_results["overall"]
    oversampling = oversampling_results["overall"]

    accuracy_change = (
        oversampling["accuracy"] - baseline["accuracy"]
    )

    f1_change = (
        oversampling["macro_f1"] - baseline["macro_f1"]
    )

    print("\nOverall comparison:")

    print(
        f"{'Metric':20s}"
        f"{'Baseline':>12s}"
        f"{'Oversampling':>16s}"
        f"{'Change':>12s}"
    )

    print(
        f"{'Accuracy':20s}"
        f"{baseline['accuracy']:12.4f}"
        f"{oversampling['accuracy']:16.4f}"
        f"{accuracy_change:+12.4f}"
    )

    print(
        f"{'Macro F1':20s}"
        f"{baseline['macro_f1']:12.4f}"
        f"{oversampling['macro_f1']:16.4f}"
        f"{f1_change:+12.4f}"
    )

    print("\nIntensity-wise comparison:")

    print(
        f"{'Intensity':12s}"
        f"{'Baseline':>12s}"
        f"{'Oversampling':>16s}"
        f"{'Change':>12s}"
    )

    for intensity in INTENSITIES:

        baseline_metrics = baseline_results["intensity"].get(
            intensity
        )

        oversampling_metrics = oversampling_results["intensity"].get(
            intensity
        )

        if baseline_metrics is None or oversampling_metrics is None:
            continue

        baseline_accuracy = baseline_metrics["accuracy"]
        oversampling_accuracy = oversampling_metrics["accuracy"]

        change = oversampling_accuracy - baseline_accuracy

        print(
            f"{intensity:12s}"
            f"{baseline_accuracy:12.4f}"
            f"{oversampling_accuracy:16.4f}"
            f"{change:+12.4f}"
        )


# ============================================================
# MAIN
# ============================================================

def main() -> None:

    for path in [
        VALIDATION_CSV,
        BASELINE_CHECKPOINT,
        OVERSAMPLING_CHECKPOINT,
    ]:

        if not path.is_file():
            raise FileNotFoundError(
                f"Required file not found: {path}"
            )

    device = select_device()

    print(f"Diagnostic device: {device}")

    # Load validation data once.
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

    intensities = load_intensities(VALIDATION_CSV)

    if len(intensities) != len(validation_dataset):
        raise ValueError(
            "Validation manifest and dataset sizes do not match."
        )

    print(f"Validation recordings: {len(validation_dataset)}")

    print("\nValidation intensity distribution:")

    intensity_counts = Counter(intensities)

    for intensity in INTENSITIES:
        print(
            f"{intensity}: {intensity_counts[intensity]}"
        )

    # --------------------------------------------------------
    # Evaluate original baseline model.
    # --------------------------------------------------------

    baseline_model, baseline_checkpoint = load_model(
        BASELINE_CHECKPOINT,
        device,
    )

    baseline_results = evaluate_model(
        baseline_model,
        validation_loader,
        intensities,
        device,
    )

    print_results(
        "ORIGINAL FOUR-EMOTION BASELINE",
        baseline_checkpoint,
        baseline_results,
    )

    del baseline_model

    # --------------------------------------------------------
    # Evaluate low-intensity oversampling model.
    # --------------------------------------------------------

    oversampling_model, oversampling_checkpoint = load_model(
        OVERSAMPLING_CHECKPOINT,
        device,
    )

    oversampling_results = evaluate_model(
        oversampling_model,
        validation_loader,
        intensities,
        device,
    )

    print_results(
        "LOW-INTENSITY OVERSAMPLING MODEL",
        oversampling_checkpoint,
        oversampling_results,
    )

    del oversampling_model

    # --------------------------------------------------------
    # Compare both models.
    # --------------------------------------------------------

    print_comparison(
        baseline_results,
        oversampling_results,
    )

    print("\nValidation diagnostic analysis completed.")
    print("The test dataset was not accessed.")


if __name__ == "__main__":
    main()
