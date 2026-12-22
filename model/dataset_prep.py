#!/usr/bin/env python3
"""
EcoVision AI – Dataset Preparation Script
Downloads, validates, and splits waste detection datasets.

Usage:
  python dataset_prep.py --source roboflow --api-key YOUR_KEY --workspace my-ws --project waste-det --version 1
  python dataset_prep.py --source local --input-dir /path/to/dataset
"""
import argparse
import os
import shutil
import random
import yaml
from pathlib import Path
from collections import Counter


WASTE_CLASSES = [
    "plastic_bottle", "paper", "cardboard", "glass", "metal",
    "food_waste", "organic_waste", "battery", "e_waste", "clothes",
    "wood", "rubber", "medicine_waste", "mask", "tetrapack",
    "can", "bottle_cap", "plastic_bag", "styrofoam", "electronic_component",
]

SPLIT_RATIOS = (0.70, 0.20, 0.10)  # train, val, test


def parse_args():
    p = argparse.ArgumentParser(description="EcoVision AI Dataset Preparation")
    p.add_argument("--source", choices=["roboflow", "local"], default="local")
    p.add_argument("--api-key", default="", help="Roboflow API key")
    p.add_argument("--workspace", default="", help="Roboflow workspace name")
    p.add_argument("--project", default="", help="Roboflow project name")
    p.add_argument("--version", type=int, default=1, help="Roboflow dataset version")
    p.add_argument("--input-dir", default="dataset_raw", help="Local dataset directory")
    p.add_argument("--output-dir", default="dataset", help="Output dataset directory")
    p.add_argument("--augment-underrepresented", action="store_true")
    return p.parse_args()


def download_from_roboflow(api_key: str, workspace: str, project: str, version: int, output: str):
    from roboflow import Roboflow
    rf = Roboflow(api_key=api_key)
    proj = rf.workspace(workspace).project(project)
    ds = proj.version(version)
    ds.download("yolov8", location=output)
    print(f"Dataset downloaded to {output}")


def validate_yolo_annotations(label_dir: Path, num_classes: int) -> list:
    issues = []
    for label_file in label_dir.glob("*.txt"):
        with open(label_file) as f:
            for line_num, line in enumerate(f, 1):
                line = line.strip()
                if not line:
                    continue
                parts = line.split()
                if len(parts) != 5:
                    issues.append(f"{label_file}:{line_num} – expected 5 values, got {len(parts)}")
                    continue
                cls_id = int(parts[0])
                if cls_id < 0 or cls_id >= num_classes:
                    issues.append(f"{label_file}:{line_num} – class_id {cls_id} out of range [0,{num_classes-1}]")
                coords = list(map(float, parts[1:]))
                for c in coords:
                    if not (0.0 <= c <= 1.0):
                        issues.append(f"{label_file}:{line_num} – coordinate {c} not in [0,1]")
    return issues


def split_dataset(input_dir: Path, output_dir: Path, ratios=(0.7, 0.2, 0.1)):
    image_dir = input_dir / "images"
    label_dir = input_dir / "labels"

    images = sorted(list(image_dir.glob("*.jpg")) + list(image_dir.glob("*.png")) + list(image_dir.glob("*.jpeg")))
    random.shuffle(images)

    n = len(images)
    n_train = int(n * ratios[0])
    n_val = int(n * ratios[1])

    splits = {
        "train": images[:n_train],
        "val": images[n_train:n_train + n_val],
        "test": images[n_train + n_val:],
    }

    for split, split_images in splits.items():
        img_out = output_dir / "images" / split
        lbl_out = output_dir / "labels" / split
        img_out.mkdir(parents=True, exist_ok=True)
        lbl_out.mkdir(parents=True, exist_ok=True)

        for img_path in split_images:
            shutil.copy(img_path, img_out / img_path.name)
            lbl_path = label_dir / (img_path.stem + ".txt")
            if lbl_path.exists():
                shutil.copy(lbl_path, lbl_out / lbl_path.name)

        print(f"{split}: {len(split_images)} images")

    return splits


def class_distribution(label_dir: Path) -> Counter:
    counter = Counter()
    for lf in label_dir.glob("*.txt"):
        with open(lf) as f:
            for line in f:
                line = line.strip()
                if line:
                    counter[int(line.split()[0])] += 1
    return counter


def print_stats(output_dir: Path):
    print("\n=== Dataset Statistics ===")
    for split in ["train", "val", "test"]:
        img_dir = output_dir / "images" / split
        lbl_dir = output_dir / "labels" / split
        if not img_dir.exists():
            continue
        n_img = len(list(img_dir.iterdir()))
        n_lbl = len(list(lbl_dir.iterdir())) if lbl_dir.exists() else 0
        dist = class_distribution(lbl_dir) if lbl_dir.exists() else Counter()
        print(f"\n{split.upper()}: {n_img} images, {n_lbl} labels")
        print("  Class distribution:")
        for cls_id, count in sorted(dist.items()):
            cls_name = WASTE_CLASSES[cls_id] if cls_id < len(WASTE_CLASSES) else f"class_{cls_id}"
            print(f"    {cls_name:<25} {count:>5} instances")


def main():
    args = parse_args()
    output_dir = Path(args.output_dir)

    if args.source == "roboflow":
        if not args.api_key:
            raise ValueError("--api-key required for Roboflow source")
        download_from_roboflow(args.api_key, args.workspace, args.project, args.version, "dataset_raw")
        input_dir = Path("dataset_raw")
    else:
        input_dir = Path(args.input_dir)
        if not input_dir.exists():
            raise FileNotFoundError(f"Input directory not found: {input_dir}")

    print(f"\nValidating annotations from {input_dir}...")
    for split in ["images", "."]:
        lbl_dir = input_dir / "labels"
        if lbl_dir.exists():
            issues = validate_yolo_annotations(lbl_dir, len(WASTE_CLASSES))
            if issues:
                print(f"⚠️  Found {len(issues)} annotation issues:")
                for issue in issues[:10]:
                    print(f"  {issue}")
            else:
                print("✅ All annotations valid")
            break

    print(f"\nSplitting dataset {SPLIT_RATIOS} -> {output_dir}")
    split_dataset(input_dir, output_dir, SPLIT_RATIOS)

    # Write config
    config = {
        "path": str(output_dir.absolute()),
        "train": "images/train",
        "val": "images/val",
        "test": "images/test",
        "nc": len(WASTE_CLASSES),
        "names": WASTE_CLASSES,
    }
    config_path = output_dir / "data.yaml"
    with open(config_path, "w") as f:
        yaml.dump(config, f, default_flow_style=False)
    print(f"\nDataset config written to {config_path}")

    print_stats(output_dir)
    print("\n✅ Dataset preparation complete!")
    print(f"Use: python train.py --data {config_path}")


if __name__ == "__main__":
    main()
