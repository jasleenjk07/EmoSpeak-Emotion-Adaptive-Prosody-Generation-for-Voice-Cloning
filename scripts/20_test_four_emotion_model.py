"""Test the CNN-BiLSTM-Attention model for four emotions."""

import torch

from emogen.emotion.model_attention import EmotionCNNAttention


def main():
    # Select Apple Silicon GPU when available.
    device = torch.device(
        "mps" if torch.backends.mps.is_available() else "cpu"
    )

    print("Testing on:", device)

    # Create a model with four output classes.
    model = EmotionCNNAttention(num_classes=4).to(device)

    # Create a batch of four sample Log-Mel features.
    sample_input = torch.randn(
        4, 1, 64, 501,
        device=device,
    )

    # Run the model.
    model.train()
    output = model(sample_input)

    print("Input shape:", tuple(sample_input.shape))
    print("Output shape:", tuple(output.shape))

    # Verify the output dimensions.
    assert output.shape == (4, 4)

    # Calculate loss using four-class labels.
    target = torch.tensor(
        [0, 1, 2, 3],
        dtype=torch.long,
        device=device,
    )

    loss = torch.nn.CrossEntropyLoss()(output, target)

    # Calculate gradients.
    loss.backward()

    assert torch.isfinite(output).all()
    assert torch.isfinite(loss)
    assert all(
        parameter.grad is not None
        for parameter in model.parameters()
        if parameter.requires_grad
    )

    print("Loss:", loss.item())
    print("Gradient calculation: PASSED")
    print("Trainable parameters:", sum(
        parameter.numel()
        for parameter in model.parameters()
        if parameter.requires_grad
    ))

    print("\nFour-emotion model tests passed!")


if __name__ == "__main__":
    main()
