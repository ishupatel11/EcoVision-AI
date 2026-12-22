#!/usr/bin/env python3
"""
EcoVision AI – YOLOv8 Training Script
Usage: python train.py --model yolov8m --epochs 100 --batch 16
"""
import argparse
import json
import shutil
from pathlib import Path
from datetime import datetime


def parse_args():
    parser = argparse.ArgumentParser(description="Train YOLOv8 for waste detection")
    parser.add_argument("--model", default="yolov8m", choices=["yolov8n", "yolov8s", "yolov8m", "yolov8l", "yolov8x"])
    parser.add_argument("--epochs", type=int, default=100)
    parser.add_argument("--batch", type=int, default=16)
    parser.add_argument("--imgsz", type=int, default=640)
    parser.add_argument("--data", default="model/config.yaml")
    parser.add_argument("--resume", action="store_true", help="Resume from last checkpoint")
    parser.add_argument("--device", default="0", help="CUDA device(s) or 'cpu'")
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--project", default="runs/train")
    parser.add_argument("--name", default="waste_detection")
    parser.add_argument("--pretrained", default=None, help="Path to pretrained .pt weights (overrides --model)")
    parser.add_argument("--export-onnx", action="store_true", help="Export to ONNX after training")
    parser.add_argument("--patience", type=int, default=20, help="Early stopping patience epochs")
    return parser.parse_args()


def train(args):
    from ultralytics import YOLO

    # Load model
    if args.pretrained:
        print(f"Loading pretrained weights from {args.pretrained}")
        model = YOLO(args.pretrained)
    else:
        model_file = f"{args.model}.pt"
        print(f"Loading transfer learning base: {model_file}")
        model = YOLO(model_file)  # Downloads if not cached

    # Training hyperparameters
    train_kwargs = dict(
        data=args.data,
        epochs=args.epochs,
        batch=args.batch,
        imgsz=args.imgsz,
        device=args.device,
        workers=args.workers,
        project=args.project,
        name=args.name,
        resume=args.resume,
        patience=args.patience,
        save=True,
        save_period=10,
        val=True,
        plots=True,
        verbose=True,
        # Augmentation
        mosaic=1.0,
        mixup=0.1,
        copy_paste=0.1,
        fliplr=0.5,
        flipud=0.0,
        degrees=5.0,
        translate=0.1,
        scale=0.5,
        hsv_h=0.015,
        hsv_s=0.7,
        hsv_v=0.4,
        # Optimizer
        optimizer="AdamW",
        lr0=0.001,
        lrf=0.01,
        momentum=0.937,
        weight_decay=0.0005,
        warmup_epochs=3,
        warmup_momentum=0.8,
        # Loss
        box=7.5,
        cls=0.5,
        dfl=1.5,
    )

    print(f"\nStarting training: {args.model} for {args.epochs} epochs on {args.data}")
    print(f"Output: {args.project}/{args.name}\n")

    results = model.train(**train_kwargs)

    # Save metrics
    metrics_path = Path(args.project) / args.name / "metrics.json"
    try:
        metrics = {
            "model": args.model,
            "epochs": args.epochs,
            "batch": args.batch,
            "imgsz": args.imgsz,
            "best_epoch": int(results.epoch) if hasattr(results, "epoch") else args.epochs,
            "map50": float(results.results_dict.get("metrics/mAP50(B)", 0)),
            "map50_95": float(results.results_dict.get("metrics/mAP50-95(B)", 0)),
            "precision": float(results.results_dict.get("metrics/precision(B)", 0)),
            "recall": float(results.results_dict.get("metrics/recall(B)", 0)),
            "training_date": datetime.now().isoformat(),
        }
        with open(metrics_path, "w") as f:
            json.dump(metrics, f, indent=2)
        print(f"\nMetrics saved to {metrics_path}")
        print(f"mAP50: {metrics['map50']:.4f} | mAP50-95: {metrics['map50_95']:.4f}")
        print(f"Precision: {metrics['precision']:.4f} | Recall: {metrics['recall']:.4f}")
    except Exception as e:
        print(f"Could not save metrics: {e}")

    # Copy best model to output
    best_model = Path(args.project) / args.name / "weights" / "best.pt"
    if best_model.exists():
        output_path = Path("model/waste_detection.pt")
        shutil.copy(best_model, output_path)
        print(f"\nBest model saved to {output_path}")

    # Export to ONNX
    if args.export_onnx:
        print("\nExporting to ONNX...")
        model.export(format="onnx", imgsz=args.imgsz, dynamic=True, simplify=True)
        print("ONNX export complete")

    return results


if __name__ == "__main__":
    args = parse_args()
    train(args)
