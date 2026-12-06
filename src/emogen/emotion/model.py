"""CNN model for speech emotion recognition."""

import torch
import torch.nn as nn

from emogen.emotion.labels import NUM_CLASSES


class EmotionCNN(nn.Module):
    """CNN that classifies speech into six emotion categories."""

    def __init__(self, num_classes: int = NUM_CLASSES):
        super().__init__()

        # Extract important patterns from the Log-Mel spectrogram.
        self.features = nn.Sequential(
            # Block 1: 1 input channel -> 32 feature maps
            nn.Conv2d(
                in_channels=1,
                out_channels=32,
                kernel_size=3,
                padding=1,
            ),
            nn.BatchNorm2d(32),
            nn.ReLU(),
            nn.MaxPool2d(kernel_size=2),

            # Block 2: 32 feature maps -> 64 feature maps
            nn.Conv2d(
                in_channels=32,
                out_channels=64,
                kernel_size=3,
                padding=1,
            ),
            nn.BatchNorm2d(64),
            nn.ReLU(),
            nn.MaxPool2d(kernel_size=2),

            # Block 3: 64 feature maps -> 128 feature maps
            nn.Conv2d(
                in_channels=64,
                out_channels=128,
                kernel_size=3,
                padding=1,
            ),
            nn.BatchNorm2d(128),
            nn.ReLU(),
            nn.MaxPool2d(kernel_size=2),
        )

        # Reduce each feature map to one value.
        self.global_pool = nn.AdaptiveAvgPool2d((1, 1))

        # Convert extracted features into emotion scores.
        self.classifier = nn.Sequential(
            nn.Flatten(),
            nn.Dropout(p=0.4),
            nn.Linear(128, num_classes),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        """Return one prediction score per emotion class."""

        x = self.features(x)
        x = self.global_pool(x)
        x = self.classifier(x)

        return x
