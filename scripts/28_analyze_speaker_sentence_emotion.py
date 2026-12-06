"""Analyze speaker, sentence, emotion and intensity interactions."""

import csv
from collections import defaultdict
from pathlib import Path

import numpy as np
import torch
from torch.utils.data import DataLoader

from emogen.emotion.dataset_four import FourEmotionDataset
from emogen.emotion.labels_four import EMOTION_LABELS
from emogen.emotion.model_attention import EmotionCNNAttention


# ============================================================
# 1. PROJECT PATHS AND SETTINGS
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

# Ignore very small groups when ranking difficult combinations.
MIN_GROUP_SIZE = 3

EMOTIONS = [
    emotion
    for emotion, label in sorted(
        EMOTION_LABELS.items(),
        key=lambda item: item[1],
    )
]

NUM_CLASSES = len(EMOTIONS)


# ============================================================
# 2. DEVICE SELECTION
# ============================================================

def select_device() -> torch.device:
    """Use Apple MPS when available, otherwise CPU."""

    if torch.backends.mps.is_available():
        return torch.device("mps")

    return torch.device("cpu")


# ============================================================
# 3. LOAD VALIDATION METADATA
# ============================================================

def load_metadata(csv_path: Path) -> list:
    """Read speaker, sentence, emotion and intensity information."""

    records = []

    with csv_path.open(
        "r",
        newline="",
        encoding="utf-8",
    ) as file:

        reader = csv.DictReader(file)

        required_columns = {
            "actor_id",
            "sentence",
            "emotion",
            "intensity",
        }

        missing = required_columns - set(
            reader.fieldnames or []
        )

        if missing:
            raise ValueError(
                f"Missing CSV columns: {missing}"
            )

        for row in reader:

            emotion = row["emotion"].strip()

            if emotion not in EMOTION_LABELS:
                raise ValueError(
                    f"Unknown emotion: {emotion}"
                )

            records.append({
                "actor_id": row["actor_id"].strip(),
                "sentence": row["sentence"].strip(),
                "emotion": emotion,
                "intensity": row["intensity"].strip(),
            })

    return records


# ============================================================
# 4. LOAD THE ORIGINAL BASELINE MODEL
# ============================================================

def load_model(
    checkpoint_path: Path,
    device: torch.device,
):
    """Load the existing four-emotion baseline checkpoint."""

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
# 5. GENERATE VALIDATION PREDICTIONS
# ============================================================

def generate_predictions(
    model,
    loader: DataLoader,
    device: torch.device,
):
    """Generate predictions without changing model parameters."""

    actual = []
    predicted = []

    model.eval()

    with torch.inference_mode():

        for features, labels in loader:

            features = features.to(device)

            logits = model(features)

            predictions = torch.argmax(
                logits,
                dim=1,
            )

            actual.extend(
                labels.cpu().numpy().tolist()
            )

            predicted.extend(
                predictions.cpu().numpy().tolist()
            )

    return (
        np.asarray(actual, dtype=np.int64),
        np.asarray(predicted, dtype=np.int64),
    )


# ============================================================
# 6. GROUP RECORDINGS BY SELECTED FIELDS
# ============================================================

def create_groups(
    metadata: list,
    actual: np.ndarray,
    predicted: np.ndarray,
    fields: tuple,
) -> dict:
    """
    Group recordings using selected metadata fields.

    Example:
    fields=("actor_id", "sentence")
    groups recordings by speaker and sentence.
    """

    groups = defaultdict(list)

    for index, record in enumerate(metadata):

        key = tuple(
            record[field]
            for field in fields
        )

        groups[key].append(index)

    results = {}

    for key, indices in groups.items():

        actual_group = actual[indices]
        predicted_group = predicted[indices]

        total = len(indices)

        correct = int(
            np.sum(actual_group == predicted_group)
        )

        results[key] = {
            "samples": total,
            "correct": correct,
            "accuracy": correct / total,
            "errors": total - correct,
            "actual": actual_group,
            "predicted": predicted_group,
        }

    return results


# ============================================================
# 7. PRINT GROUP PERFORMANCE
# ============================================================

def print_group_table(
    title: str,
    results: dict,
    column_names: tuple,
    minimum_samples: int = 1,
) -> None:
    """Display group accuracy from lowest to highest."""

    print("\n" + "=" * 85)
    print(title)
    print("=" * 85)

    filtered = [
        (key, result)
        for key, result in results.items()
        if result["samples"] >= minimum_samples
    ]

    filtered.sort(
        key=lambda item: (
            item[1]["accuracy"],
            -item[1]["samples"],
        )
    )

    header = "".join(
        f"{name:16s}"
        for name in column_names
    )

    print(
        f"{header}"
        f"{'Samples':>10s}"
        f"{'Correct':>10s}"
        f"{'Accuracy':>12s}"
    )

    for key, result in filtered:

        if not isinstance(key, tuple):
            key = (key,)

        key_text = "".join(
            f"{str(value):16s}"
            for value in key
        )

        print(
            f"{key_text}"
            f"{result['samples']:10d}"
            f"{result['correct']:10d}"
            f"{result['accuracy']:12.4f}"
        )

    print(
        f"\nGroups displayed: {len(filtered)}"
    )


# ============================================================
# 8. DISPLAY TOP EMOTION CONFUSIONS
# ============================================================

def get_top_confusions(
    actual: np.ndarray,
    predicted: np.ndarray,
    limit: int = 3,
) -> list:
    """Return the most frequent incorrect emotion predictions."""

    confusion = np.zeros(
        (NUM_CLASSES, NUM_CLASSES),
        dtype=np.int64,
    )

    for true_label, predicted_label in zip(
        actual,
        predicted,
    ):

        confusion[true_label, predicted_label] += 1

    errors = []

    for actual_index in range(NUM_CLASSES):

        for predicted_index in range(NUM_CLASSES):

            if actual_index == predicted_index:
                continue

            count = int(
                confusion[actual_index, predicted_index]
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

    return errors[:limit]


# ============================================================
# 9. SPEAKER-SENTENCE INTERACTION ANALYSIS
# ============================================================

def analyze_speaker_sentence(
    metadata: list,
    actual: np.ndarray,
    predicted: np.ndarray,
) -> None:
    """Find difficult sentences for individual speakers."""

    results = create_groups(
        metadata,
        actual,
        predicted,
        fields=("actor_id", "sentence"),
    )

    print_group_table(
        title="SPEAKER × SENTENCE PERFORMANCE",
        results=results,
        column_names=("Actor ID", "Sentence"),
        minimum_samples=MIN_GROUP_SIZE,
    )

    print("\nWorst speaker-sentence combinations:")

    ranked = sorted(
        [
            (key, result)
            for key, result in results.items()
            if result["samples"] >= MIN_GROUP_SIZE
        ],
        key=lambda item: (
            item[1]["accuracy"],
            -item[1]["samples"],
        ),
    )

    for key, result in ranked[:10]:

        print(
            f"Actor {key[0]} | Sentence {key[1]} | "
            f"Accuracy {result['accuracy']:.4f} | "
            f"Correct {result['correct']}/{result['samples']}"
        )

        confusions = get_top_confusions(
            result["actual"],
            result["predicted"],
        )

        for count, actual_emotion, predicted_emotion in confusions:

            print(
                f"    {actual_emotion} -> {predicted_emotion}: "
                f"{count}"
            )


# ============================================================
# 10. SPEAKER-EMOTION ANALYSIS
# ============================================================

def analyze_speaker_emotion(
    metadata: list,
    actual: np.ndarray,
    predicted: np.ndarray,
) -> None:
    """Measure recognition accuracy for each speaker and emotion."""

    results = create_groups(
        metadata,
        actual,
        predicted,
        fields=("actor_id", "emotion"),
    )

    print_group_table(
        title="SPEAKER × ACTUAL EMOTION PERFORMANCE",
        results=results,
        column_names=("Actor ID", "Emotion"),
        minimum_samples=MIN_GROUP_SIZE,
    )


# ============================================================
# 11. SENTENCE-EMOTION ANALYSIS
# ============================================================

def analyze_sentence_emotion(
    metadata: list,
    actual: np.ndarray,
    predicted: np.ndarray,
) -> None:
    """Measure emotion recognition for each sentence and emotion."""

    results = create_groups(
        metadata,
        actual,
        predicted,
        fields=("sentence", "emotion"),
    )

    print_group_table(
        title="SENTENCE × ACTUAL EMOTION PERFORMANCE",
        results=results,
        column_names=("Sentence", "Emotion"),
        minimum_samples=MIN_GROUP_SIZE,
    )


# ============================================================
# 12. SPEAKER-INTENSITY ANALYSIS
# ============================================================

def analyze_speaker_intensity(
    metadata: list,
    actual: np.ndarray,
    predicted: np.ndarray,
) -> None:
    """Check whether recording intensity affects individual speakers."""

    results = create_groups(
        metadata,
        actual,
        predicted,
        fields=("actor_id", "intensity"),
    )

    print_group_table(
        title="SPEAKER × RECORDING INTENSITY PERFORMANCE",
        results=results,
        column_names=("Actor ID", "Intensity"),
        minimum_samples=MIN_GROUP_SIZE,
    )


# ============================================================
# 13. DETAILED ANALYSIS OF THE TWO HARDEST SPEAKERS
# ============================================================

def analyze_difficult_speakers(
    metadata: list,
    actual: np.ndarray,
    predicted: np.ndarray,
) -> None:
    """Inspect speakers 1001 and 1054 in greater detail."""

    print("\n" + "=" * 85)
    print("DETAILED ANALYSIS: SPEAKERS 1001 AND 1054")
    print("=" * 85)

    target_speakers = {"1001", "1054"}

    for actor_id in sorted(target_speakers):

        indices = [
            index
            for index, record in enumerate(metadata)
            if record["actor_id"] == actor_id
        ]

        if not indices:
            print(f"\nSpeaker {actor_id}: no recordings found.")
            continue

        print(f"\nSpeaker {actor_id}")

        speaker_actual = actual[indices]
        speaker_predicted = predicted[indices]

        accuracy = float(
            np.mean(speaker_actual == speaker_predicted)
        )

        print(f"Overall accuracy: {accuracy:.4f}")

        sentence_groups = create_groups(
            metadata,
            actual,
            predicted,
            fields=("actor_id", "sentence"),
        )

        emotion_groups = create_groups(
            metadata,
            actual,
            predicted,
            fields=("actor_id", "emotion"),
        )

        print("\nSentence performance:")

        for key, result in sorted(sentence_groups.items()):

            if key[0] != actor_id:
                continue

            print(
                f"  {key[1]}: "
                f"{result['accuracy']:.4f} "
                f"({result['correct']}/{result['samples']})"
            )

        print("\nActual emotion performance:")

        for key, result in sorted(emotion_groups.items()):

            if key[0] != actor_id:
                continue

            print(
                f"  {key[1]}: "
                f"{result['accuracy']:.4f} "
                f"({result['correct']}/{result['samples']})"
            )

        print("\nMost frequent confusions:")

        for count, true_emotion, predicted_emotion in get_top_confusions(
            speaker_actual,
            speaker_predicted,
            limit=5,
        ):

            print(
                f"  {true_emotion} -> {predicted_emotion}: {count}"
            )


# ============================================================
# 14. MAIN
# ============================================================

def main() -> None:

    if not VALIDATION_CSV.is_file():
        raise FileNotFoundError(VALIDATION_CSV)

    if not CHECKPOINT_PATH.is_file():
        raise FileNotFoundError(CHECKPOINT_PATH)

    device = select_device()

    print(f"Diagnostic device: {device}")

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

    # Read metadata in the same CSV order as the dataset.
    metadata = load_metadata(
        VALIDATION_CSV
    )

    if len(metadata) != len(dataset):
        raise ValueError(
            "Metadata and dataset sizes do not match."
        )

    model, checkpoint = load_model(
        CHECKPOINT_PATH,
        device,
    )

    print(f"Checkpoint epoch: {checkpoint['epoch']}")
    print(f"Validation recordings: {len(dataset)}")

    actual, predicted = generate_predictions(
        model,
        loader,
        device,
    )

    if len(actual) != len(metadata):
        raise ValueError(
            "Prediction count and metadata count do not match."
        )

    print(
        "\nOverall validation accuracy: "
        f"{np.mean(actual == predicted):.4f}"
    )

    # Run the interaction analyses.
    analyze_speaker_sentence(
        metadata,
        actual,
        predicted,
    )

    analyze_speaker_emotion(
        metadata,
        actual,
        predicted,
    )

    analyze_sentence_emotion(
        metadata,
        actual,
        predicted,
    )

    analyze_speaker_intensity(
        metadata,
        actual,
        predicted,
    )

    analyze_difficult_speakers(
        metadata,
        actual,
        predicted,
    )

    print("\nAll interaction diagnostics completed.")
    print("No model training or checkpoint modification was performed.")
    print("The test dataset was not accessed.")


if __name__ == "__main__":
    main()
