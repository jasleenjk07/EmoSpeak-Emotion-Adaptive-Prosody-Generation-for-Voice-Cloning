"""Benchmark EMOGEN emotion dataset loading speed."""

import time

from torch.utils.data import DataLoader

from emogen.emotion.dataset import EmotionDataset


def main() -> None:
    # Load the training manifest.
    dataset = EmotionDataset("data/metadata/train.csv")

    # Start with single-process loading for a reliable baseline.
    loader = DataLoader(
        dataset,
        batch_size=32,
        shuffle=True,
        num_workers=0,
        pin_memory=False,
    )

    print(f"Training recordings: {len(dataset)}")
    print(f"Batches per epoch: {len(loader)}")
    print("Benchmarking the first 30 batches...")

    warmup_batches = 2
    measured_batches = 30

    start_time = None
    samples_measured = 0

    for batch_index, (features, labels) in enumerate(loader):
        if batch_index == warmup_batches:
            start_time = time.perf_counter()

        if batch_index >= warmup_batches:
            samples_measured += labels.shape[0]

        if batch_index + 1 >= warmup_batches + measured_batches:
            break

    if start_time is None or samples_measured == 0:
        raise RuntimeError("The benchmark did not process any batches.")

    elapsed = time.perf_counter() - start_time
    samples_per_second = samples_measured / elapsed
    estimated_epoch_seconds = len(dataset) / samples_per_second

    print("\n========== BENCHMARK RESULTS ==========")
    print(f"Samples measured: {samples_measured}")
    print(f"Time measured: {elapsed:.2f} seconds")
    print(f"Loading speed: {samples_per_second:.2f} samples/second")
    print(
        "Estimated training-data loading time per epoch: "
        f"{estimated_epoch_seconds / 60:.2f} minutes"
    )
    print("=======================================")


if __name__ == "__main__":
    main()
