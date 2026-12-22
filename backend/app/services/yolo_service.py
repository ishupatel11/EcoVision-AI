import base64
import io
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

try:
    import cv2
except ImportError:
    cv2 = None  # type: ignore

try:
    import numpy as np
except ImportError:
    np = None  # type: ignore

from loguru import logger
from PIL import Image, ImageOps

from app.config import settings
from app.services.clip_service import clip_classifier

# Standard COCO-80 class names (fallback when a COCO-80 checkpoint has overwritten metadata)
COCO_80_NAMES: Dict[int, str] = {
    0: "person", 1: "bicycle", 2: "car", 3: "motorcycle", 4: "airplane",
    5: "bus", 6: "train", 7: "truck", 8: "boat", 9: "traffic light",
    10: "fire hydrant", 11: "stop sign", 12: "parking meter", 13: "bench", 14: "bird",
    15: "cat", 16: "dog", 17: "horse", 18: "sheep", 19: "cow",
    20: "elephant", 21: "bear", 22: "zebra", 23: "giraffe", 24: "backpack",
    25: "umbrella", 26: "handbag", 27: "tie", 28: "suitcase", 29: "frisbee",
    30: "skis", 31: "snowboard", 32: "sports ball", 33: "kite", 34: "baseball bat",
    35: "baseball glove", 36: "skateboard", 37: "surfboard", 38: "tennis racket", 39: "bottle",
    40: "wine glass", 41: "cup", 42: "fork", 43: "knife", 44: "spoon",
    45: "bowl", 46: "banana", 47: "apple", 48: "sandwich", 49: "orange",
    50: "broccoli", 51: "carrot", 52: "hot dog", 53: "pizza", 54: "donut",
    55: "cake", 56: "chair", 57: "couch", 58: "potted plant", 59: "bed",
    60: "dining table", 61: "toilet", 62: "tv", 63: "laptop", 64: "mouse",
    65: "remote", 66: "keyboard", 67: "cell phone", 68: "microwave", 69: "oven",
    70: "toaster", 71: "sink", 72: "refrigerator", 73: "book", 74: "clock",
    75: "vase", 76: "scissors", 77: "teddy bear", 78: "hair drier", 79: "toothbrush",
}

ALL_REQUESTED_CATEGORIES = [
    "plastic_bottle",
    "paper",
    "cardboard",
    "glass",
    "metal",
    "food_waste",
    "organic_waste",
    "battery",
    "e_waste",
    "electronic_component",
    "clothes",
    "wood",
    "rubber",
    "medicine_waste",
    "mask",
    "tetrapack",
    "can",
    "bottle_cap",
    "plastic_bag",
    "styrofoam",
]

WASTE_CATEGORIES: Dict[str, Dict[str, Any]] = {
    "plastic_bottle": {
        "display_name": "Plastic Bottle / Container",
        "is_recyclable": True,
        "color_code": "GREEN",
        "disposal_method": "Rinse, remove cap, flatten and place in blue dry-recycling bin.",
        "recycling_instructions": "Clean the bottle and remove loose labels if possible. Most municipalities accept PET (#1) and HDPE (#2) bottles.",
        "carbon_saved_kg_per_unit": 0.082,
        "estimated_value_inr": 1.5,
        "reuse_ideas": ["Plant pot", "Storage container", "Bird feeder"],
        "diy_ideas": ["Self-watering planter", "Pencil holder", "Mini greenhouse"],
        "environmental_impact": "Recycling plastic bottles reduces virgin petroleum use and landfill volume.",
        "recyclability_reason": "PET and HDPE containers are widely accepted by recycling facilities.",
    },
    "paper": {
        "display_name": "Paper / Book",
        "is_recyclable": True,
        "color_code": "GREEN",
        "disposal_method": "Keep dry. Place in paper recycling bin. Remove staples, spirals, and tape.",
        "recycling_instructions": "Bundle clean paper, books, or newspapers. Keep away from food or oil contamination.",
        "carbon_saved_kg_per_unit": 0.06,
        "estimated_value_inr": 8.0,
        "reuse_ideas": ["Draft printing", "Wrapping paper", "Donate readable books"],
        "diy_ideas": ["Handmade paper", "Seed paper", "Paper mache crafts"],
        "environmental_impact": "Recycling 1 tonne of paper saves roughly 17 trees and 26,000 litres of water.",
        "recyclability_reason": "Paper fibers can be recycled multiple times when kept clean and dry.",
    },
    "cardboard": {
        "display_name": "Cardboard Box",
        "is_recyclable": True,
        "color_code": "GREEN",
        "disposal_method": "Flatten boxes, keep dry, and place in cardboard recycling bin.",
        "recycling_instructions": "Remove tape, staples, and foam inserts. Do not recycle grease-soaked cardboard.",
        "carbon_saved_kg_per_unit": 0.12,
        "estimated_value_inr": 6.0,
        "reuse_ideas": ["Storage boxes", "Moving cartons", "Garden mulch"],
        "diy_ideas": ["Desk organizer", "Kids playhouse", "Cat scratcher"],
        "environmental_impact": "Corrugated cardboard is recyclable and biodegradable, reducing landfill mass.",
        "recyclability_reason": "Clean corrugated cardboard is among the most efficiently recycled packaging materials.",
    },
    "glass": {
        "display_name": "Glass Item / Container",
        "is_recyclable": True,
        "color_code": "GREEN",
        "disposal_method": "Rinse and place in glass recycling bin. Wrap broken glass safely before disposal.",
        "recycling_instructions": "Separate by color where supported. Do not mix heat-resistant Pyrex or window glass with container glass.",
        "carbon_saved_kg_per_unit": 0.305,
        "estimated_value_inr": 2.0,
        "reuse_ideas": ["Storage jars", "Vases", "Drinking glasses"],
        "diy_ideas": ["Candle holders", "Mosaic art", "Terrariums"],
        "environmental_impact": "Glass can be recycled repeatedly without degrading quality.",
        "recyclability_reason": "Container glass is fully recyclable into new bottles and jars.",
    },
    "metal": {
        "display_name": "Metal Item / Utensil",
        "is_recyclable": True,
        "color_code": "GREEN",
        "disposal_method": "Clean and place in metal recycling bin or take to a local scrap dealer.",
        "recycling_instructions": "Steel, stainless steel, copper, and aluminum are recyclable. Remove food residue.",
        "carbon_saved_kg_per_unit": 0.42,
        "estimated_value_inr": 35.0,
        "reuse_ideas": ["Reuse sturdy utensils", "Workshop storage tins", "Planters"],
        "diy_ideas": ["Metal art", "Tool organizer", "Kitchen rack"],
        "environmental_impact": "Recycling metal saves substantial mining and smelting energy.",
        "recyclability_reason": "Metals retain their structural properties across recycling cycles.",
    },
    "can": {
        "display_name": "Metal Can",
        "is_recyclable": True,
        "color_code": "GREEN",
        "disposal_method": "Rinse, crush if safe, and place in metal recycling bin.",
        "recycling_instructions": "Separate aluminum and steel cans if required by your recycler.",
        "carbon_saved_kg_per_unit": 0.38,
        "estimated_value_inr": 15.0,
        "reuse_ideas": ["Pen holder", "Herb planter", "Storage tin"],
        "diy_ideas": ["Lanterns", "Desk caddy"],
        "environmental_impact": "Recycling aluminum saves up to 95% energy vs primary production.",
        "recyclability_reason": "Aluminum and tin cans are high-value recyclable metals.",
    },
    "food_waste": {
        "display_name": "Food Waste",
        "is_recyclable": False,
        "color_code": "BLUE",
        "disposal_method": "Place in green/wet organic waste bin for composting or biogas.",
        "recycling_instructions": "Separate from plastics and wrappers. Keep in a covered compost bin.",
        "carbon_saved_kg_per_unit": 0.05,
        "estimated_value_inr": 0.0,
        "reuse_ideas": ["Home composting", "Biogas feedstock"],
        "diy_ideas": ["Vermicompost bin", "Bokashi composting"],
        "environmental_impact": "Composting diverts food scraps from landfills and cuts methane emissions.",
        "recyclability_reason": "Organic food waste is compostable rather than dry-recyclable.",
    },
    "organic_waste": {
        "display_name": "Organic Waste",
        "is_recyclable": False,
        "color_code": "BLUE",
        "disposal_method": "Place in green/organic waste bin for composting.",
        "recycling_instructions": "Keep free of synthetic bags, stickers, or plastics.",
        "carbon_saved_kg_per_unit": 0.03,
        "estimated_value_inr": 0.0,
        "reuse_ideas": ["Compost fertilizer", "Garden mulch"],
        "diy_ideas": ["Fruit-peel bio-enzyme cleaner", "Backyard compost pile"],
        "environmental_impact": "Composting organic waste returns nutrients to soil.",
        "recyclability_reason": "Biodegradable organic material should be composted.",
    },
    "battery": {
        "display_name": "Battery Cell",
        "is_recyclable": True,
        "color_code": "RED",
        "disposal_method": "HAZARDOUS: Do NOT put in household trash. Take to an authorized battery/e-waste drop-off.",
        "recycling_instructions": "Tape exposed terminals to prevent short circuits. Store in a dry, cool container until drop-off.",
        "carbon_saved_kg_per_unit": 0.5,
        "estimated_value_inr": 5.0,
        "reuse_ideas": ["Switch to rechargeable batteries where possible"],
        "diy_ideas": ["Do not dismantle damaged batteries"],
        "environmental_impact": "Prevents heavy metals and electrolytes from leaking into soil and water.",
        "recyclability_reason": "Lithium, nickel, and cobalt can be recovered at certified recycling plants.",
    },
    "e_waste": {
        "display_name": "Electronic Waste (E-Waste)",
        "is_recyclable": True,
        "color_code": "RED",
        "disposal_method": "HAZARDOUS: Take to an authorized e-waste recycler. Never burn or dump in regular bins.",
        "recycling_instructions": "Back up and wipe personal data from devices before recycling. Remove loose batteries if safe.",
        "carbon_saved_kg_per_unit": 2.0,
        "estimated_value_inr": 200.0,
        "reuse_ideas": ["Repair or refurbish", "Donate working electronics"],
        "diy_ideas": ["Reuse power adapters/cables safely", "Repurpose screens or enclosures"],
        "environmental_impact": "Recovering metals from e-waste reduces mining and prevents toxic leaching.",
        "recyclability_reason": "Electronics contain recoverable copper, aluminum, gold, and rare earth elements.",
    },
    "electronic_component": {
        "display_name": "Electronic Component / Device",
        "is_recyclable": True,
        "color_code": "RED",
        "disposal_method": "HAZARDOUS: Deliver to an authorized e-waste collection hub.",
        "recycling_instructions": "Keep components dry and intact. Do not crush, burn, or discard with general waste.",
        "carbon_saved_kg_per_unit": 1.2,
        "estimated_value_inr": 85.0,
        "reuse_ideas": ["Salvage working parts for repair or learning kits"],
        "diy_ideas": ["Electronics prototyping / educational display"],
        "environmental_impact": "Proper recovery prevents lead, mercury, and flame retardants from entering landfills.",
        "recyclability_reason": "Contains valuable metals and solder alloys recoverable via certified e-waste smelters.",
    },
    "clothes": {
        "display_name": "Clothes / Textiles",
        "is_recyclable": True,
        "color_code": "YELLOW",
        "disposal_method": "Donate wearable garments or send worn textiles to a fabric recycler.",
        "recycling_instructions": "Wash and dry textiles before donating or recycling.",
        "carbon_saved_kg_per_unit": 0.9,
        "estimated_value_inr": 30.0,
        "reuse_ideas": ["Donate", "Repair", "Use old cotton as cleaning rags"],
        "diy_ideas": ["Tote bag from old t-shirts", "Patchwork cushion"],
        "environmental_impact": "Extending clothing life cuts water and energy used in textile production.",
        "recyclability_reason": "Textiles can be reused, downcycled into insulation, or mechanically recycled.",
    },
    "wood": {
        "display_name": "Wood Scrap",
        "is_recyclable": True,
        "color_code": "YELLOW",
        "disposal_method": "Take untreated wood to a wood recycling or reuse yard.",
        "recycling_instructions": "Remove nails and screws. Separate painted/treated wood from clean lumber.",
        "carbon_saved_kg_per_unit": 0.4,
        "estimated_value_inr": 10.0,
        "reuse_ideas": ["Furniture repair", "Shelving", "Garden borders"],
        "diy_ideas": ["Pallet planter", "Small wooden crate"],
        "environmental_impact": "Reusing wood reduces deforestation and landfill decomposition.",
        "recyclability_reason": "Untreated wood can be reused or chipped into mulch and composite board.",
    },
    "rubber": {
        "display_name": "Rubber Waste",
        "is_recyclable": True,
        "color_code": "YELLOW",
        "disposal_method": "Send to an authorized rubber or tire recycling facility.",
        "recycling_instructions": "Never burn rubber. Keep clean of oils and solvents.",
        "carbon_saved_kg_per_unit": 0.5,
        "estimated_value_inr": 12.0,
        "reuse_ideas": ["Protective mats", "Shock pads"],
        "diy_ideas": ["Garden edging", "Planters"],
        "environmental_impact": "Recycling prevents toxic smoke from burning and long-term landfill persistence.",
        "recyclability_reason": "Rubber can be shredded and repurposed into mats, turf, and asphalt modifiers.",
    },
    "medicine_waste": {
        "display_name": "Medical / Biohazard Sharps Waste",
        "is_recyclable": False,
        "color_code": "RED",
        "disposal_method": "HAZARDOUS (BIOHAZARD): Place sharps in a puncture-proof sharps container and send to an authorized biomedical waste treatment facility.",
        "recycling_instructions": "Never put syringes, needles, bloody gauze, or expired medicines in regular trash or drains.",
        "carbon_saved_kg_per_unit": 0.0,
        "estimated_value_inr": 0.0,
        "reuse_ideas": ["Never reuse medical sharps or expired medicines"],
        "diy_ideas": ["Use official biomedical/pharmacy take-back containers only"],
        "environmental_impact": "Safe biomedical disposal prevents infection risk and pharmaceutical water contamination.",
        "recyclability_reason": "Requires certified biomedical autoclaving or high-temperature incineration.",
    },
    "hazardous_waste": {
        "display_name": "Hazardous Chemical / Lab Waste",
        "is_recyclable": False,
        "color_code": "RED",
        "disposal_method": "HAZARDOUS: Keep sealed in labeled chemical-safe containers. Do NOT pour down drains or mix chemicals. Contact an authorized hazardous waste handler.",
        "recycling_instructions": "Wear appropriate PPE (gloves, goggles). Store separately by compatibility (acid/base/solvent) for licensed collection.",
        "carbon_saved_kg_per_unit": 0.0,
        "estimated_value_inr": 0.0,
        "reuse_ideas": ["Never reuse contaminated chemical waste containers for food or drink"],
        "diy_ideas": ["Route strictly through licensed hazardous waste disposal (TSDF / PCB-authorized handler)"],
        "environmental_impact": "Prevents toxic groundwater contamination, fires, and severe chemical exposure.",
        "recyclability_reason": "Hazardous chemical and corrosive waste cannot enter municipal recycling streams.",
    },
    "mask": {
        "display_name": "Disposable Mask",
        "is_recyclable": False,
        "color_code": "RED",
        "disposal_method": "Seal inside a separate bag and dispose of in residual/sanitary waste.",
        "recycling_instructions": "Do not place disposable masks in dry recycling bins.",
        "carbon_saved_kg_per_unit": 0.0,
        "estimated_value_inr": 0.0,
        "reuse_ideas": ["Switch to washable cloth masks where appropriate"],
        "diy_ideas": ["Do not reuse single-use masks"],
        "environmental_impact": "Proper bagging reduces litter and wildlife entanglement.",
        "recyclability_reason": "Multi-layer polypropylene and bio-contamination risk prevent standard recycling.",
    },
    "tetrapack": {
        "display_name": "Tetra Pak / Beverage Carton",
        "is_recyclable": True,
        "color_code": "GREEN",
        "disposal_method": "Rinse, flatten, and drop in a carton-accepting recycling stream.",
        "recycling_instructions": "Check if your local recycler accepts multi-layer beverage cartons.",
        "carbon_saved_kg_per_unit": 0.07,
        "estimated_value_inr": 5.0,
        "reuse_ideas": ["Seed starter pots"],
        "diy_ideas": ["Small wallet", "Birdhouse"],
        "environmental_impact": "Recycling separates paperboard fibers from poly-aluminum layers.",
        "recyclability_reason": "Recyclable at specialized hydro-pulping facilities.",
    },
    "bottle_cap": {
        "display_name": "Plastic Bottle Cap",
        "is_recyclable": True,
        "color_code": "GREEN",
        "disposal_method": "Collect together or keep screwed onto rinsed bottle per local guidelines.",
        "recycling_instructions": "Usually PP (#5) or HDPE (#2). Loose caps may jam sorting machines.",
        "carbon_saved_kg_per_unit": 0.01,
        "estimated_value_inr": 0.5,
        "reuse_ideas": ["Craft projects", "Color sorting counters"],
        "diy_ideas": ["Mosaic art"],
        "environmental_impact": "Prevents small plastics from escaping into waterways.",
        "recyclability_reason": "PP/HDPE caps are recyclable when properly captured.",
    },
    "plastic_bag": {
        "display_name": "Plastic Bag / Film",
        "is_recyclable": True,
        "color_code": "YELLOW",
        "disposal_method": "Bundle clean dry bags and return to soft-plastic store drop-offs.",
        "recycling_instructions": "Avoid putting loose bags in curbside bins where they tangle equipment.",
        "carbon_saved_kg_per_unit": 0.03,
        "estimated_value_inr": 1.0,
        "reuse_ideas": ["Reuse as shopping bags", "Bin liners"],
        "diy_ideas": ["Plarn weaving"],
        "environmental_impact": "Reduces single-use plastic litter and marine pollution.",
        "recyclability_reason": "LDPE film is recyclable through specialized drop-off streams.",
    },
    "styrofoam": {
        "display_name": "Styrofoam / Polystyrene",
        "is_recyclable": False,
        "color_code": "RED",
        "disposal_method": "Place in general waste or locate a specialized EPS drop-off center.",
        "recycling_instructions": "Most curbside facilities do not accept expanded polystyrene.",
        "carbon_saved_kg_per_unit": 0.0,
        "estimated_value_inr": 0.0,
        "reuse_ideas": ["Reuse as protective packaging for shipping"],
        "diy_ideas": ["Break into clean pieces for package void fill"],
        "environmental_impact": "Minimizing EPS usage avoids long-lived microplastic pollution.",
        "recyclability_reason": "Low density and high transport cost limit standard recycling.",
    },
    "unknown": {
        "display_name": "No Recognized Waste Item Detected",
        "is_recyclable": False,
        "color_code": "YELLOW",
        "disposal_method": "Ensure the item is clearly visible, well-lit, and within a supported model category.",
        "recycling_instructions": "If scanning PCB/circuit boards, wires, batteries, or cardboard, a custom-trained waste YOLOv8 model is required.",
        "carbon_saved_kg_per_unit": 0.0,
        "estimated_value_inr": 0.0,
        "reuse_ideas": [],
        "diy_ideas": [],
        "environmental_impact": "No waste impact recorded because no supported waste item was detected.",
        "recyclability_reason": "No supported waste object was detected above the confidence threshold.",
    },
}

# Mapping from raw YOLO class names (COCO-80 OR custom waste names) to EcoVision WasteCategory
RAW_CLASS_TO_CATEGORY: Dict[str, str] = {
    # Custom 20 waste classes (used when a genuinely trained custom model is loaded)
    "plastic_bottle": "plastic_bottle",
    "plastic bottle": "plastic_bottle",
    "plastic": "plastic_bottle",
    "paper": "paper",
    "cardboard": "cardboard",
    "box": "cardboard",
    "carton": "cardboard",
    "glass": "glass",
    "metal": "metal",
    "can": "can",
    "tin can": "can",
    "aluminum can": "can",
    "aluminium can": "can",
    "food_waste": "food_waste",
    "food waste": "food_waste",
    "organic_waste": "organic_waste",
    "organic waste": "organic_waste",
    "organic": "organic_waste",
    "battery": "battery",
    "e_waste": "e_waste",
    "e-waste": "e_waste",
    "ewaste": "e_waste",
    "electronics": "e_waste",
    "pcb": "electronic_component",
    "circuit board": "electronic_component",
    "circuit_board": "electronic_component",
    "wire": "e_waste",
    "wires": "e_waste",
    "cable": "e_waste",
    "electronic_component": "electronic_component",
    "electronic component": "electronic_component",
    "clothes": "clothes",
    "textile": "clothes",
    "wood": "wood",
    "rubber": "rubber",
    "medicine_waste": "medicine_waste",
    "medicine": "medicine_waste",
    "mask": "mask",
    "tetrapack": "tetrapack",
    "tetra pack": "tetrapack",
    "bottle_cap": "bottle_cap",
    "bottle cap": "bottle_cap",
    "plastic_bag": "plastic_bag",
    "plastic bag": "plastic_bag",
    "styrofoam": "styrofoam",
    # Real COCO-80 classes that correspond to recyclable/waste/e-waste items
    "bottle": "plastic_bottle",
    "cup": "plastic_bottle",
    "bowl": "plastic_bottle",
    "toothbrush": "plastic_bottle",
    "wine glass": "glass",
    "vase": "glass",
    "book": "paper",
    "newspaper": "paper",
    "tissue": "paper",
    "fork": "metal",
    "knife": "metal",
    "spoon": "metal",
    "scissors": "metal",
    "banana": "organic_waste",
    "apple": "organic_waste",
    "orange": "organic_waste",
    "broccoli": "organic_waste",
    "carrot": "organic_waste",
    "sandwich": "food_waste",
    "hot dog": "food_waste",
    "pizza": "food_waste",
    "donut": "food_waste",
    "cake": "food_waste",
    "cell phone": "e_waste",
    "laptop": "e_waste",
    "mouse": "e_waste",
    "remote": "e_waste",
    "keyboard": "e_waste",
    "tv": "e_waste",
    "microwave": "e_waste",
    "oven": "e_waste",
    "toaster": "e_waste",
    "refrigerator": "e_waste",
    "hair drier": "e_waste",
    "clock": "electronic_component",
}


class WasteDetectionService:
    _instance = None
    _model = None
    _model_names: Dict[int, str] = {}
    _model_info: Dict[str, Any] = {}

    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def _resolve_model_path(self) -> Optional[Path]:
        candidates = [
            Path(settings.MODEL_PATH),
            Path("../model/best.pt"),
            Path("model/best.pt"),
            Path("../model/waste_detection.pt"),
            Path("model/waste_detection.pt"),
            Path("../yolov8n.pt"),
            Path("yolov8n.pt"),
        ]
        for path in candidates:
            if path.exists() and path.is_file():
                return path
        return None

    def load_model(self):
        if getattr(settings, "LIGHTWEIGHT_AI_MODE", False):
            logger.info("LIGHTWEIGHT_AI_MODE enabled — skipping local PyTorch/YOLOv8 load (using Vision API)")
            self._model = None
            self._model_names = {}
            self._model_info = {
                "loaded": False,
                "model_file": None,
                "model_type": "Cloud Vision API (Lightweight Mode)",
                "is_custom_trained": False,
                "supported_categories": list(ALL_REQUESTED_CATEGORIES),
                "missing_categories": [],
            }
            return None

        try:
            import matplotlib
            matplotlib.use("Agg")
            import matplotlib.font_manager as fm
            fm._get_macos_fonts = lambda: []
        except Exception:
            pass

        try:
            import torch
            from ultralytics import YOLO
        except ImportError as e:
            logger.warning(f"Local YOLO dependencies unavailable ({e}); running in Vision API fallback mode")
            self._model = None
            self._model_names = {}
            self._model_info = {
                "loaded": False,
                "model_file": None,
                "model_type": "Cloud Vision API (Fallback)",
                "is_custom_trained": False,
                "error": str(e),
            }
            return None

        model_path = self._resolve_model_path()
        if model_path is None:
            logger.error("No YOLO model file found at configured path or fallbacks!")
            self._model = None
            self._model_names = {}
            self._model_info = {
                "loaded": False,
                "model_file": None,
                "error": f"Model file not found at {settings.MODEL_PATH}",
            }
            return None

        logger.info(f"Loading YOLOv8 model from {model_path.resolve()}")
        try:
            ckpt = torch.load(str(model_path), map_location="cpu", weights_only=False)
            ckpt_epoch = ckpt.get("epoch", -1) if isinstance(ckpt, dict) else -1
            raw_model_obj = ckpt.get("model") if isinstance(ckpt, dict) else None
            head_nc = int(raw_model_obj.model[-1].nc) if raw_model_obj is not None and hasattr(raw_model_obj, "model") else None
            ckpt_names = dict(getattr(raw_model_obj, "names", {}) or {})
        except Exception as e:
            logger.error(f"Failed to inspect checkpoint metadata at {model_path}: {e}")
            raise RuntimeError(f"Invalid or corrupted YOLO model file '{model_path}': {e}")

        model = YOLO(str(model_path))
        actual_nc = int(head_nc if head_nc is not None else getattr(model.model, "nc", len(model.names)))
        loaded_names = {int(k): str(v) for k, v in (model.names or ckpt_names).items()}
        names_mismatch = actual_nc != len(loaded_names)

        names_repaired = False
        is_custom_trained = False

        if names_mismatch and actual_nc == 80:
            logger.warning(
                f"MODEL METADATA MISMATCH in '{model_path}': architecture head has nc={actual_nc} classes "
                f"but model.names only has {len(loaded_names)} entries (epoch={ckpt_epoch}). "
                f"This happens when pretrained COCO-80 yolov8n.pt weights have their label names overwritten without training. "
                f"Restoring true COCO-80 class names so real detections are NOT dropped or mislabeled."
            )
            self._model_names = dict(COCO_80_NAMES)
            names_repaired = True
            is_custom_trained = False
            model_type = "YOLOv8n (COCO-80 Pretrained — NOT custom waste-trained)"
            warning = (
                f"'{model_path.name}' contains untrained COCO-80 weights (nc=80, epoch={ckpt_epoch}) whose names dict "
                f"was overwritten with 20 waste labels without retraining. True COCO-80 names were restored so objects "
                f"like bottles, cups, phones, laptops, books, wine glasses, utensils, and food are detected accurately. "
                f"PCB boards, circuit boards, wires, batteries, cardboard boxes, and scrap metal require a genuinely trained custom waste model."
            )
        elif actual_nc == 80 and set(loaded_names.values()) == set(COCO_80_NAMES.values()):
            self._model_names = loaded_names
            is_custom_trained = False
            model_type = "YOLOv8n (COCO-80 Pretrained)"
            warning = (
                "Loaded pretrained COCO-80 YOLOv8n model. PCB boards, circuit boards, wires, batteries, "
                "cardboard, and dedicated waste classes require a custom-trained waste dataset model."
            )
        elif not names_mismatch and actual_nc > 0:
            self._model_names = loaded_names
            is_custom_trained = ckpt_epoch >= 0 or actual_nc != 80
            model_type = f"Custom YOLOv8 ({actual_nc} classes)"
            warning = None
        else:
            self._model_names = loaded_names
            is_custom_trained = False
            model_type = f"YOLOv8 (nc={actual_nc}, names={len(loaded_names)})"
            warning = f"Model head class count (nc={actual_nc}) does not match class names count ({len(loaded_names)})."

        # Determine genuinely supported vs missing waste categories from active class names
        supported_categories = sorted({
            self._map_class_to_category(name)
            for name in self._model_names.values()
            if self._map_class_to_category(name) is not None
        })
        missing_categories = [c for c in ALL_REQUESTED_CATEGORIES if c not in supported_categories]
        if not is_custom_trained and "e_waste" in supported_categories:
            # Note explicitly that e_waste only covers COCO electronics (phone/laptop/keyboard/mouse/remote/tv), not PCB/wires
            e_waste_note = "COCO e_waste only detects phones, laptops, keyboards, mice, remotes, TVs, and appliances — NOT bare PCB/circuit boards, wires, or loose electronic components."
        else:
            e_waste_note = None

        self._model = model
        self._model_info = {
            "loaded": True,
            "model_file": str(model_path),
            "model_type": model_type,
            "is_custom_trained": is_custom_trained,
            "head_nc": actual_nc,
            "original_names_count": len(loaded_names),
            "active_names_count": len(self._model_names),
            "names_mismatch_repaired": names_repaired,
            "trained_epoch": ckpt_epoch,
            "confidence_threshold": float(settings.CONFIDENCE_THRESHOLD),
            "iou_threshold": float(settings.IOU_THRESHOLD),
            "supported_categories": supported_categories,
            "missing_categories": missing_categories,
            "supported_raw_classes": sorted({
                name for name in self._model_names.values()
                if self._map_class_to_category(name) is not None
            }),
            "warning": warning,
            "e_waste_note": e_waste_note,
        }

        logger.info(
            f"YOLO model ready: type='{model_type}', nc={actual_nc}, active_names={len(self._model_names)}, "
            f"names_repaired={names_repaired}, supported_categories={supported_categories}"
        )
        return self._model

    def get_model(self):
        if self._model is None:
            self.load_model()
        return self._model

    def get_model_info(self) -> Dict[str, Any]:
        if not self._model_info:
            self.load_model()
        info = dict(self._model_info)
        clip_status = clip_classifier.get_status()
        info["clip_loaded"] = clip_status["loaded"]
        info["clip_model_id"] = clip_status["model_id"]
        if clip_status["loaded"]:
            info["model_type"] = "Hybrid YOLOv8n + CLIP Zero-Shot Waste Classifier"
            info["supported_categories"] = sorted(
                set(info.get("supported_categories", [])) | set(clip_status["categories"])
            )
            info["missing_categories"] = [
                c for c in ALL_REQUESTED_CATEGORIES if c not in info["supported_categories"]
            ]
            info["warning"] = None
            info["e_waste_note"] = (
                "CLIP zero-shot covers PCB/circuit boards, wires, medical/biohazard sharps, hazardous chemical waste, "
                "batteries, cardboard, plastic, glass, metal, paper, clothes, food, and organic waste. "
                "YOLOv8n provides bounding-box localization for COCO objects."
            )
        return info

    def _map_class_to_category(self, class_name: str) -> Optional[str]:
        if not class_name:
            return None
        normalized = class_name.lower().strip()
        if normalized in ("person", "man", "woman", "face", "body"):
            return None
        if normalized in RAW_CLASS_TO_CATEGORY:
            return RAW_CLASS_TO_CATEGORY[normalized]
        # Exact substring check only for custom waste keywords (avoid false matches on COCO words like "car" or "cat")
        if not self._model_info or self._model_info.get("is_custom_trained"):
            for key, category in RAW_CLASS_TO_CATEGORY.items():
                if key in normalized:
                    return category
        return None

    def _get_display_name(self, raw_class_name: str, category: str) -> str:
        meta = WASTE_CATEGORIES.get(category, WASTE_CATEGORIES["unknown"])
        if self._model_info.get("is_custom_trained"):
            return meta["display_name"]
        # For COCO-80, show the honest raw COCO class alongside the mapped category
        if raw_class_name:
            pretty = raw_class_name.replace("_", " ").title()
            short_cat = category.replace("_", " ").title()
            if category == "e_waste":
                short_cat = "E-Waste"
            return f"{pretty} ({short_cat})"
        return meta["display_name"]

    def _image_bytes_to_numpy(self, image_bytes: bytes) -> Any:
        if cv2 is None or np is None:
            raise RuntimeError("OpenCV/NumPy unavailable in lightweight mode")
        # Use PIL with EXIF orientation fix first for phone photos, fallback to OpenCV
        try:
            pil_img = Image.open(io.BytesIO(image_bytes))
            pil_img = ImageOps.exif_transpose(pil_img)
            pil_img = pil_img.convert("RGB")
            return cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)
        except Exception:
            nparr = np.frombuffer(image_bytes, np.uint8)
            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            if img is None:
                raise ValueError("Unable to decode image bytes")
            return img

    def _run_yolo_pass(self, img: Any, imgsz: int = 640) -> Dict[str, Any]:
        model = self.get_model()
        if model is None:
            raise RuntimeError("YOLO model is not loaded")

        h, w = img.shape[:2]
        conf_thresh = float(settings.CONFIDENCE_THRESHOLD)
        diagnostic_conf = min(0.10, conf_thresh)

        results = model.predict(
            source=img,
            conf=diagnostic_conf,
            iou=float(settings.IOU_THRESHOLD),
            imgsz=imgsz,
            max_det=int(getattr(settings, "MAX_DETECTIONS", 300)),
            verbose=False,
        )

        accepted_boxes: List[Dict[str, Any]] = []
        low_conf_candidates: List[Dict[str, Any]] = []
        ignored_objects: List[Dict[str, Any]] = []
        raw_detections: List[Dict[str, Any]] = []

        for result in results:
            if result.boxes is None:
                continue
            for box in result.boxes:
                x1, y1, x2, y2 = box.xyxy[0].tolist()
                conf = float(box.conf[0])
                cls_id = int(box.cls[0])
                raw_class = self._model_names.get(cls_id, f"class_{cls_id}")
                category = self._map_class_to_category(raw_class)

                raw_detections.append({
                    "class_id": cls_id,
                    "raw_class_name": raw_class,
                    "mapped_category": category,
                    "confidence": round(conf, 4),
                    "x1_norm": round(max(0.0, min(1.0, x1 / w)), 4),
                    "y1_norm": round(max(0.0, min(1.0, y1 / h)), 4),
                    "x2_norm": round(max(0.0, min(1.0, x2 / w)), 4),
                    "y2_norm": round(max(0.0, min(1.0, y2 / h)), 4),
                })

                if category is None:
                    if conf >= conf_thresh:
                        ignored_objects.append({"raw_class_name": raw_class, "confidence": round(conf, 4)})
                    continue

                meta = WASTE_CATEGORIES.get(category, WASTE_CATEGORIES["unknown"])
                display_name = self._get_display_name(raw_class, category)
                box_data = {
                    "x1": round(max(0.0, min(1.0, x1 / w)), 4),
                    "y1": round(max(0.0, min(1.0, y1 / h)), 4),
                    "x2": round(max(0.0, min(1.0, x2 / w)), 4),
                    "y2": round(max(0.0, min(1.0, y2 / h)), 4),
                    "x1_norm": round(max(0.0, min(1.0, x1 / w)), 4),
                    "y1_norm": round(max(0.0, min(1.0, y1 / h)), 4),
                    "x2_norm": round(max(0.0, min(1.0, x2 / w)), 4),
                    "y2_norm": round(max(0.0, min(1.0, y2 / h)), 4),
                    "x1_px": int(max(0, x1)),
                    "y1_px": int(max(0, y1)),
                    "x2_px": int(min(w, x2)),
                    "y2_px": int(min(h, y2)),
                    "class_id": cls_id,
                    "class_name": raw_class,
                    "raw_class_name": raw_class,
                    "category": category,
                    "confidence": round(conf, 4),
                    "color_code": meta["color_code"],
                    "is_recyclable": meta["is_recyclable"],
                    "display_name": display_name,
                }

                if conf >= conf_thresh:
                    accepted_boxes.append(box_data)
                else:
                    low_conf_candidates.append(box_data)

        accepted_boxes.sort(key=lambda b: b["confidence"], reverse=True)
        low_conf_candidates.sort(key=lambda b: b["confidence"], reverse=True)
        ignored_objects.sort(key=lambda b: b["confidence"], reverse=True)

        no_det_reason = None
        no_det_message = None
        if not accepted_boxes:
            if low_conf_candidates:
                top = low_conf_candidates[0]
                no_det_reason = "confidence_too_low"
                no_det_message = (
                    f"Possible '{top['raw_class_name']}' seen at {top['confidence'] * 100:.1f}% confidence, "
                    f"which is below the {conf_thresh * 100:.0f}% threshold. Move the item closer with better lighting."
                )
            elif ignored_objects:
                seen = ", ".join(sorted({f"{o['raw_class_name']} ({o['confidence'] * 100:.0f}%)" for o in ignored_objects[:3]}))
                no_det_reason = "unrecognized_category"
                if not self._model_info.get("is_custom_trained"):
                    no_det_message = (
                        f"Only non-waste object(s) detected: {seen}. The active model is pretrained COCO-80 "
                        f"(not custom-trained on waste). Bare PCB/circuit boards, wires, batteries, cardboard, and scrap metal "
                        f"are not in COCO-80 and require custom training."
                    )
                else:
                    no_det_message = f"Only non-waste object(s) detected: {seen}. Place a supported waste item clearly inside the frame."
            else:
                no_det_reason = "no_object_in_frame"
                if not self._model_info.get("is_custom_trained"):
                    no_det_message = (
                        "No supported object detected in frame. Move closer with good lighting. "
                        "Note: the active COCO-80 model cannot recognize bare PCB/circuit boards, wires, batteries, cardboard, or scrap metal."
                    )
                else:
                    no_det_message = "No waste item detected in frame. Hold the object clearly inside the camera frame with good lighting."

        return {
            "accepted_boxes": accepted_boxes,
            "low_conf_candidates": low_conf_candidates,
            "ignored_objects": ignored_objects,
            "raw_detections": raw_detections,
            "no_detection_reason": no_det_reason,
            "no_detection_message": no_det_message,
            "image_size": {"width": w, "height": h},
        }

    def detect_video_frame(self, image_bytes: bytes) -> Dict[str, Any]:
        start = time.perf_counter()
        if not image_bytes:
            return {
                "detections": [],
                "no_detection_reason": "empty_frame",
                "no_detection_message": "Received empty video frame.",
                "processing_time_ms": 0.0,
                "model_info": self.get_model_info(),
            }

        img = self._image_bytes_to_numpy(image_bytes)
        scan = self._run_yolo_pass(img, imgsz=640)
        detections = list(scan["accepted_boxes"])
        reason = scan["no_detection_reason"]
        message = scan["no_detection_message"]

        # When YOLO finds no accepted box (or only low-conf), run fast CLIP classification
        if (not detections or detections[0]["confidence"] < 0.70) and clip_classifier.is_loaded:
            try:
                pil_img = Image.fromarray(cv2.cvtColor(img, cv2.COLOR_BGR2RGB))
                clip_res = clip_classifier.classify_pil(pil_img, top_k=2)
                clip_cat = clip_res.get("category", "unknown")
                clip_conf = float(clip_res.get("confidence", 0.0))
                if clip_cat != "unknown" and clip_conf >= 0.45:
                    meta = WASTE_CATEGORIES.get(clip_cat, WASTE_CATEGORIES["unknown"])
                    detections = [{
                        "x1": 0.05, "y1": 0.05, "x2": 0.95, "y2": 0.95,
                        "x1_norm": 0.05, "y1_norm": 0.05, "x2_norm": 0.95, "y2_norm": 0.95,
                        "class_name": clip_res["display_name"],
                        "raw_class_name": clip_res["display_name"],
                        "category": clip_cat,
                        "confidence": round(clip_conf, 4),
                        "color_code": meta["color_code"],
                        "is_recyclable": meta["is_recyclable"],
                        "display_name": clip_res["display_name"],
                    }]
                    reason = None
                    message = None
            except Exception:
                pass

        elapsed_ms = round((time.perf_counter() - start) * 1000, 2)

        return {
            "detections": detections,
            "raw_candidates_count": len(scan["raw_detections"]),
            "ignored_objects": scan["ignored_objects"][:3],
            "no_detection_reason": reason,
            "no_detection_message": message,
            "processing_time_ms": elapsed_ms,
            "model_info": self.get_model_info(),
        }

    def detect_image(self, image_bytes: bytes) -> Dict[str, Any]:
        start = time.perf_counter()
        img = self._image_bytes_to_numpy(image_bytes)
        scan = self._run_yolo_pass(img, imgsz=640)

        # Semantic zero-shot classification using local CLIP vision-language model
        clip_res: Dict[str, Any] = {"available": False}
        try:
            pil_img = Image.fromarray(cv2.cvtColor(img, cv2.COLOR_BGR2RGB))
            clip_res = clip_classifier.classify_pil(pil_img, top_k=3)
        except Exception as e:
            logger.warning(f"CLIP classification failed during detect_image: {e}")

        elapsed_ms = round((time.perf_counter() - start) * 1000, 2)
        accepted = scan["accepted_boxes"]
        best_yolo = accepted[0] if accepted else None

        CLIP_SPECIALIZED = {
            "electronic_component", "medicine_waste", "hazardous_waste",
            "battery", "cardboard", "mask", "styrofoam",
            "clothes", "wood", "rubber", "plastic_bag",
        }

        chosen_source = None
        chosen_cat = "unknown"
        chosen_name = ""
        chosen_conf = 0.0
        chosen_boxes: List[Dict[str, Any]] = []
        raw_class_label = ""

        clip_ok = bool(clip_res.get("available"))
        clip_cat = clip_res.get("category", "unknown") if clip_ok else "unknown"
        clip_conf = float(clip_res.get("confidence", 0.0)) if clip_ok else 0.0
        clip_name = clip_res.get("display_name", "") if clip_ok else ""

        # Multi-object YOLO evidence: e.g. a pile of 3+ plastic bottles/cups/containers
        # even when individual cluttered items sit between 0.12 and 0.25 confidence.
        raw_plastic_hits = [
            d for d in scan["raw_detections"]
            if d.get("mapped_category") == "plastic_bottle" and d.get("confidence", 0) >= 0.12
        ]
        clip_top = clip_res.get("top_predictions", []) if clip_ok else []
        clip_plastic_prob = next((p["confidence"] for p in clip_top if p["category"] == "plastic_bottle"), 0.0)

        # Priority 1: Specialized/hazardous waste (PCB, medical sharps, chemical lab, battery, cardboard, etc.)
        # Prevents COCO-80 from mislabeling e.g. PCBs as 'book', syringes as 'cup', or chemical flasks as 'plastic_bottle'.
        if clip_ok and clip_cat in CLIP_SPECIALIZED and clip_conf >= 0.40:
            chosen_source = "clip"
            chosen_cat = clip_cat
            chosen_name = clip_name
            chosen_conf = clip_conf
            raw_class_label = clip_name
            meta = WASTE_CATEGORIES.get(chosen_cat, WASTE_CATEGORIES["unknown"])
            h, w = img.shape[:2]
            chosen_boxes = [{
                "x1": 0.03, "y1": 0.03, "x2": 0.97, "y2": 0.97,
                "x1_norm": 0.03, "y1_norm": 0.03, "x2_norm": 0.97, "y2_norm": 0.97,
                "x1_px": int(0.03 * w), "y1_px": int(0.03 * h),
                "x2_px": int(0.97 * w), "y2_px": int(0.97 * h),
                "class_name": clip_name,
                "raw_class_name": clip_name,
                "category": chosen_cat,
                "confidence": round(clip_conf, 4),
                "color_code": meta["color_code"],
                "is_recyclable": meta["is_recyclable"],
                "display_name": clip_name,
            }]
        # Priority 1b: Mixed plastic bottle/container pile corroborated by BOTH YOLO (3+ boxes) and CLIP
        elif len(raw_plastic_hits) >= 3 and clip_plastic_prob >= 0.15:
            chosen_source = "hybrid_yolo_clip"
            chosen_cat = "plastic_bottle"
            chosen_name = f"Plastic Bottles & Mixed Containers ({len(raw_plastic_hits)} detected)"
            chosen_conf = max(clip_plastic_prob, max(d["confidence"] for d in raw_plastic_hits))
            raw_class_label = "plastic_bottle"
            meta = WASTE_CATEGORIES["plastic_bottle"]
            h, w = img.shape[:2]
            chosen_boxes = [
                {
                    "x1": d["x1_norm"], "y1": d["y1_norm"], "x2": d["x2_norm"], "y2": d["y2_norm"],
                    "x1_norm": d["x1_norm"], "y1_norm": d["y1_norm"], "x2_norm": d["x2_norm"], "y2_norm": d["y2_norm"],
                    "x1_px": int(d["x1_norm"] * w), "y1_px": int(d["y1_norm"] * h),
                    "x2_px": int(d["x2_norm"] * w), "y2_px": int(d["y2_norm"] * h),
                    "class_name": d["raw_class_name"],
                    "raw_class_name": d["raw_class_name"],
                    "category": "plastic_bottle",
                    "confidence": d["confidence"],
                    "color_code": meta["color_code"],
                    "is_recyclable": meta["is_recyclable"],
                    "display_name": f"{d['raw_class_name'].title()} (Plastic)",
                }
                for d in sorted(raw_plastic_hits, key=lambda x: x["confidence"], reverse=True)[:8]
            ]
        # Priority 2: High-confidence YOLO object detection (exact bounding box localization)
        elif best_yolo is not None and best_yolo["confidence"] >= 0.70:
            chosen_source = "yolo"
            chosen_cat = best_yolo["category"]
            chosen_name = best_yolo["display_name"]
            chosen_conf = best_yolo["confidence"]
            chosen_boxes = accepted
            raw_class_label = best_yolo.get("raw_class_name", "")
        # Priority 3: Confident general CLIP waste classification (plastic bottle, glass, metal, paper, food, etc.)
        elif clip_ok and clip_cat != "unknown" and clip_conf >= 0.45:
            chosen_source = "clip"
            chosen_cat = clip_cat
            chosen_name = clip_name
            chosen_conf = clip_conf
            raw_class_label = clip_name
            meta = WASTE_CATEGORIES.get(chosen_cat, WASTE_CATEGORIES["unknown"])
            h, w = img.shape[:2]
            # Reuse matching YOLO box if one exists for the same category, else frame the classified scene
            matching_boxes = [b for b in accepted if b["category"] == chosen_cat]
            if matching_boxes:
                chosen_boxes = matching_boxes
            else:
                chosen_boxes = [{
                    "x1": 0.05, "y1": 0.05, "x2": 0.95, "y2": 0.95,
                    "x1_norm": 0.05, "y1_norm": 0.05, "x2_norm": 0.95, "y2_norm": 0.95,
                    "x1_px": int(0.05 * w), "y1_px": int(0.05 * h),
                    "x2_px": int(0.95 * w), "y2_px": int(0.95 * h),
                    "class_name": clip_name,
                    "raw_class_name": clip_name,
                    "category": chosen_cat,
                    "confidence": round(clip_conf, 4),
                    "color_code": meta["color_code"],
                    "is_recyclable": meta["is_recyclable"],
                    "display_name": clip_name,
                }]
        # Priority 4: Remaining YOLO detection above threshold (unless CLIP says it's blank/person)
        elif best_yolo is not None and not (clip_ok and clip_cat == "unknown" and clip_conf >= 0.60):
            chosen_source = "yolo"
            chosen_cat = best_yolo["category"]
            chosen_name = best_yolo["display_name"]
            chosen_conf = best_yolo["confidence"]
            chosen_boxes = accepted
            raw_class_label = best_yolo.get("raw_class_name", "")

        if chosen_source is None or chosen_cat == "unknown":
            meta = WASTE_CATEGORIES["unknown"]
            msg = scan["no_detection_message"]
            reason = scan["no_detection_reason"]
            if clip_ok and clip_cat == "unknown":
                reason = "no_object_in_frame"
                msg = f"No waste item detected ({clip_name}: {clip_conf * 100:.1f}%). Please place a clear waste item in the frame."
            return {
                "detected": False,
                "object_name": meta["display_name"],
                "waste_category": "unknown",
                "confidence_score": 0.0,
                "color_code": meta["color_code"],
                "is_recyclable": False,
                "recyclability_reason": msg,
                "disposal_method": meta["disposal_method"],
                "recycling_instructions": meta["recycling_instructions"],
                "bounding_boxes": [],
                "raw_detections": scan["raw_detections"],
                "clip_predictions": clip_res.get("top_predictions", []),
                "annotated_image_b64": None,
                "xai_explanation": {
                    "reasoning": msg,
                    "feature_importance": [],
                    "possible_mistakes": [],
                    "heatmap_b64": "",
                },
                "circular_economy": self.get_circular_economy_info("unknown"),
                "carbon_saved": 0.0,
                "estimated_value": 0.0,
                "no_detection_reason": reason,
                "no_detection_message": msg,
                "processing_time_ms": elapsed_ms,
                "model_info": self.get_model_info(),
            }

        meta = WASTE_CATEGORIES.get(chosen_cat, WASTE_CATEGORIES["unknown"])
        annotated_img = self._draw_bounding_boxes(img.copy(), chosen_boxes)
        _, buffer = cv2.imencode(".jpg", annotated_img, [cv2.IMWRITE_JPEG_QUALITY, 88])
        annotated_b64 = base64.b64encode(buffer).decode("utf-8")

        best_for_xai = {
            "x1": chosen_boxes[0]["x1"],
            "y1": chosen_boxes[0]["y1"],
            "x2": chosen_boxes[0]["x2"],
            "y2": chosen_boxes[0]["y2"],
            "raw_class_name": raw_class_label,
            "category": chosen_cat,
            "confidence": chosen_conf,
        }
        xai = self._generate_xai_explanation(img, best_for_xai, chosen_boxes)
        if chosen_source in ("clip", "hybrid_yolo_clip") and clip_ok:
            top_list = ", ".join(
                f"{p['display_name']} ({p['confidence'] * 100:.1f}%)"
                for p in clip_res.get("top_predictions", [])[:3]
            )
            if chosen_source == "hybrid_yolo_clip":
                xai["reasoning"] = (
                    f"Hybrid YOLOv8 + CLIP corroborated {len(chosen_boxes)} plastic bottle/container regions "
                    f"in this mixed recycling pile. Other CLIP signals: {top_list}."
                )
            else:
                xai["reasoning"] = (
                    f"CLIP zero-shot vision-language model classified this image as '{chosen_name}' "
                    f"with {chosen_conf * 100:.1f}% confidence. Top candidates: {top_list}."
                )
            xai["possible_mistakes"] = [
                f"{p['display_name']} ({p['confidence'] * 100:.0f}%)"
                for p in clip_res.get("top_predictions", [])
                if p["category"] != chosen_cat and p["confidence"] >= 0.05
            ][:3]

        return {
            "detected": True,
            "detection_source": chosen_source,
            "object_name": chosen_name,
            "raw_class_name": raw_class_label,
            "waste_category": chosen_cat,
            "confidence_score": round(chosen_conf, 4),
            "color_code": meta["color_code"],
            "is_recyclable": meta["is_recyclable"],
            "recyclability_reason": meta["recyclability_reason"],
            "disposal_method": meta["disposal_method"],
            "recycling_instructions": meta["recycling_instructions"],
            "bounding_boxes": chosen_boxes,
            "raw_detections": scan["raw_detections"],
            "clip_predictions": clip_res.get("top_predictions", []),
            "annotated_image_b64": annotated_b64,
            "xai_explanation": xai,
            "circular_economy": self.get_circular_economy_info(chosen_cat),
            "carbon_saved": meta["carbon_saved_kg_per_unit"],
            "estimated_value": meta["estimated_value_inr"],
            "no_detection_reason": None,
            "no_detection_message": None,
            "processing_time_ms": elapsed_ms,
            "model_info": self.get_model_info(),
        }

    def _draw_bounding_boxes(self, img: Any, boxes: List[Dict[str, Any]]) -> Any:
        color_map = {
            "GREEN": (34, 197, 94),   # RGB green -> BGR
            "YELLOW": (0, 200, 234),
            "RED": (68, 68, 239),
            "BLUE": (246, 130, 59),
        }
        h, w = img.shape[:2]
        for box in boxes:
            x1 = int(box["x1"] * w)
            y1 = int(box["y1"] * h)
            x2 = int(box["x2"] * w)
            y2 = int(box["y2"] * h)
            color = color_map.get(box.get("color_code", "GREEN"), (34, 197, 94))
            cv2.rectangle(img, (x1, y1), (x2, y2), color, 2)
            label = f"{box['display_name']} {box['confidence'] * 100:.1f}%"
            font_scale = 0.55
            thickness = 2
            (text_w, text_h), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, font_scale, thickness)
            top = max(text_h + 10, y1)
            cv2.rectangle(img, (x1, top - text_h - 10), (min(w, x1 + text_w + 8), top), color, -1)
            cv2.putText(img, label, (x1 + 4, top - 5), cv2.FONT_HERSHEY_SIMPLEX, font_scale, (255, 255, 255), 1, cv2.LINE_AA)
        return img

    def _generate_xai_explanation(self, img: Any, best_detection: Dict[str, Any], all_boxes: List[Dict[str, Any]]) -> Dict[str, Any]:
        h, w = img.shape[:2]
        x1 = int(best_detection.get("x1", 0) * w)
        y1 = int(best_detection.get("y1", 0) * h)
        x2 = int(best_detection.get("x2", 1) * w)
        y2 = int(best_detection.get("y2", 1) * h)

        roi = img[max(0, y1):min(h, y2), max(0, x1):min(w, x2)]
        heatmap_b64 = ""
        if roi.size > 0:
            gray = cv2.cvtColor(roi, cv2.COLOR_BGR2GRAY)
            grad_x = cv2.Sobel(gray, cv2.CV_64F, 1, 0, ksize=3)
            grad_y = cv2.Sobel(gray, cv2.CV_64F, 0, 1, ksize=3)
            magnitude = cv2.magnitude(grad_x, grad_y)
            norm = cv2.normalize(magnitude, None, 0, 255, cv2.NORM_MINMAX, cv2.CV_8U)
            heatmap = cv2.applyColorMap(norm, cv2.COLORMAP_JET)
            heatmap_resized = cv2.resize(heatmap, (200, 200))
            _, buf = cv2.imencode(".jpg", heatmap_resized)
            heatmap_b64 = base64.b64encode(buf).decode("utf-8")

        raw_cls = best_detection.get("raw_class_name", "")
        conf = best_detection.get("confidence", 0.0)
        model_type = self._model_info.get("model_type", "YOLOv8")
        other_labels = [b["display_name"] for b in all_boxes[1:4]]

        reasoning = (
            f"{model_type} detected raw class '{raw_cls}' mapped to category '{best_detection['category']}' "
            f"with measured confidence {conf * 100:.1f}%. "
            f"The edge map below visualizes high-gradient visual contours inside the predicted bounding box."
        )

        return {
            "reasoning": reasoning,
            "feature_importance": [],
            "possible_mistakes": other_labels,
            "heatmap_b64": heatmap_b64,
        }

    def get_circular_economy_info(self, category: str) -> Dict[str, Any]:
        lookup_cat = "unknown" if category == "none" else category
        meta = WASTE_CATEGORIES.get(lookup_cat, WASTE_CATEGORIES["unknown"])
        reuse_val = meta.get("reuse_ideas", [])
        reuse_list = reuse_val if isinstance(reuse_val, list) else [str(reuse_val)]
        diy_val = meta.get("diy_ideas", [])
        diy_list = diy_val if isinstance(diy_val, list) else [str(diy_val)]
        carbon_val = float(meta.get("carbon_saved_kg_per_unit", 0.0))

        return {
            "category": category,
            "display_name": meta.get("display_name", category.replace("_", " ").title()),
            "recycle_how": meta.get("disposal_method") or meta.get("recycling_instructions") or "Place in appropriate recycling stream.",
            "is_recyclable": meta.get("is_recyclable", False),
            "color_code": meta.get("color_code", "YELLOW"),
            "disposal_method": meta.get("disposal_method", "Recycle appropriately"),
            "recycling_instructions": meta.get("recycling_instructions", ""),
            "carbon_saved_ton": carbon_val,
            "carbon_saved_kg": carbon_val,
            "estimated_value_inr": float(meta.get("estimated_value_inr", 0.0)),
            "reuse_ideas": reuse_list,
            "diy_ideas": diy_list,
            "environmental_impact": meta.get("environmental_impact", ""),
            "recyclability_reason": meta.get("recyclability_reason", ""),
        }

    def calculate_green_points(self, waste_category: str, confidence_score: float) -> int:
        if waste_category in ("none", "unknown", "") or confidence_score <= 0:
            return 0
        meta = WASTE_CATEGORIES.get(waste_category, WASTE_CATEGORIES["unknown"])
        base_points = getattr(settings, "BASE_POINTS_PER_DETECTION", 10)
        if meta.get("is_recyclable", False):
            base_points += getattr(settings, "RECYCLABLE_BONUS_POINTS", 15)
        if meta.get("color_code") == "RED":
            base_points += getattr(settings, "HAZARDOUS_CORRECT_POINTS", 20)
        return int(base_points * min(1.5, max(0.5, confidence_score)))


yolo_service = WasteDetectionService.get_instance()
