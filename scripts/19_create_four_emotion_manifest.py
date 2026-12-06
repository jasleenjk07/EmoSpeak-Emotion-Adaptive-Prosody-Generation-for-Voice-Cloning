"""Create separate CREMA-D manifests for four emotion categories."""

import argparse
import csv
from collections import Counter, defaultdict
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]
METADATA_DIR = PROJECT_ROOT / "data" / "metadata"

SOURCE_CSV = METADATA_DIR / "crema_d_manifest.csv"

SELECTED_EMOTIONS = {
    "Angry",
    "Happy",
    "Neutral",
    "Sad",
}

EXPECTED_COUNTS = {
    "train": {
        "Angry": 893,
        "Happy": 893,
        "Neutral": 764,
        "Sad": 893,
    },
    "validation": {
        "Angry": 196,
        "Happy": 196,
        "Neutral": 168,
        "Sad": 196,
    },
    "test": {
        "Angry": 182,
        "Happy": 182,
        "Neutral": 155,
        "Sad": 182,
    },
}

OUTPUT_FILES = {
    "all": METADATA_DIR / "crema_d_four_emotion_manifest.csv",
    "train": METADATA_DIR / "train_four_emotion.csv",
    "validation": METADATA_DIR / "validation_four_emotion.csv",
    "test": METADATA_DIR / "test_four_emotion.csv",
}

REQUIRED_COLUMNS = {
    "file_path",
    "actor_id",
    "sentence",
    "emotion",
    "intensity",
    "split",
}


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Create four-emotion CREMA-D manifests."
    )
    parser.add_argument(
        "--overwrite",
        action="store_true",
        help="Allow replacing existing four-emotion manifests.",
    )
    args = parser.parse_args()

    if not SOURCE_CSV.exists():
        raise FileNotFoundError(
            f"Original manifest not found: {SOURCE_CSV}"
        )

    existing_files = [
        path for path in OUTPUT_FILES.values() if path.exists()
    ]

    if existing_files and not args.overwrite:
        raise FileExistsError(
            "Four-emotion manifest files already exist. "
            "Use --overwrite only if you intentionally want to replace them."
        )

    with SOURCE_CSV.open(
        "r",
        newline="",
        encoding="utf-8",
    ) as file:
        reader = csv.DictReader(file)

        if not reader.fieldnames:
            raise ValueError("The original manifest has no header.")

        missing_columns = REQUIRED_COLUMNS - set(reader.fieldnames)

        if missing_columns:
            raise ValueError(
                f"Original manifest is missing columns: "
                f"{sorted(missing_columns)}"
            )

        fieldnames = reader.fieldnames
        all_records = list(reader)

    if not all_records:
        raise ValueError("The original manifest is empty.")

    # Retain only the four selected emotion categories.
    records = [
        record
        for record in all_records
        if record["emotion"] in SELECTED_EMOTIONS
    ]

    if not records:
        raise ValueError("No recordings matched the selected emotions.")

    # Verify that every actor belongs to exactly one dataset split.
    actor_splits = defaultdict(set)

    for record in records:
        actor_splits[record["actor_id"]].add(record["split"])

    overlapping_actors = {
        actor: splits
        for actor, splits in actor_splits.items()
        if len(splits) != 1
    }

    if overlapping_actors:
        raise ValueError(
            f"Actors appear in multiple splits: {overlapping_actors}"
        )

    # Separate records according to their original split.
    split_records = {
        split: [
            record for record in records
            if record["split"] == split
        ]
        for split in ("train", "validation", "test")
    }

    # Verify the exact number of recordings for every emotion.
    for split, expected_emotions in EXPECTED_COUNTS.items():
        actual_counts = Counter(
            record["emotion"]
            for record in split_records[split]
        )

        for emotion, expected_count in expected_emotions.items():
            actual_count = actual_counts[emotion]

            if actual_count != expected_count:
                raise ValueError(
                    f"{split}: {emotion} expected {expected_count}, "
                    f"found {actual_count}."
                )

    # Verify actor counts remain unchanged.
    expected_actor_counts = {
        "train": 64,
        "validation": 14,
        "test": 13,
    }

    for split, expected_count in expected_actor_counts.items():
        actual_count = len({
            record["actor_id"]
            for record in split_records[split]
        })

        if actual_count != expected_count:
            raise ValueError(
                f"{split}: expected {expected_count} actors, "
                f"found {actual_count}."
            )

    # Write the complete four-emotion manifest and split manifests.
    METADATA_DIR.mkdir(parents=True, exist_ok=True)

    output_data = {
        "all": records,
        **split_records,
    }

    for name, output_path in OUTPUT_FILES.items():
        with output_path.open(
            "w",
            newline="",
            encoding="utf-8",
        ) as file:
            writer = csv.DictWriter(
                file,
                fieldnames=fieldnames,
            )
            writer.writeheader()
            writer.writerows(output_data[name])

        print(f"Created: {output_path.name}")
        print(f"Recordings: {len(output_data[name])}")

    print("\n========== FOUR-EMOTION DATASET SUMMARY ==========")

    for split in ("train", "validation", "test"):
        print(f"\n{split.upper()}")
        print(f"Total recordings: {len(split_records[split])}")

        for emotion in ("Angry", "Happy", "Neutral", "Sad"):
            count = sum(
                record["emotion"] == emotion
                for record in split_records[split]
            )
            print(f"{emotion}: {count}")

        actor_count = len({
            record["actor_id"]
            for record in split_records[split]
        })
        print(f"Unique actors: {actor_count}")

    print("\nTotal four-emotion recordings:", len(records))
    print("Actor overlap: None")
    print("All manifest validations passed!")


if __name__ == "__main__":
    main()
