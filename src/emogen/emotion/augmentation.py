"""SpecAugment helpers for Log-Mel emotion features."""

import torch


def apply_spec_augment(
    features: torch.Tensor,
    max_frequency_mask: int = 8,
    max_time_mask: int = 40,
) -> torch.Tensor:
    """Apply random frequency and time masks to Log-Mel features."""

    # Check that the input is a PyTorch tensor.
    if not isinstance(features, torch.Tensor):
        raise TypeError("Features must be a PyTorch tensor.")

    # Expect a 2D tensor: (mel frequency bins, time frames).
    if features.ndim != 2:
        raise ValueError(
            "Features must have shape (n_mels, time_frames)."
        )

    # Reject empty or invalid feature values.
    if features.numel() == 0:
        raise ValueError("Features cannot be empty.")

    if not torch.isfinite(features).all():
        raise ValueError("Features contain invalid values.")

    # Validate the maximum mask widths.
    if not isinstance(max_frequency_mask, int) or max_frequency_mask < 0:
        raise ValueError("Maximum frequency mask must be a non-negative integer.")

    if not isinstance(max_time_mask, int) or max_time_mask < 0:
        raise ValueError("Maximum time mask must be a non-negative integer.")

    n_mels, time_frames = features.shape

    if max_frequency_mask > n_mels:
        raise ValueError("Frequency mask cannot exceed the number of Mel bins.")

    if max_time_mask > time_frames:
        raise ValueError("Time mask cannot exceed the number of time frames.")

    # Work on a copy so the original features remain unchanged.
    augmented = features.clone()

    # Use the feature mean as the masking value.
    # This avoids inserting unusually high values into unnormalised Log-Mel data.
    mask_value = augmented.mean()

    # Randomly select the frequency mask width and starting position.
    frequency_width = torch.randint(
        0, max_frequency_mask + 1, (1,)
    ).item()

    frequency_start = torch.randint(
        0, n_mels - frequency_width + 1, (1,)
    ).item()

    # Hide the selected frequency bins across all time frames.
    augmented[
        frequency_start:frequency_start + frequency_width, :
    ] = mask_value

    # Randomly select the time mask width and starting position.
    time_width = torch.randint(
        0, max_time_mask + 1, (1,)
    ).item()

    time_start = torch.randint(
        0, time_frames - time_width + 1, (1,)
    ).item()

    # Hide the selected time frames across all frequency bins.
    augmented[
        :, time_start:time_start + time_width
    ] = mask_value

    return augmented
