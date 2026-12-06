"""Test automatic microphone recording using streaming VAD."""

from emogen.audio.record import record_until_silence
from emogen.audio.io import describe_audio, save_wav


def main():
    print("=" * 55)
    print("EMOSPEAK AUTOMATIC RECORDING TEST")
    print("=" * 55)

    audio = record_until_silence()

    print("\nRecording shape:", audio.shape)

    description = describe_audio(
        audio,
        sample_rate=16000,
    )

    print("Audio description:", description)

    output_path = save_wav(
        "data/outputs/automatic_recording_test.wav",
        audio,
        16000,
    )

    print("\nSaved recording:", output_path)
    print("Automatic recording test passed!")


if __name__ == "__main__":
    main()
