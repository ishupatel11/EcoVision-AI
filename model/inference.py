#!/usr/bin/env python3
"""
EcoVision AI – Standalone Inference Script
Usage: python inference.py --source image.jpg
       python inference.py --source /path/to/folder
       python inference.py --source 0  (webcam)
"""
import argparse
from pathlib import Path


def parse_args():
    p = argparse.ArgumentParser()
    p.add_argument("--model", default="model/waste_detection.pt")
    p.add_argument("--source", required=True, help="Image, folder, video, or webcam (0)")
    p.add_argument("--conf", type=float, default=0.45)
    p.add_argument("--iou", type=float, default=0.45)
    p.add_argument("--imgsz", type=int, default=640)
    p.add_argument("--device", default="")
    p.add_argument("--save", action="store_true", default=True)
    p.add_argument("--output-dir", default="runs/detect")
    p.add_argument("--show", action="store_true")
    return p.parse_args()


def main():
    from ultralytics import YOLO
    args = parse_args()

    model = YOLO(args.model)
    results = model.predict(
        source=args.source,
        conf=args.conf,
        iou=args.iou,
        imgsz=args.imgsz,
        device=args.device,
        save=args.save,
        project=args.output_dir,
        show=args.show,
        stream=isinstance(args.source, str) and args.source.isdigit(),
    )

    for result in results:
        boxes = result.boxes
        if boxes is None or len(boxes) == 0:
            print(f"{result.path}: No detections")
            continue
        print(f"\n{result.path}:")
        for box in boxes:
            cls_id = int(box.cls[0])
            cls_name = model.names[cls_id]
            conf = float(box.conf[0])
            print(f"  {cls_name:<25} {conf*100:.1f}%  bbox={box.xyxy[0].tolist()}")


if __name__ == "__main__":
    main()
