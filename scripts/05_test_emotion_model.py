"""Test the EMOGEN CNN architecture and device compatibility."""

import torch

from emogen.emotion.model import EmotionCNN


def test_model(device: torch.device) -> None:
    """Check model output, dimensions, and gradient calculation."""

    print(f"\nTesting on: {device}")

    # Create the model on the selected device.
    model = EmotionCNN().to(device)

    # Create a sample batch matching our dataset dimensions.
    sample_input = torch.randn(4, 1, 64, 501, device=device)

    # Run the model.
    output = model(sample_input)

    # Check the expected output dimensions.
    assert output.shape == (4, 6), (
        f"Unexpected output shape: {output.shape}"
    )

    # Check that all output values are valid.
    assert torch.isfinite(output).all().item(), (
        "Model produced invalid output values."
    )

    # Check that gradients can be calculated.
    loss = output.sum()
    loss.backward()

    print(f"Input shape:  {tuple(sample_input.shape)}")
    print(f"Output shape: {tuple(output.shape)}")
    print("Forward pass: PASSED")
    print("Gradient calculation: PASSED")


def main() -> None:
    # Always test CPU compatibility.
    test_model(torch.device("cpu"))

    # Test Apple Silicon GPU acceleration if available.
    if torch.backends.mps.is_available():
        test_model(torch.device("mps"))
    else:
        print("\nMPS is not available. CPU test completed.")

    # Display the total number of trainable parameters.
    model = EmotionCNN()
    total_parameters = sum(
        parameter.numel()
        for parameter in model.parameters()
        if parameter.requires_grad
    )

    print(f"\nTrainable parameters: {total_parameters:,}")
    print("\nAll model tests passed!")


if __name__ == "__main__":
    main()
