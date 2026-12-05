"""Voice Activity Detection utilities for EMOSPEAK."""

import numpy as np
import torch

from silero_vad import get_speech_timestamps, load_silero_vad

from emogen.audio.processing import convert_to_mono, resample_audio
from emogen.config import SAMPLE_RATE


# Store the loaded model so it can be reused.
_VAD_MODEL = None


def load_vad_model():
    """Load the Silero VAD ONNX model once and reuse it."""

    global _VAD_MODEL

    if _VAD_MODEL is None:
        _VAD_MODEL = load_silero_vad(onnx=True)

    return _VAD_MODEL


def _prepare_audio(
    audio: np.ndarray,
    sample_rate: int,
) -> np.ndarray:
    """Convert audio to mono, float32, and the project's sample rate."""

    if isinstance(sample_rate, bool) or not isinstance(
        sample_rate, (int, np.integer)
    ):
        raise TypeError("Sample rate must be an integer.")

    if sample_rate <= 0:
        raise ValueError("Sample rate must be greater than zero.")

    mono_audio = convert_to_mono(audio)

    if sample_rate != SAMPLE_RATE:
        mono_audio = resample_audio(
            mono_audio,
            original_sample_rate=sample_rate,
            target_sample_rate=SAMPLE_RATE,
        )

    return np.ascontiguousarray(mono_audio, dtype=np.float32)


def detect_speech(
    audio: np.ndarray,
    sample_rate: int = SAMPLE_RATE,
    threshold: float = 0.5,
) -> list[dict[str, float]]:
    """Detect speech and return its start and end timestamps in seconds."""

    if not np.isfinite(threshold) or not 0 < threshold < 1:
        raise ValueError("Threshold must be between 0 and 1.")

    prepared_audio = _prepare_audio(audio, sample_rate)

    # Convert the NumPy array into a PyTorch tensor.
    audio_tensor = torch.from_numpy(prepared_audio)

    # Load the model only when it is first needed.
    model = load_vad_model()

    # Find speech regions in the audio.
    speech_timestamps = get_speech_timestamps(
        audio_tensor,
        model,
        threshold=threshold,
        sampling_rate=SAMPLE_RATE,
        return_seconds=True,
    )

    return speech_timestamps


def get_speech_segments(
    audio: np.ndarray,
    sample_rate: int = SAMPLE_RATE,
) -> list[np.ndarray]:
    """Extract individual speech segments from the audio."""

    prepared_audio = _prepare_audio(audio, sample_rate)

    speech_timestamps = detect_speech(
        audio,
        sample_rate=sample_rate,
    )

    speech_segments = []

    for timestamp in speech_timestamps:
        start_sample = int(timestamp["start"] * SAMPLE_RATE)
        end_sample = int(timestamp["end"] * SAMPLE_RATE)

        segment = prepared_audio[start_sample:end_sample]

        if segment.size > 0:
            speech_segments.append(segment)

    return speech_segments


def is_speech_present(
    audio: np.ndarray,
    sample_rate: int = SAMPLE_RATE,
) -> bool:
    """Return True if speech is detected, otherwise False."""

    speech_timestamps = detect_speech(
        audio,
        sample_rate=sample_rate,
    )

    return len(speech_timestamps) > 0