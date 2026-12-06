"""CNN-BiLSTM-Attention model for speech emotion recognition."""

import torch
import torch.nn as nn

from emogen.emotion.labels import NUM_CLASSES


class EmotionCNNAttention(nn.Module):
    """CNN-BiLSTM-Attention model for six emotion categories."""

    def __init__(self, num_classes: int = NUM_CLASSES):
        super().__init__()

        # Extract acoustic features from the Log-Mel spectrogram.
        self.features = nn.Sequential(
            # Block 1: 1 input channel -> 32 feature maps
            nn.Conv2d(1, 32, kernel_size=3, padding=1),
            nn.BatchNorm2d(32),
            nn.ReLU(),
            nn.MaxPool2d(kernel_size=2),

            # Block 2: 32 feature maps -> 64 feature maps
            nn.Conv2d(32, 64, kernel_size=3, padding=1),
            nn.BatchNorm2d(64),
            nn.ReLU(),
            nn.MaxPool2d(kernel_size=2),

            # Block 3: 64 feature maps -> 128 feature maps
            nn.Conv2d(64, 128, kernel_size=3, padding=1),
            nn.BatchNorm2d(128),
            nn.ReLU(),
            nn.MaxPool2d(kernel_size=2),
        )

        # Learn relationships between speech frames in both directions.
        self.bilstm = nn.LSTM(
            input_size=128,
            hidden_size=128,
            num_layers=1,
            batch_first=True,
            bidirectional=True,
        )

        # Calculate an importance score for every time step.
        self.attention = nn.Linear(256, 1)

        # Convert the attended speech representation into emotion scores.
        self.classifier = nn.Sequential(
            nn.Dropout(p=0.4),
            nn.Linear(256, num_classes),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        """Return one prediction score per emotion class."""

        if x.ndim != 4:
            raise ValueError(
                "Input must have shape (batch, 1, n_mels, time_frames)."
            )

        if x.shape[1] != 1:
            raise ValueError("Input must contain one audio channel.")

        # Extract CNN features.
        x = self.features(x)

        # Average over the frequency dimension.
        # Shape: (batch, 128, time_steps)
        x = x.mean(dim=2)

        # Put time steps before feature dimensions.
        # Shape: (batch, time_steps, 128)
        x = x.transpose(1, 2)

        # Learn forward and backward temporal relationships.
        # Shape: (batch, time_steps, 256)
        x, _ = self.bilstm(x)

        # Calculate attention scores.
        # Shape: (batch, time_steps, 1)
        attention_scores = self.attention(x)

        # Convert scores into weights that sum to 1 over time.
        attention_weights = torch.softmax(attention_scores, dim=1)

        # Combine time-step features using their attention weights.
        # Shape: (batch, 256)
        x = torch.sum(attention_weights * x, dim=1)

        # Return six raw emotion scores (logits).
        x = self.classifier(x)

        return x
