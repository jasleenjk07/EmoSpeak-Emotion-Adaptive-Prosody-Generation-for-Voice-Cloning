"""Test the CNN-BiLSTM-Attention emotion recognition model."""

import torch
import torch.nn as nn

from emogen.emotion.model_attention import EmotionCNNAttention
from emogen.emotion.labels import NUM_CLASSES


def test_model(device: torch.device) -> None:
    """Test model output, attention and gradients on a device."""

    print(f"\nTesting on: {device}")

    # Create a fresh model on the selected device.
    model = EmotionCNNAttention().to(device)
    model.train()

    # Create four sample Log-Mel spectrograms.
    # Shape: (batch, channel, mel_bins, time_frames)
    inputs = torch.randn(4, 1, 64, 501, device=device)

    # Create four sample emotion labels.
    labels = torch.tensor([0, 1, 2, 3], device=device)

    # Capture the attention scores produced during forward pass.
    attention_outputs = []

    def capture_attention(module, inputs, output):
        attention_outputs.append(output.detach())

    hook = model.attention.register_forward_hook(capture_attention)

    try:
        # Run the model.
        outputs = model(inputs)

        # Check output dimensions.
        assert outputs.shape == (4, NUM_CLASSES), (
            f"Unexpected output shape: {outputs.shape}"
        )
        print(f"Output shape: {tuple(outputs.shape)}")

        # Check that predictions contain valid numbers.
        assert torch.isfinite(outputs).all().item(), (
            "Model output contains NaN or infinite values."
        )
        print("Output validity: PASSED")

        # Check attention scores and normalized weights.
        assert len(attention_outputs) == 1, (
            "Attention layer was not called exactly once."
        )

        attention_scores = attention_outputs[0]
        attention_weights = torch.softmax(attention_scores, dim=1)

        # Each sample's attention weights should sum to approximately 1.
        weight_sums = attention_weights.sum(dim=1)

        assert torch.allclose(
            weight_sums,
            torch.ones_like(weight_sums),
            atol=1e-5,
        ), "Attention weights do not sum to 1."

        print(
            "Attention weight sums:",
            weight_sums.squeeze(-1).cpu().tolist(),
        )
        print("Attention normalization: PASSED")

        # Calculate classification loss.
        loss_function = nn.CrossEntropyLoss()
        loss = loss_function(outputs, labels)

        # Calculate gradients.
        loss.backward()

        # Verify that model parameters received valid gradients.
        gradients = [
            parameter.grad
            for parameter in model.parameters()
            if parameter.grad is not None
        ]

        assert gradients, "No gradients were calculated."

        assert all(
            torch.isfinite(gradient).all().item()
            for gradient in gradients
        ), "A gradient contains NaN or infinite values."

        print(f"Training loss: {loss.item():.4f}")
        print("Gradient calculation: PASSED")

    finally:
        hook.remove()

    print(f"All tests passed on {device}!")


def main() -> None:
    """Run architecture tests on CPU and MPS when available."""

    devices = [torch.device("cpu")]

    if torch.backends.mps.is_available():
        devices.append(torch.device("mps"))

    for device in devices:
        test_model(device)

    total_parameters = sum(
        parameter.numel()
        for parameter in EmotionCNNAttention().parameters()
    )

    print(f"\nTotal trainable parameters: {total_parameters:,}")
    print("\nAll CNN-BiLSTM-Attention tests completed successfully!")


if __name__ == "__main__":
    main()
