"""Final evaluation of the four-emotion EMOGEN model."""

from pathlib import Path

import torch
import torch.nn as nn
from torch.utils.data import DataLoader

from emogen.emotion.dataset_four import FourEmotionDataset
from emogen.emotion.labels_four import INDEX_TO_EMOTION, NUM_CLASSES
from emogen.emotion.model_attention import EmotionCNNAttention
from emogen.emotion.training import evaluate_one_epoch


PROJECT_ROOT = Path(__file__).resolve().parents[1]

CHECKPOINT_DIR = (
    PROJECT_ROOT
    / "data"
    / "outputs"
    / "checkpoints"
)

TEST_CSV = (
    PROJECT_ROOT
    / "data"
    / "metadata"
    / "test_four_emotion.csv"
)

CHECKPOINT_PATH = (
    CHECKPOINT_DIR
    / "emotion_cnn_bilstm_attention_four_emotions_best.pt"
)

BATCH_SIZE = 32


def select_device() -> torch.device:
    """Select MPS when available, otherwise CPU."""

    if torch.backends.mps.is_available():
        return torch.device("mps")

    return torch.device("cpu")


def main() -> None:
    device = select_device()

    print(f"Evaluation device: {device}")

    if not CHECKPOINT_PATH.exists():
        raise FileNotFoundError(
            f"Model checkpoint not found: {CHECKPOINT_PATH}"
        )

    if not TEST_CSV.exists():
        raise FileNotFoundError(
            f"Test dataset not found: {TEST_CSV}"
        )

    # Load the saved best four-emotion checkpoint.
    checkpoint = torch.load(
        CHECKPOINT_PATH,
        map_location=device,
        weights_only=True,
    )

    # Verify that the checkpoint uses the expected four labels.
    expected_labels = {
        emotion: index
        for index, emotion in INDEX_TO_EMOTION.items()
    }

    if checkpoint["emotion_labels"] != expected_labels:
        raise ValueError(
            "Checkpoint emotion labels do not match."
        )

    # Load the independent four-emotion test dataset.
    test_dataset = FourEmotionDataset(
        str(TEST_CSV),
        augment=False,
    )

    test_loader = DataLoader(
        test_dataset,
        batch_size=BATCH_SIZE,
        shuffle=False,
        num_workers=0,
        pin_memory=False,
    )

    print(f"Test recordings: {len(test_dataset)}")

    # Reconstruct the four-output model.
    model = EmotionCNNAttention(
        num_classes=NUM_CLASSES
    ).to(device)

    model.load_state_dict(
        checkpoint["model_state_dict"]
    )

    # Use ordinary, unweighted loss for final evaluation.
    criterion = nn.CrossEntropyLoss()

    print("\nEvaluating the saved best four-emotion checkpoint...")

    metrics = evaluate_one_epoch(
        model=model,
        loader=test_loader,
        criterion=criterion,
        device=device,
    )

    print("\n========== FINAL FOUR-EMOTION TEST RESULTS ==========")

    print(f"Checkpoint epoch: {checkpoint['epoch']}")

    print(
        "Best validation macro F1: "
        f"{checkpoint['validation_macro_f1']:.4f}"
    )

    print(f"Test loss: {metrics['loss']:.4f}")
    print(f"Test accuracy: {metrics['accuracy']:.4f}")
    print(f"Test macro F1: {metrics['macro_f1']:.4f}")

    print("\n========== PER-EMOTION RESULTS ==========")

    for index in range(NUM_CLASSES):
        emotion = INDEX_TO_EMOTION[index]

        print(
            f"{emotion:10s} | "
            f"Precision: {metrics['precision'][index]:.4f} | "
            f"Recall: {metrics['recall'][index]:.4f} | "
            f"F1: {metrics['f1'][index]:.4f}"
        )

    print("\n========== CONFUSION MATRIX ==========")
    print("Rows = actual emotion; columns = predicted emotion.")

    print(
        "Emotion order:",
        [
            INDEX_TO_EMOTION[index]
            for index in range(NUM_CLASSES)
        ],
    )

    for row in metrics["confusion_matrix"]:
        print(row)

    print("\nFinal four-emotion test evaluation completed.")


if __name__ == "__main__":
    main()
