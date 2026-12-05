"""Microphone recording helpers for EMOSPEAK."""

from multiprocessing import Value
from uuid import SafeUUID
import numpy as np
import sounddevice as sd

from emogen.config import SAMPLE_RATE, CHANNELS

def record_mono(duration_sec: float, sample_rate: int = SAMPLE_RATE) -> np.ndarray:
    """Record mono audio from the default microphone."""

    #Validate recording duration
    if duration_sec <= 0:
        raise ValueError("Recording duration must be greater than zero.")

    #Validate sample rate
    if sample_rate <= 0:
        raise ValueError("Sample rate must be greater than zero.")

    if CHANNELS != 1:
        raise ValueError("This function supports mono audio only.")
    
    total_samples = int(duration_sec * sample_rate)

    print(f"Recording for {duration_sec} seconds... speak now")

    try:
        audio = sd.rec(
            total_samples,
            samplerate=sample_rate,
            channels=CHANNELS, 
            dtype="float32",
        )
        sd.wait()
    except sd.PortAudioError as error:
        raise RuntimeError(
            f"Microphone recording failed: {error}"
        ) from error
    
    if audio.size == 0:
        raise RuntimeError("No audio samples were recorded.")

    print("Recording finished")
    
    return audio