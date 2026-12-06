"""Final evaluation of the trained EMOGEN emotion model."""

from pathlib import Path

import torch
import torch.nn as nn
from torch.utils.data import DataLoader

from emogen.emotion.dataset import EmotionDataset
from emogen.emotion.labels import INDEX_TO_EMOTION, NUM_CLASSES
from emogen.emotion.model_attention import EmotionCNNAttention
from emogen.emotion.training import evaluate_one_epoch


PROJECT_ROOT = Path(__file__).resolve().parents[1]

CHECKPOINT_DIR = (
    PROJECT_ROOT
    / "data"
    / "outputs"
    / "checkpoints"
)

TEST_CSV = PROJECT_ROOT / "data" / "metadata" / "test.csv"

CHECKPOINT_PATH = (
    CHECKPOINT_DIR
    / "emotion_cnn_bilstm_attention_no_augmentation_best.pt"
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

    # Load the saved best model checkpoint.
    checkpoint = torch.load(
        CHECKPOINT_PATH,
        map_location=device,
        weights_only=True,
    )

    # Verify that the checkpoint uses the expected emotion mapping.
    expected_labels = {
        emotion: index
        for index, emotion in INDEX_TO_EMOTION.items()
    }

    if checkpoint["emotion_labels"] != expected_labels:
        raise ValueError("Checkpoint emotion labels do not match.")

    # Load the untouched test dataset.
    test_dataset = EmotionDataset(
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

    # Reconstruct the model and load its trained parameters.
    model = EmotionCNNAttention().to(device)
    model.load_state_dict(checkpoint["model_state_dict"])

    criterion = nn.CrossEntropyLoss()

    print("\nEvaluating the saved best checkpoint...")

    metrics = evaluate_one_epoch(
        model=model,
        loader=test_loader,
        criterion=criterion,
        device=device,
    )

    print("\n========== FINAL TEST RESULTS ==========")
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
    print("Emotion order:", [
        INDEX_TO_EMOTION[index]
        for index in range(NUM_CLASSES)
    ])

    for row in metrics["confusion_matrix"]:
        print(row)

    print("\nFinal test evaluation completed.")


if __name__ == "__main__":
    main()
