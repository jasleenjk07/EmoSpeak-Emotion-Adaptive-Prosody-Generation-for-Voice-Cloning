"""Diagnostic evaluation of the best EMOGEN emotion model on validation data."""

from pathlib import Path

import torch
import torch.nn as nn
from torch.utils.data import DataLoader

from emogen.emotion.dataset import EmotionDataset
from emogen.emotion.labels import INDEX_TO_EMOTION, NUM_CLASSES
from emogen.emotion.model import EmotionCNN
from emogen.emotion.training import evaluate_one_epoch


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
# 2. Select the available computing device
# --------------------------------------------------

def select_device() -> torch.device:
    """Use Apple MPS when available, otherwise CPU."""

    if torch.backends.mps.is_available():
        return torch.device("mps")

    return torch.device("cpu")


# --------------------------------------------------
# 3. Main diagnostic function
# --------------------------------------------------

def main() -> None:

    device = select_device()

    print(f"Evaluation device: {device}")

    # Check whether the required files exist.
    if not CHECKPOINT_PATH.exists():
        raise FileNotFoundError(
            f"Checkpoint not found: {CHECKPOINT_PATH}"
        )

    if not VALIDATION_CSV.exists():
        raise FileNotFoundError(
            f"Validation CSV not found: {VALIDATION_CSV}"
        )

    # Load the best saved checkpoint.
    checkpoint = torch.load(
        CHECKPOINT_PATH,
        map_location=device,
        weights_only=True,
    )

    # Verify the emotion label mapping.
    expected_labels = {
        emotion: index
        for index, emotion in INDEX_TO_EMOTION.items()
    }

    if checkpoint["emotion_labels"] != expected_labels:
        raise ValueError(
            "Checkpoint emotion labels do not match."
        )

    # Load validation recordings.
    validation_dataset = EmotionDataset(
        str(VALIDATION_CSV)
    )

    validation_loader = DataLoader(
        validation_dataset,
        batch_size=BATCH_SIZE,
        shuffle=False,
        num_workers=0,
        pin_memory=False,
    )

    print(f"Validation recordings: {len(validation_dataset)}")

    # Reconstruct the CNN and load trained weights.
    model = EmotionCNN(
        num_classes=NUM_CLASSES
    ).to(device)

    model.load_state_dict(
        checkpoint["model_state_dict"]
    )

    # Use ordinary, unweighted cross-entropy for evaluation.
    criterion = nn.CrossEntropyLoss()

    print("\nRunning validation diagnostics...")

    metrics = evaluate_one_epoch(
        model=model,
        loader=validation_loader,
        criterion=criterion,
        device=device,
    )

    # --------------------------------------------------
    # 4. Overall results
    # --------------------------------------------------

    print("\n========== VALIDATION RESULTS ==========")

    print(f"Checkpoint epoch: {checkpoint['epoch']}")
    print(f"Validation loss: {metrics['loss']:.4f}")
    print(f"Validation accuracy: {metrics['accuracy']:.4f}")
    print(f"Validation macro F1: {metrics['macro_f1']:.4f}")

    # --------------------------------------------------
    # 5. Per-emotion results
    # --------------------------------------------------

    print("\n========== PER-EMOTION RESULTS ==========")

    for index in range(NUM_CLASSES):

        emotion = INDEX_TO_EMOTION[index]

        precision = metrics["precision"][index]
        recall = metrics["recall"][index]
        f1 = metrics["f1"][index]

        print(
            f"{emotion:10s} | "
            f"Precision: {precision:.4f} | "
            f"Recall: {recall:.4f} | "
            f"F1: {f1:.4f}"
        )

    # --------------------------------------------------
    # 6. Confusion matrix
    # --------------------------------------------------

    print("\n========== CONFUSION MATRIX ==========")

    print("Rows = actual emotion; columns = predicted emotion.")

    emotion_order = [
        INDEX_TO_EMOTION[index]
        for index in range(NUM_CLASSES)
    ]

    print("Emotion order:", emotion_order)

    confusion_matrix = metrics["confusion_matrix"]

    for row in confusion_matrix:
        print(row)

    # --------------------------------------------------
    # 7. Identify the most frequent misclassifications
    # --------------------------------------------------

    print("\n========== TOP EMOTION CONFUSIONS ==========")

    confusions = []

    for actual_index in range(NUM_CLASSES):

        for predicted_index in range(NUM_CLASSES):

            # Ignore correct predictions on the diagonal.
            if actual_index == predicted_index:
                continue

            count = confusion_matrix[actual_index][predicted_index]

            if count > 0:
                actual_emotion = INDEX_TO_EMOTION[actual_index]
                predicted_emotion = INDEX_TO_EMOTION[predicted_index]

                confusions.append(
                    (
                        count,
                        actual_emotion,
                        predicted_emotion,
                    )
                )

    # Sort from most frequent to least frequent.
    confusions.sort(
        key=lambda item: item[0],
        reverse=True,
    )

    for count, actual, predicted in confusions[:10]:

        print(
            f"{actual:10s} predicted as "
            f"{predicted:10s}: {count} recordings"
        )

    print("\nValidation diagnostics completed.")


if __name__ == "__main__":
    main()
