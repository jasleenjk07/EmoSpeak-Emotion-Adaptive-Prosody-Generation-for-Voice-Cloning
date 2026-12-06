"""Training and evaluation utilities for EMOGEN."""

import torch
import torch.nn as nn


def calculate_metrics(
    all_predictions: list[int],
    all_targets: list[int],
    num_classes: int,
) -> dict:
    """Calculate accuracy, macro F1, and per-class metrics."""

    confusion = torch.zeros(
        num_classes,
        num_classes,
        dtype=torch.int64,
    )

    for target, prediction in zip(all_targets, all_predictions):
        confusion[target, prediction] += 1

    true_positives = confusion.diag().float()
    actual_counts = confusion.sum(dim=1).float()
    predicted_counts = confusion.sum(dim=0).float()

    precision = true_positives / predicted_counts.clamp(min=1)
    recall = true_positives / actual_counts.clamp(min=1)

    f1 = (
        2 * precision * recall
        / (precision + recall).clamp(min=1e-12)
    )

    accuracy = (
        true_positives.sum() / confusion.sum().clamp(min=1)
    ).item()

    macro_f1 = f1.mean().item()

    return {
        "accuracy": accuracy,
        "macro_f1": macro_f1,
        "precision": precision.tolist(),
        "recall": recall.tolist(),
        "f1": f1.tolist(),
        "confusion_matrix": confusion.tolist(),
    }


def _run_epoch(
    model: nn.Module,
    loader,
    criterion: nn.Module,
    device: torch.device,
    optimizer: torch.optim.Optimizer | None = None,
) -> dict:
    """Run one training or validation epoch."""

    is_training = optimizer is not None
    model.train(is_training)

    total_loss = 0.0
    total_samples = 0

    all_predictions = []
    all_targets = []

    for features, labels in loader:
        features = features.to(device)
        labels = labels.to(device)

        if is_training:
            optimizer.zero_grad(set_to_none=True)

        with torch.set_grad_enabled(is_training):
            outputs = model(features)
            loss = criterion(outputs, labels)

            if is_training:
                loss.backward()
                optimizer.step()

        batch_size = labels.size(0)

        total_loss += loss.item() * batch_size
        total_samples += batch_size

        predictions = outputs.argmax(dim=1)

        all_predictions.extend(
            predictions.detach().cpu().tolist()
        )
        all_targets.extend(
            labels.detach().cpu().tolist()
        )

    if total_samples == 0:
        raise ValueError("The data loader contains no samples.")

    metrics = calculate_metrics(
        all_predictions,
        all_targets,
        num_classes=outputs.shape[1],
    )

    metrics["loss"] = total_loss / total_samples

    return metrics


def train_one_epoch(
    model: nn.Module,
    loader,
    criterion: nn.Module,
    optimizer: torch.optim.Optimizer,
    device: torch.device,
) -> dict:
    """Train the model for one epoch."""

    return _run_epoch(
        model=model,
        loader=loader,
        criterion=criterion,
        device=device,
        optimizer=optimizer,
    )


def evaluate_one_epoch(
    model: nn.Module,
    loader,
    criterion: nn.Module,
    device: torch.device,
) -> dict:
    """Evaluate the model without updating its weights."""

    model.eval()

    with torch.inference_mode():
        return _run_epoch(
            model=model,
            loader=loader,
            criterion=criterion,
            device=device,
        )
