
"""Load, save, and inspect WAV audio for EMOSPEAK."""

from pathlib import Path

import numpy as np
import soundfile as sf


def _validate_audio(audio: np.ndarray) -> None:
    """Validate an audio array."""

    if not isinstance(audio, np.ndarray):
        raise TypeError("Audio must be a NumPy array.")

    if audio.size == 0:
        raise ValueError("Audio array cannot be empty.")

    if audio.ndim not in (1, 2):
        raise ValueError("Audio must be mono or stereo.")

    if not np.all(np.isfinite(audio)):
        raise ValueError("Audio contains invalid values.")


def _validate_sample_rate(sample_rate: int) -> None:
    """Validate the audio sample rate."""

    if not isinstance(sample_rate, (int, np.integer)):
        raise TypeError("Sample rate must be an integer.")

    if sample_rate <= 0:
        raise ValueError("Sample rate must be greater than zero.")


def save_wav(
    path: Path | str,
    audio: np.ndarray,
    sample_rate: int,
) -> Path:
    """Save a NumPy audio array to a WAV file."""

    path = Path(path)

    _validate_audio(audio)
    _validate_sample_rate(sample_rate)

    if path.suffix.lower() != ".wav":
        raise ValueError("File must have a .wav extension.")

    path.parent.mkdir(parents=True, exist_ok=True)

    try:
        sf.write(path, audio, sample_rate, format="WAV")
    except (OSError, RuntimeError, ValueError) as error:
        raise RuntimeError(f"Could not save audio file: {error}") from error

    return path


def load_wav(path: Path | str) -> tuple[np.ndarray, int]:
    """Load a WAV file and return (audio, sample_rate)."""

    path = Path(path)

    if path.suffix.lower() != ".wav":
        raise ValueError("File must have a .wav extension.")

    if not path.is_file():
        raise FileNotFoundError(f"Audio file not found: {path}")

    try:
        audio, sample_rate = sf.read(path, dtype="float32")
    except (OSError, RuntimeError, ValueError) as error:
        raise RuntimeError(f"Could not load audio file: {error}") from error

    _validate_audio(audio)
    _validate_sample_rate(sample_rate)

    return audio, sample_rate


def describe_audio(audio: np.ndarray, sample_rate: int) -> dict:
    """Return basic facts about an audio array."""

    _validate_audio(audio)
    _validate_sample_rate(sample_rate)

    num_samples = audio.shape[0]
    duration_sec = num_samples / sample_rate

    peak = float(np.max(np.abs(audio)))
    rms = float(np.sqrt(np.mean(np.square(audio))))

    channels = 1 if audio.ndim == 1 else audio.shape[1]

    return {
        "shape": tuple(audio.shape),
        "num_samples": int(num_samples),
        "sample_rate": int(sample_rate),
        "duration_sec": float(duration_sec),
        "peak": peak,
        "rms": rms,
        "channels": channels,
    }
