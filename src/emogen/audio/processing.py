"""Audio processing utilities for EMOSPEAK"""

from math import gcd
import re
from turtle import down

import numpy as np
from scipy.signal import resample_poly

def _validate_audio(audio: np.ndarray) -> None:
    """Check whether the audio array is valid."""

    if not isinstance(audio, np.ndarray):
        raise TypeError("Audio must be a Numpy array.")

    if audio.size == 0:
        raise ValueError("Audio array cannot be empty.")

    if audio.ndim not in (1,2):
        raise ValueError("Audio must be mono or multi-channel.")

    if audio.ndim == 2 and audio.shape[1] == 0:
        raise ValueError("Audio must contain at least one channel.")

    if not np.issubdtype(audio.dtype, np.number):
        raise TypeError("Audio must contain numeric values.")

    if not np.all(np.isfinite(audio)):
        raise ValueError("Audio contains invalid values.")

def _validate_sample_rate(sample_rate: int) -> None:
    """Check whether the sample rate is valid."""

    if isinstance(sample_rate, bool) or not isinstance(sample_rate, (int, np.integer)):
        raise TypeError("Sample rate must be an integer.")

    if sample_rate <= 0:
        raise ValueError("Sample rate must be greater than zero.")
    
def convert_to_mono(audio: np.ndarray) -> np.ndarray:
    """Convert audio into a single-channel float32 array."""

    _validate_audio(audio)

    audio = audio.astype(np.float32, copy=False)

    if audio.ndim == 1:
        return audio.copy()

    mono_audio = np.mean(audio, axis=1)

    return mono_audio.astype(np.float32)

def resample_audio(audio: np.ndarray, original_sample_rate: int, target_sample_rate: int = 16000,) -> np.ndarray:
    """Change the sample rate of audio."""

    _validate_audio(audio)
    _validate_sample_rate(original_sample_rate)
    _validate_sample_rate(target_sample_rate)

    audio = audio.astype(np.float32, copy=False)

    if original_sample_rate == target_sample_rate:
        return audio.copy()

    common_divisor = gcd(original_sample_rate, target_sample_rate)

    up = target_sample_rate // common_divisor
    down = original_sample_rate // common_divisor

    processed_audio = resample_poly(audio, up, down, axis=0)

    return processed_audio.astype(np.float32)

def normalize_audio(audio: np.ndarray, target_peak: float = 0.9) -> np.ndarray:
    """Adjust audio peak amplitude to a target value."""

    _validate_audio(audio)

    if not np.isfinite(target_peak) or not 0 < target_peak <= 1:
        raise ValueError("Target peak must be between 0 and 1.")

    audio = audio.astype(np.float32, copy=False)

    current_peak = float(np.max(np.abs(audio)))

    if current_peak == 0:
        return audio.copy()

    normalized_audio = audio * (target_peak / current_peak)

    return normalized_audio.astype(np.float32)

def trim_silence(audio: np.ndarray, sample_rate: int, threshold_db: float = -40.0, padding_ms: float = 50.0,) -> np.ndarray:
    """Remove silence from the beginning and end of the audio."""

    _validate_audio(audio)
    _validate_sample_rate(sample_rate)

    if not np.isfinite(threshold_db) or not -100 <= threshold_db < 0:
        raise ValueError("Threshold must be between -100 and 0 dB.")

    if not np.isfinite(padding_ms) or padding_ms < 0:
        raise ValueError("Padding cannot be negative.")

    audio = audio.astype(np.float32, copy=False)

    threshold = 10 ** (threshold_db / 20)

    if audio.ndim == 1:
        amplitude = np.abs(audio)
    else:
        amplitude = np.max(np.abs(audio), axis=1)

    active_samples = np.flatnonzero(amplitude > threshold)

    if active_samples.size == 0:
        return audio.copy()

    padding_samples = int(sample_rate * padding_ms / 1000)

    start = max(0, active_samples[0] - padding_samples)
    end = min(audio.shape[0], active_samples[-1] + padding_samples + 1,)

    return audio[start:end].copy()