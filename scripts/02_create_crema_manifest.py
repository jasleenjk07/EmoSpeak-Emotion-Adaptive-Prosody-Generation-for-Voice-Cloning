"""Create reproducible train, validation, and test manifests for CREMA-D."""

import argparse
import csv
import random
from collections import Counter
from pathlib import Path


# Find the root folder of the EMOSPEAK project.
PROJECT_ROOT = Path(__file__).resolve().parents[1]

# Location of the original CREMA-D audio files.
CREMA_AUDIO_DIR = Path.home() / "datasets" / "CREMA-D" / "AudioWAV"

# Folder where the CSV files will be saved.
METADATA_DIR = PROJECT_ROOT / "data" / "metadata"

# Reproducible actor split settings.
RANDOM_SEED = 42
TRAIN_ACTOR_COUNT = 64
VALIDATION_ACTOR_COUNT = 14
TEST_ACTOR_COUNT = 13

# Expected dataset size from our completed inspection.
EXPECTED_FILE_COUNT = 7442
EXPECTED_ACTOR_COUNT = 91

# Convert CREMA-D emotion codes into readable labels.
EMOTION_LABELS = {
    "ANG": "Angry",
    "DIS": "Disgust",
    "FEA": "Fear",
    "HAP": "Happy",
    "NEU": "Neutral",
    "SAD": "Sad",
}

# Column names used in every CSV file.
CSV_COLUMNS = [
    "file_path",
    "actor_id",
    "sentence",
    "emotion",
    "intensity",
    "split",
]


def read_dataset():
    """Read CREMA-D filenames and extract their metadata."""

    if not CREMA_AUDIO_DIR.is_dir():
        raise FileNotFoundError(
            f"CREMA-D audio folder not found: {CREMA_AUDIO_DIR}"
        )

    audio_files = sorted(CREMA_AUDIO_DIR.glob("*.wav"))

    if len(audio_files) != EXPECTED_FILE_COUNT:
        raise ValueError(
            f"Expected {EXPECTED_FILE_COUNT} WAV files, "
            f"but found {len(audio_files)}."
        )

    records = []
    actor_files = {}

    for audio_path in audio_files:
        # CREMA-D filename format:
        # actor_sentence_emotion_intensity.wav
        parts = audio_path.stem.split("_")

        if len(parts) != 4:
            raise ValueError(
                f"Unexpected filename format: {audio_path.name}"
            )

        actor_id, sentence, emotion_code, intensity = parts

        if emotion_code not in EMOTION_LABELS:
            raise ValueError(
                f"Unknown emotion code in: {audio_path.name}"
            )

        record = {
            "file_path": str(audio_path.resolve()),
            "actor_id": actor_id,
            "sentence": sentence,
            "emotion": EMOTION_LABELS[emotion_code],
            "intensity": intensity,
            "split": "",
        }

        records.append(record)

        actor_files.setdefault(actor_id, []).append(record)

    if len(actor_files) != EXPECTED_ACTOR_COUNT:
        raise ValueError(
            f"Expected {EXPECTED_ACTOR_COUNT} actors, "
            f"but found {len(actor_files)}."
        )

    return records, actor_files


def create_actor_splits(actor_files):
    """Assign complete actors to train, validation, and test splits."""

    actors = sorted(actor_files.keys())

    # Shuffle actors using a fixed seed so the split is reproducible.
    random.Random(RANDOM_SEED).shuffle(actors)

    train_actors = actors[:TRAIN_ACTOR_COUNT]

    validation_start = TRAIN_ACTOR_COUNT
    validation_end = validation_start + VALIDATION_ACTOR_COUNT

    validation_actors = actors[validation_start:validation_end]
    test_actors = actors[validation_end:]

    splits = {
        "train": train_actors,
        "validation": validation_actors,
        "test": test_actors,
    }

    return splits


def assign_splits(actor_files, splits):
    """Add the split name to every recording."""

    for split_name, actors in splits.items():
        for actor_id in actors:
            for record in actor_files[actor_id]:
                record["split"] = split_name


def validate_dataset(records, splits):
    """Check recording counts, emotion coverage, and actor separation."""

    expected_recordings = {
        "train": 5229,
        "validation": 1148,
        "test": 1065,
    }

    expected_emotions = {
        "Angry": 1271,
        "Disgust": 1271,
        "Fear": 1271,
        "Happy": 1271,
        "Neutral": 1087,
        "Sad": 1271,
    }

    # Check the total number of recordings.
    if len(records) != EXPECTED_FILE_COUNT:
        raise ValueError("The total recording count is incorrect.")

    # Check each split's actor and recording counts.
    for split_name, actors in splits.items():
        split_records = [
            record for record in records
            if record["split"] == split_name
        ]

        if len(actors) != {
            "train": 64,
            "validation": 14,
            "test": 13,
        }[split_name]:
            raise ValueError(
                f"Unexpected actor count in {split_name}."
            )

        if len(split_records) != expected_recordings[split_name]:
            raise ValueError(
                f"Unexpected recording count in {split_name}."
            )

        emotion_counts = Counter(
            record["emotion"] for record in split_records
        )

        for emotion, total in expected_emotions.items():
            if emotion_counts[emotion] != {
                "train": {
                    "Angry": 893,
                    "Disgust": 893,
                    "Fear": 893,
                    "Happy": 893,
                    "Neutral": 764,
                    "Sad": 893,
                },
                "validation": {
                    "Angry": 196,
                    "Disgust": 196,
                    "Fear": 196,
                    "Happy": 196,
                    "Neutral": 168,
                    "Sad": 196,
                },
                "test": {
                    "Angry": 182,
                    "Disgust": 182,
                    "Fear": 182,
                    "Happy": 182,
                    "Neutral": 155,
                    "Sad": 182,
                },
            }[split_name][emotion]:
                raise ValueError(
                    f"Unexpected {emotion} count in {split_name}."
                )

    # Check that no actor appears in multiple splits.
    actor_sets = {
        name: set(actors)
        for name, actors in splits.items()
    }

    split_names = list(actor_sets.keys())

    for index, first in enumerate(split_names):
        for second in split_names[index + 1:]:
            overlap = actor_sets[first] & actor_sets[second]

            if overlap:
                raise ValueError(
                    f"Actor overlap between {first} and {second}: "
                    f"{sorted(overlap)}"
                )


def write_csv(path, records):
    """Write records to a CSV file."""

    with path.open("w", newline="", encoding="utf-8") as csv_file:
        writer = csv.DictWriter(
            csv_file,
            fieldnames=CSV_COLUMNS,
        )

        writer.writeheader()
        writer.writerows(records)


def main():
    """Generate the master manifest and three split CSV files."""

    parser = argparse.ArgumentParser(
        description="Generate CREMA-D dataset manifests."
    )

    parser.add_argument(
        "--overwrite",
        action="store_true",
        help="Replace existing manifest CSV files.",
    )

    args = parser.parse_args()

    output_files = [
        METADATA_DIR / "crema_d_manifest.csv",
        METADATA_DIR / "train.csv",
        METADATA_DIR / "validation.csv",
        METADATA_DIR / "test.csv",
    ]

    # Protect existing files unless overwrite is explicitly requested.
    existing_files = [
        path for path in output_files if path.exists()
    ]

    if existing_files and not args.overwrite:
        raise FileExistsError(
            "Manifest files already exist. "
            "Use --overwrite only if you intend to replace them."
        )

    print("Reading CREMA-D dataset...")

    records, actor_files = read_dataset()

    print("Creating actor-independent splits...")

    splits = create_actor_splits(actor_files)

    assign_splits(actor_files, splits)

    print("Validating dataset...")

    validate_dataset(records, splits)

    # Create the metadata folder if it does not exist.
    METADATA_DIR.mkdir(parents=True, exist_ok=True)

    # Prepare the individual split records.
    split_records = {
        split_name: [
            record for record in records
            if record["split"] == split_name
        ]
        for split_name in splits
    }

    print("Writing CSV files...")

    write_csv(output_files[0], records)
    write_csv(output_files[1], split_records["train"])
    write_csv(output_files[2], split_records["validation"])
    write_csv(output_files[3], split_records["test"])

    print("\n========== MANIFEST GENERATION SUCCESSFUL ==========")
    print(f"Total recordings: {len(records)}")

    for split_name, actors in splits.items():
        print(
            f"{split_name.title()}: "
            f"{len(actors)} actors, "
            f"{len(split_records[split_name])} recordings"
        )

    print("\nGenerated files:")

    for path in output_files:
        print(path)


if __name__ == "__main__":
    main()
