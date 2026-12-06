"""Inspect individual misclassified validation recordings.

This script is read-only. It does not modify model checkpoints,
training data, or the test dataset.
"""

import csv
from pathlib import Path

import torch
from torch.utils.data import DataLoader

from emogen.emotion.dataset_four import FourEmotionDataset
from emogen.emotion.labels_four import EMOTION_LABELS, INDEX_TO_EMOTION
from emogen.emotion.model_attention import EmotionCNNAttention


# ---------------------------------------------------------
# 1. Project paths and configuration
# ---------------------------------------------------------

PROJECT_ROOT = Path(__file__).resolve().parents[1]

VALIDATION_CSV = (
    PROJECT_ROOT / "data" / "metadata" / "validation_four_emotion.csv"
)

CHECKPOINT_PATH = (
    PROJECT_ROOT
    / "data"
    / "outputs"
    / "checkpoints"
    / "emotion_cnn_bilstm_attention_four_emotions_best.pt"
)

TARGET_SPEAKERS = {"1001", "1054"}
BATCH_SIZE = 32


# ---------------------------------------------------------
# 2. Select the available computing device
# ---------------------------------------------------------

if torch.backends.mps.is_available():
    DEVICE = torch.device("mps")
else:
    DEVICE = torch.device("cpu")


# ---------------------------------------------------------
# 3. Read validation metadata
# ---------------------------------------------------------

def load_validation_metadata(csv_path):
    """Read validation CSV records in their original order."""

    with csv_path.open("r", newline="", encoding="utf-8") as file:
        reader = csv.DictReader(file)
        records = list(reader)

    if not records:
        raise ValueError("Validation metadata is empty.")

    return records


# ---------------------------------------------------------
# 4. Load the trained model
# ---------------------------------------------------------

def load_trained_model(checkpoint_path):
    """Load the existing four-emotion model checkpoint."""

    checkpoint = torch.load(
        checkpoint_path,
        map_location=DEVICE,
        weights_only=True,
    )

    model = EmotionCNNAttention(num_classes=len(EMOTION_LABELS))

    model.load_state_dict(checkpoint["model_state_dict"])
    model.to(DEVICE)
    model.eval()

    return model, checkpoint


# ---------------------------------------------------------
# 5. Generate predictions for validation recordings
# ---------------------------------------------------------

def generate_predictions(model, dataset):
    """Generate predictions and probabilities without training."""

    loader = DataLoader(
        dataset,
        batch_size=BATCH_SIZE,
        shuffle=False,
        num_workers=0,
    )

    all_predictions = []
    all_actual_labels = []
    all_probabilities = []

    with torch.inference_mode():

        for features, labels in loader:

            features = features.to(DEVICE)

            logits = model(features)

            # Convert model logits into relative class scores.
            probabilities = torch.softmax(logits, dim=1)

            predictions = torch.argmax(probabilities, dim=1)

            all_predictions.extend(predictions.cpu().tolist())
            all_actual_labels.extend(labels.tolist())
            all_probabilities.extend(probabilities.cpu().tolist())

    return all_predictions, all_actual_labels, all_probabilities


# ---------------------------------------------------------
# 6. Display individual misclassified recordings
# ---------------------------------------------------------

def display_misclassified_recordings(
    records,
    predictions,
    actual_labels,
    probabilities,
):
    """Print incorrect predictions for the selected speakers."""

    if not (
        len(records)
        == len(predictions)
        == len(actual_labels)
        == len(probabilities)
    ):
        raise ValueError("Metadata and prediction counts do not match.")

    total_errors = 0

    for speaker_id in sorted(TARGET_SPEAKERS):

        speaker_records = [
            (index, record)
            for index, record in enumerate(records)
            if record["actor_id"] == speaker_id
        ]

        speaker_errors = []

        for index, record in speaker_records:

            actual_index = actual_labels[index]
            predicted_index = predictions[index]

            # Confirm that CSV emotion labels match dataset labels.
            expected_index = EMOTION_LABELS[record["emotion"]]

            if actual_index != expected_index:
                raise ValueError(
                    f"Label mismatch in validation row {index}: "
                    f"{record['file_path']}"
                )

            if actual_index != predicted_index:
                speaker_errors.append((index, record))

        total_errors += len(speaker_errors)

        print("\n" + "=" * 85)
        print(f"SPEAKER: {speaker_id}")
        print(f"Total recordings: {len(speaker_records)}")
        print(f"Misclassified recordings: {len(speaker_errors)}")
        print("=" * 85)

        if not speaker_errors:
            print("No misclassified recordings for this speaker.")
            continue

        for index, record in speaker_errors:

            actual_emotion = INDEX_TO_EMOTION[actual_labels[index]]
            predicted_emotion = INDEX_TO_EMOTION[predictions[index]]

            scores = probabilities[index]

            print("\nFilename:", Path(record["file_path"]).name)
            print("Actual emotion:", actual_emotion)
            print("Predicted emotion:", predicted_emotion)
            print("Sentence:", record["sentence"])
            print("Intensity:", record["intensity"])

            print("\nRelative prediction scores:")

            for class_index, emotion in INDEX_TO_EMOTION.items():
                score = scores[class_index] * 100
                print(f"  {emotion:<10}: {score:6.2f}%")

            print("\nAudio file path:")
            print(record["file_path"])
            print("-" * 85)

    print("\nTOTAL MISCLASSIFIED RECORDINGS:", total_errors)


# ---------------------------------------------------------
# 7. Main execution
# ---------------------------------------------------------

def main():

    print("Device:", DEVICE)

    if not VALIDATION_CSV.exists():
        raise FileNotFoundError(
            f"Validation CSV not found: {VALIDATION_CSV}"
        )

    if not CHECKPOINT_PATH.exists():
        raise FileNotFoundError(
            f"Model checkpoint not found: {CHECKPOINT_PATH}"
        )

    records = load_validation_metadata(VALIDATION_CSV)

    dataset = FourEmotionDataset(
        csv_path=VALIDATION_CSV,
        verify_files=True,
        augment=False,
    )

    if len(records) != len(dataset):
        raise ValueError("Metadata and dataset sizes do not match.")

    model, checkpoint = load_trained_model(CHECKPOINT_PATH)

    print("Checkpoint epoch:", checkpoint["epoch"])
    print("Validation recordings:", len(dataset))
    print("Target speakers:", sorted(TARGET_SPEAKERS))

    predictions, actual_labels, probabilities = generate_predictions(
        model,
        dataset,
    )

    display_misclassified_recordings(
        records,
        predictions,
        actual_labels,
        probabilities,
    )


if __name__ == "__main__":
    main()
