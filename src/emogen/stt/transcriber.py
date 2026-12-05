"""Speech-to-Text utilities for EMOSPEAK."""

import shutil
import subprocess
from sys import executable
import tempfile
from pathlib import Path

from emogen.config import PROJECT_ROOT

#Find the root folder of the EMOSPEAK project.
PROJECT_ROOT = Path(__file__).resolve().parents[3]

#Location of the downloaded Whisper Multilingual Model.
WHISPER_MODEL = PROJECT_ROOT / "models" / "ggml-base.bin"

#Default Homebrew installation path on Apple Silicon Macs.
WHISPER_DEFAULT_EXCEUTABLE = Path("/opt/homebrew/bin/whisper-cli")

def _get_whisper_executable() -> str:
    """Find the installed whisper-cli executable."""

    executable = shutil.which("whisper-cli")

    if executable:
        return executable

    if WHISPER_DEFAULT_EXCEUTABLE.is_file():
        return str(WHISPER_DEFAULT_EXCEUTABLE)

    raise FileNotFoundError("whisper-cli is not found. Install whisper.cpp first.")

def transcribe_audio(audio_path: str | Path, language: str = "auto",) -> str:
    """Transcribe the audio file and return the recognized text."""

    #Convert the supplied path into a path object.
    audio_path = Path(audio_path).expanduser()

    #Check whether the audio file exists.
    if not audio_path.is_file():
        raise FileNotFoundError(f"Audio file not found: {audio_path}")

    #Check whether the audio format is supported.
    supported_formats = {".wav", ".mp3", ".flac", ".ogg"}

    if audio_path.suffix.lower() not in supported_formats:
        raise ValueError("Unsupported audio format. Use WAV, MP3, FLAC, OGG.")

    #Check whether the whisper model exists.
    if not WHISPER_MODEL.is_file():
        raise FileNotFoundError(f"Whisper model not found: {WHISPER_MODEL}")
    
    #Check the language argument.
    if not isinstance(language, str) or not language.strip():
        raise ValueError("Language must be a non-empty string.")

    #Find the whisper-cli executable
    executable = _get_whisper_executable()

    #Create a temporary folder for the transcription output.
    with tempfile.TemporaryDirectory() as temporary_directory:
        output_prefix = Path(temporary_directory) / "transcription"

        #Build the command that will run Whisper.cpp
        command = [
            executable,
            "--model", str(WHISPER_MODEL),
            "--file", str(audio_path.resolve()),
            "--language", language.strip(),
            "--output-txt",
            "--output-file", str(output_prefix),
            "--no-prints",
            "--no-timestamps",
        ]

        try:
            #Run Whisper.cpp and wait for transcription to finish.
            result = subprocess.run(command, capture_output=True, text=True, check=False, timeout=300,)
        except subprocess.TimeoutExpired as error:
            raise RuntimeError("Transcription timed out after 300 seconds.") from error
        except OSError as error:
            raise RuntimeError(f"Could not run whisper-cli: {error}") from error

        #Check whether whisper completed successfully.
        if result.returncode != 0:
            error_message = result.stderr.strip() or result.stdout.strip()

            raise RuntimeError(f"Whisper Transcription failed: {error_message}")

        #Whisper creates a text file using the output prefix.
        output_file = output_prefix.with_suffix(".txt")

        if not output_file.is_file():
            raise RuntimeError("Whisper completed but did not create a transcription file.")

        #Read the recognized text.
        transcription = output_file.read_text(encoding="utf-8").strip()

        return transcription