"""Emotion label definitions for EMOGEN."""

# Keep this order consistent throughout training and evaluation.
EMOTION_LABELS = {
    "Angry": 0,
    "Disgust": 1,
    "Fear": 2,
    "Happy": 3,
    "Neutral": 4,
    "Sad": 5,
}

# Number of emotion categories.
NUM_CLASSES = len(EMOTION_LABELS)

# Reverse mapping: numerical ID to emotion name.
INDEX_TO_EMOTION = {
    index: emotion
    for emotion, index in EMOTION_LABELS.items()
}
