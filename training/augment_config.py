"""
EcoVision AI – Offline Data Augmentation Pipeline
Augments underrepresented waste categories using Albumentations.

Usage:
    python training/augment_config.py --input dataset/images/train \
        --labels dataset/labels/train --output dataset_augmented --multiplier 3
"""
import argparse
import os
import random
from pathlib import Path
import cv2
import numpy as np


def get_augmentation_pipeline():
    try:
        import albumentations as A
    except ImportError:
        raise ImportError("Install albumentations: pip install albumentations")

    return A.Compose([
        A.OneOf([
            A.RandomBrightnessContrast(brightness_limit=0.3, contrast_limit=0.3, p=1.0),
            A.HueSaturationValue(hue_shift_limit=15, sat_shift_limit=30, val_shift_limit=20, p=1.0),
            A.ColorJitter(brightness=0.2, contrast=0.2, saturation=0.2, hue=0.1, p=1.0),
        ], p=0.8),
        A.OneOf([
            A.GaussianBlur(blur_limit=(3, 7), p=1.0),
            A.MotionBlur(blur_limit=5, p=1.0),
            A.MedianBlur(blur_limit=5, p=1.0),
        ], p=0.3),
        A.OneOf([
            A.GaussNoise(var_limit=(10, 50), p=1.0),
            A.ISONoise(color_shift=(0.01, 0.05), intensity=(0.1, 0.5), p=1.0),
        ], p=0.3),
        A.OneOf([
            A.HorizontalFlip(p=1.0),
            A.ShiftScaleRotate(shift_limit=0.05, scale_limit=0.1, rotate_limit=10, p=1.0),
            A.Perspective(scale=(0.05, 0.1), p=1.0),
        ], p=0.6),
        A.RandomShadow(shadow_roi=(0, 0.5, 1, 1), p=0.2),
        A.CLAHE(clip_limit=4.0, p=0.2),
    ], bbox_params=None)


def augment_dataset(
    input_img_dir: Path,
    input_lbl_dir: Path,
    output_img_dir: Path,
    output_lbl_dir: Path,
    multiplier: int = 3,
    target_classes: list = None,
):
    import albumentations as A

    output_img_dir.mkdir(parents=True, exist_ok=True)
    output_lbl_dir.mkdir(parents=True, exist_ok=True)

    aug_pipeline = get_augmentation_pipeline()
    image_files = list(input_img_dir.glob("*.jpg")) + list(input_img_dir.glob("*.png"))

    augmented = 0
    for img_path in image_files:
        label_path = input_lbl_dir / (img_path.stem + ".txt")
        if not label_path.exists():
            continue

        # Check if this image has target classes
        if target_classes:
            with open(label_path) as f:
                classes_in_image = [int(line.split()[0]) for line in f if line.strip()]
            if not any(c in target_classes for c in classes_in_image):
                continue

        img = cv2.imread(str(img_path))
        if img is None:
            continue

        for i in range(multiplier):
            augmented_img = aug_pipeline(image=img)["image"]
            new_name = f"{img_path.stem}_aug{i}"
            cv2.imwrite(str(output_img_dir / f"{new_name}.jpg"), augmented_img,
                       [cv2.IMWRITE_JPEG_QUALITY, 92])
            # Labels stay the same for geometric-invariant augmentations
            import shutil
            shutil.copy(label_path, output_lbl_dir / f"{new_name}.txt")
            augmented += 1

    print(f"Generated {augmented} augmented images from {len(image_files)} originals")
    return augmented


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Augment EcoVision AI training data")
    parser.add_argument("--input", required=True, help="Input images directory")
    parser.add_argument("--labels", required=True, help="Input labels directory")
    parser.add_argument("--output", default="dataset_augmented/images/train")
    parser.add_argument("--output-labels", default="dataset_augmented/labels/train")
    parser.add_argument("--multiplier", type=int, default=3, help="How many augmented copies per image")
    parser.add_argument("--target-classes", type=int, nargs="*",
                       help="Only augment images with these class IDs (for balancing)")
    args = parser.parse_args()

    augment_dataset(
        Path(args.input), Path(args.labels),
        Path(args.output), Path(args.output_labels),
        multiplier=args.multiplier,
        target_classes=args.target_classes,
    )
