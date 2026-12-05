"""Audio playback utilities for EMOSPEAK."""

from pathlib import Path

import numpy as np
import sounddevice as sd

from emogen.audio.io import load_wav
from emogen.config import SAMPLE_RATE


def _validate_audio(audio: np.ndarray) -> None:
    """Check whether the audio array is valid."""

    if not isinstance(audio, np.ndarray):
        raise TypeError("Audio must be a NumPy array.")

    if audio.size == 0:
        raise ValueError("Audio array cannot be empty.")

    if audio.ndim not in (1, 2):
        raise ValueError("Audio must be mono or stereo.")

    if audio.ndim == 2 and audio.shape[1] not in (1, 2):
        raise ValueError("Audio must have one or two channels.")

    if not np.issubdtype(audio.dtype, np.number):
        raise TypeError("Audio must contain numeric values.")

    if not np.all(np.isfinite(audio)):
        raise ValueError("Audio contains invalid values.")


def _validate_sample_rate(sample_rate: int) -> None:
    """Check whether the sample rate is valid."""

    if isinstance(sample_rate, bool) or not isinstance(
        sample_rate, (int, np.integer)
    ):
        raise TypeError("Sample rate must be an integer.")

    if sample_rate <= 0:
        raise ValueError("Sample rate must be greater than zero.")


def play_audio(
    audio: np.ndarray,
    sample_rate: int = SAMPLE_RATE,
    blocking: bool = True,
) -> None:
    """Play a NumPy audio array through the default output device."""

    _validate_audio(audio)
    _validate_sample_rate(sample_rate)

    audio = audio.astype(np.float32, copy=False)

    try:
        sd.play(
            audio,
            samplerate=sample_rate,
            blocking=blocking,
        )

    except sd.PortAudioError as error:
        raise RuntimeError(
            f"Audio playback failed: {error}"
        ) from error


def play_wav(
    path: Path | str,
    blocking: bool = True,
) -> None:
    """Load and play a WAV file."""

    audio, sample_rate = load_wav(path)

    play_audio(
        audio,
        sample_rate=sample_rate,
        blocking=blocking,
    )
