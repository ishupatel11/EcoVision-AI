#!/usr/bin/env python3
"""
EcoVision AI – Model Evaluation Script
Usage: python evaluate.py --model model/waste_detection.pt --data model/config.yaml
"""
import argparse
import json
from pathlib import Path


def parse_args():
    parser = argparse.ArgumentParser(description="Evaluate YOLOv8 waste detection model")
    parser.add_argument("--model", default="model/waste_detection.pt")
    parser.add_argument("--data", default="model/config.yaml")
    parser.add_argument("--imgsz", type=int, default=640)
    parser.add_argument("--batch", type=int, default=16)
    parser.add_argument("--device", default="0")
    parser.add_argument("--conf", type=float, default=0.45)
    parser.add_argument("--iou", type=float, default=0.6)
    parser.add_argument("--split", default="test", choices=["val", "test"])
    parser.add_argument("--output", default="runs/eval")
    return parser.parse_args()


def evaluate(args):
    from ultralytics import YOLO
    import numpy as np

    print(f"Loading model: {args.model}")
    model = YOLO(args.model)

    print(f"Running validation on {args.split} split...")
    metrics = model.val(
        data=args.data,
        imgsz=args.imgsz,
        batch=args.batch,
        device=args.device,
        conf=args.conf,
        iou=args.iou,
        split=args.split,
        save_json=True,
        plots=True,
        project=args.output,
        name="eval_results",
        verbose=True,
    )

    # Overall metrics
    map50 = float(metrics.box.map50)
    map50_95 = float(metrics.box.map)
    precision = float(metrics.box.mp)
    recall = float(metrics.box.mr)
    f1 = 2 * (precision * recall) / (precision + recall + 1e-9)

    # Per-class metrics
    class_names = model.names
    per_class = {}
    if hasattr(metrics.box, "ap_class_index"):
        for i, cls_idx in enumerate(metrics.box.ap_class_index):
            cls_name = class_names.get(int(cls_idx), f"class_{cls_idx}")
            per_class[cls_name] = {
                "ap50": float(metrics.box.ap50[i]) if i < len(metrics.box.ap50) else 0,
                "ap": float(metrics.box.ap[i]) if i < len(metrics.box.ap) else 0,
                "precision": float(metrics.box.p[i]) if i < len(metrics.box.p) else 0,
                "recall": float(metrics.box.r[i]) if i < len(metrics.box.r) else 0,
            }

    report = {
        "model_path": args.model,
        "data": args.data,
        "split": args.split,
        "overall": {
            "mAP50": round(map50, 4),
            "mAP50_95": round(map50_95, 4),
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1_score": round(f1, 4),
        },
        "per_class": per_class,
    }

    output_path = Path(args.output) / "eval_results" / "report.json"
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w") as f:
        json.dump(report, f, indent=2)

    print("\n" + "=" * 50)
    print("EVALUATION RESULTS")
    print("=" * 50)
    print(f"mAP50:      {map50:.4f} ({map50*100:.1f}%)")
    print(f"mAP50-95:   {map50_95:.4f} ({map50_95*100:.1f}%)")
    print(f"Precision:  {precision:.4f} ({precision*100:.1f}%)")
    print(f"Recall:     {recall:.4f} ({recall*100:.1f}%)")
    print(f"F1 Score:   {f1:.4f} ({f1*100:.1f}%)")
    print("\nPer-class mAP50:")
    for cls, vals in sorted(per_class.items(), key=lambda x: -x[1]["ap50"]):
        print(f"  {cls:<25} {vals['ap50']*100:.1f}%")
    print(f"\nFull report saved to {output_path}")

    return report


if __name__ == "__main__":
    args = parse_args()
    evaluate(args)
