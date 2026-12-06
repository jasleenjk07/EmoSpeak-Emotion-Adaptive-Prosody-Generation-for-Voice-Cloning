"""Log-Mel Spectrogram feature extraction for EMOGEN."""

from pathlib import Path

import numpy as np
import soundfile as sf
import torch
import torchaudio


# Audio configuration
SAMPLE_RATE = 16000
MAX_DURATION_SECONDS = 5

# Log-Mel Spectrogram configuration
N_MELS = 64
N_FFT = 400
HOP_LENGTH = 160
F_MIN = 0
F_MAX = 8000

# Number of audio samples required for five seconds.
MAX_AUDIO_SAMPLES = SAMPLE_RATE * MAX_DURATION_SECONDS

# Create the Mel Spectrogram transformation once.
_MEL_TRANSFORM = torchaudio.transforms.MelSpectrogram(
    sample_rate=SAMPLE_RATE,
    n_fft=N_FFT,
    hop_length=HOP_LENGTH,
    n_mels=N_MELS,
    f_min=F_MIN,
    f_max=F_MAX,
    power=2.0,
)

# Convert power values into decibels.
_DB_TRANSFORM = torchaudio.transforms.AmplitudeToDB(
    stype="power",
    top_db=80,
)


def load_audio(audio_path: str | Path) -> torch.Tensor:
    """Load audio, convert it to mono, and prepare its sample rate."""

    audio_path = Path(audio_path).expanduser()

    if not audio_path.is_file():
        raise FileNotFoundError(
            f"Audio file not found: {audio_path}"
        )

    if audio_path.suffix.lower() != ".wav":
        raise ValueError("Only WAV audio files are supported.")

    try:
        audio, sample_rate = sf.read(
            audio_path,
            dtype="float32",
            always_2d=True,
        )
    except (OSError, RuntimeError, ValueError) as error:
        raise RuntimeError(
            f"Could not load audio file: {error}"
        ) from error

    if audio.size == 0:
        raise ValueError("Audio file contains no samples.")

    if not np.all(np.isfinite(audio)):
        raise ValueError("Audio contains invalid values.")

    # Convert multiple channels into one mono channel.
    mono_audio = np.mean(audio, axis=1)

    # Convert the NumPy array into a PyTorch tensor.
    waveform = torch.from_numpy(
        np.ascontiguousarray(mono_audio, dtype=np.float32)
    )

    # Resample only when the original sample rate differs.
    if sample_rate != SAMPLE_RATE:
        waveform = torchaudio.functional.resample(
            waveform,
            orig_freq=sample_rate,
            new_freq=SAMPLE_RATE,
        )

    return waveform


def prepare_audio(waveform: torch.Tensor) -> torch.Tensor:
    """Make every recording exactly five seconds long."""

    if not isinstance(waveform, torch.Tensor):
        raise TypeError("Waveform must be a PyTorch tensor.")

    if waveform.ndim != 1:
        raise ValueError("Waveform must be a one-dimensional mono tensor.")

    if waveform.numel() == 0:
        raise ValueError("Waveform cannot be empty.")

    if not torch.isfinite(waveform).all():
        raise ValueError("Waveform contains invalid values.")

    waveform = waveform.to(dtype=torch.float32)

    current_samples = waveform.shape[0]

    if current_samples < MAX_AUDIO_SAMPLES:
        # Add silence at the end of shorter recordings.
        padding_samples = MAX_AUDIO_SAMPLES - current_samples

        waveform = torch.nn.functional.pad(
            waveform,
            (0, padding_samples),
        )

    elif current_samples > MAX_AUDIO_SAMPLES:
        # Keep the first five seconds if audio is longer.
        waveform = waveform[:MAX_AUDIO_SAMPLES]

    return waveform


def extract_log_mel(
    audio_path: str | Path,
) -> torch.Tensor:
    """Extract a Log-Mel Spectrogram from an audio file."""

    # Load and prepare the original recording.
    waveform = load_audio(audio_path)

    # Standardise its duration.
    waveform = prepare_audio(waveform)

    # Calculate the power Mel Spectrogram.
    mel_spectrogram = _MEL_TRANSFORM(waveform)

    # Convert the power values into the logarithmic scale.
    log_mel_spectrogram = _DB_TRANSFORM(mel_spectrogram)

    # Check the generated features.
    if not torch.isfinite(log_mel_spectrogram).all():
        raise RuntimeError(
            "Log-Mel extraction produced invalid values."
        )

    return log_mel_spectrogram
