
"""Microphone recording helpers for EMOSPEAK."""

import queue
import time

import numpy as np
import sounddevice as sd
import torch

from emogen.audio import __init__
from emogen.config import SAMPLE_RATE, CHANNELS
from emogen.vad.detector import create_vad_iterator


def record_mono(
    duration_sec: float,
    sample_rate: int = SAMPLE_RATE,
) -> np.ndarray:
    """Record mono audio from the default microphone."""

    if duration_sec <= 0:
        raise ValueError("Recording duration must be greater than zero.")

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

    if not np.isfinite(audio).all():
        raise RuntimeError("Recorded audio contains invalid values.")

    print("Recording finished")

    return audio


def record_until_silence(
    sample_rate: int = SAMPLE_RATE,
    silence_duration_ms: int = 1500,
    max_recording_sec: float = 60,
    start_timeout_sec: float = 15,
    min_speech_duration_sec: float = 0.3,
) -> np.ndarray:
    """Record microphone audio until the user finishes speaking."""

    if sample_rate != SAMPLE_RATE:
        raise ValueError(
            f"Recording requires a sample rate of {SAMPLE_RATE} Hz."
        )

    if silence_duration_ms <= 0:
        raise ValueError("Silence duration must be positive.")

    if max_recording_sec <= 0:
        raise ValueError("Maximum recording duration must be positive.")

    if start_timeout_sec <= 0:
        raise ValueError("Start timeout must be positive.")

    if min_speech_duration_sec <= 0:
        raise ValueError("Minimum speech duration must be positive.")

    chunk_size = 512

    audio_queue = queue.Queue()
    callback_error_queue = queue.Queue()

    vad_iterator = create_vad_iterator(
        min_silence_duration_ms=silence_duration_ms,
    )

    pre_roll = []
    recorded_chunks = []

    speech_started = False
    speech_ended = False

    start_time = time.monotonic()
    speech_start_time = None

    def audio_callback(indata, frames, callback_time, status):
        """Receive microphone audio and place it in the queue."""

        if status:
            callback_error_queue.put(str(status))
            return

        audio_queue.put(indata.copy())

    def check_callback_errors():
        """Raise an error if the microphone callback reports a problem."""

        try:
            error_message = callback_error_queue.get_nowait()

        except queue.Empty:
            return

        raise RuntimeError(
            "Microphone input stream reported an error: "
            f"{error_message}"
        )

    print("Listening... start speaking when ready.")

    try:
        with sd.InputStream(
            samplerate=sample_rate,
            channels=CHANNELS,
            dtype="float32",
            blocksize=chunk_size,
            callback=audio_callback,
        ):

            while not speech_ended:

                check_callback_errors()

                elapsed = time.monotonic() - start_time

                if not speech_started and elapsed >= start_timeout_sec:
                    raise TimeoutError(
                        "No speech was detected before the listening timeout."
                    )

                if (
                    speech_started
                    and time.monotonic() - speech_start_time
                    >= max_recording_sec
                ):
                    print("Maximum recording duration reached.")
                    break

                try:
                    chunk = audio_queue.get(timeout=0.1)

                except queue.Empty:
                    check_callback_errors()
                    continue

                check_callback_errors()

                chunk = np.asarray(
                    chunk,
                    dtype=np.float32,
                ).reshape(-1)

                if chunk.size != chunk_size:
                    continue

                audio_tensor = torch.from_numpy(chunk)

                speech_event = vad_iterator(audio_tensor)

                if not speech_started:

                    pre_roll.append(chunk)

                    # Keep approximately 160 ms of audio before speech.
                    if len(pre_roll) > 5:
                        pre_roll.pop(0)

                    if speech_event and "start" in speech_event:

                        speech_started = True
                        speech_start_time = time.monotonic()

                        recorded_chunks.extend(pre_roll)
                        pre_roll.clear()

                        print("Speech detected. Recording...")

                else:

                    recorded_chunks.append(chunk)

                    if speech_event and "end" in speech_event:

                        speech_ended = True

                        print("Speech ended. Recording finished.")

    except sd.PortAudioError as error:
        raise RuntimeError(
            f"Microphone recording failed: {error}"
        ) from error

    if not speech_started or not recorded_chunks:
        raise RuntimeError("No speech was recorded.")

    audio = np.concatenate(recorded_chunks).astype(np.float32)

    if len(audio) / sample_rate < min_speech_duration_sec:
        raise RuntimeError(
            "Speech was too short. Please try recording again."
        )

    if not np.isfinite(audio).all():
        raise RuntimeError("Recorded audio contains invalid values.")

    print(
        f"Recorded {len(audio) / sample_rate:.2f} seconds of audio."
    )

    return audio.reshape(-1, 1)
