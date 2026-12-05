"""Language detection utilities for EMOSPEAK."""

import re
import shutil
import subprocess
from pathlib import Path


# Find the root folder of the EMOSPEAK project.
PROJECT_ROOT = Path(__file__).resolve().parents[3]

# Location of the downloaded Whisper multilingual model.
WHISPER_MODEL = PROJECT_ROOT / "models" / "ggml-base.bin"

# Default Homebrew installation path on Apple Silicon Macs.
WHISPER_DEFAULT_EXECUTABLE = Path("/opt/homebrew/bin/whisper-cli")


def _get_whisper_executable() -> str:
    """Find the installed whisper-cli executable."""

    executable = shutil.which("whisper-cli")

    if executable:
        return executable

    if WHISPER_DEFAULT_EXECUTABLE.is_file():
        return str(WHISPER_DEFAULT_EXECUTABLE)

    raise FileNotFoundError(
        "whisper-cli was not found. Install whisper.cpp first."
    )


def detect_language(
    audio_path: str | Path,
) -> dict[str, str | float]:
    """Detect the spoken language and return its code and confidence."""

    # Convert the supplied path into a Path object.
    audio_path = Path(audio_path).expanduser()

    # Check whether the audio file exists.
    if not audio_path.is_file():
        raise FileNotFoundError(
            f"Audio file not found: {audio_path}"
        )

    # Check whether the audio format is supported.
    supported_formats = {".wav", ".mp3", ".flac", ".ogg"}

    if audio_path.suffix.lower() not in supported_formats:
        raise ValueError(
            "Unsupported audio format. Use WAV, MP3, FLAC, or OGG."
        )

    # Check whether the Whisper model exists.
    if not WHISPER_MODEL.is_file():
        raise FileNotFoundError(
            f"Whisper model not found: {WHISPER_MODEL}"
        )

    # Find the whisper-cli executable.
    executable = _get_whisper_executable()

    # Build the command that will detect the spoken language.
    command = [
        executable,
        "--model", str(WHISPER_MODEL),
        "--file", str(audio_path.resolve()),
        "--detect-language",
    ]

    try:
        # Run Whisper and capture its output.
        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            check=False,
            timeout=300,
        )

    except subprocess.TimeoutExpired as error:
        raise RuntimeError(
            "Language detection timed out after 300 seconds."
        ) from error

    except OSError as error:
        raise RuntimeError(
            f"Could not run whisper-cli: {error}"
        ) from error

    # Check whether Whisper completed successfully.
    if result.returncode != 0:
        error_message = result.stderr.strip() or result.stdout.strip()

        raise RuntimeError(
            f"Whisper language detection failed: {error_message}"
        )

    # Combine standard output and error output.
    output = result.stdout + "\n" + result.stderr

    # Find the detected language and confidence score.
    match = re.search(
        r"auto-detected language:\s*([a-z]+)\s*\(p\s*=\s*([0-9.]+)\)",
        output,
        re.IGNORECASE,
    )

    if match is None:
        raise RuntimeError(
            "Whisper completed but language information was not found."
        )

    # Extract the language code.
    language = match.group(1).lower()

    # Extract the confidence score.
    confidence = float(match.group(2))

    if not 0 <= confidence <= 1:
        raise RuntimeError(
            "Whisper returned an invalid confidence score."
        )

    # Return the detected language and confidence.
    return {
        "language": language,
        "confidence": confidence,
    }