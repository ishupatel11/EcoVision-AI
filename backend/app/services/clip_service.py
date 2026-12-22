import io
import time
from typing import Any, Dict, List, Optional, Tuple

from loguru import logger
from PIL import Image, ImageOps

MODEL_ID = "openai/clip-vit-base-patch32"

# (waste_category, display_name, text_prompt)
# Every category is a genuine semantic label evaluated by CLIP vision-language embeddings.
CLIP_CANDIDATES: List[Tuple[str, str, str]] = [
    (
        "electronic_component",
        "PCB / Circuit Board (E-Waste)",
        "a photo of green printed circuit boards, PCB, motherboards, resistors, capacitors, microchips, and wires electronic waste",
    ),
    (
        "e_waste",
        "Electronic Waste / Device",
        "a photo of discarded electronic devices, laptop, smartphone, keyboard, mouse, cables, chargers, or appliances",
    ),
    (
        "medicine_waste",
        "Medical / Biohazard Sharps Waste",
        "a photo of medical waste, syringes, hypodermic needles, bloody gauze, medicine blister packs, pills, inhaler, or clinical sharps",
    ),
    (
        "hazardous_waste",
        "Hazardous Chemical / Lab Waste",
        "a photo of hazardous chemical laboratory waste, biohazard warning bin, corrosive acid containers, chemical flasks, or toxic liquid spill",
    ),
    (
        "battery",
        "Battery Cell (Hazardous)",
        "a photo of used AA AAA batteries, lithium ion battery pack, button cells, or damaged batteries",
    ),
    (
        "plastic_bottle",
        "Plastic Bottles & Containers",
        "a photo of plastic water bottles, milk jugs, detergent jugs, plastic cups, PET containers, or a pile of mixed plastic recycling waste",
    ),
    (
        "plastic_bag",
        "Plastic Bag / Film",
        "a photo of crumpled plastic shopping bags, polythene wrapper, or thin plastic film",
    ),
    (
        "paper",
        "Paper / Books / Newspaper",
        "a photo of paper sheets, books, notebooks, newspapers, magazines, or office documents",
    ),
    (
        "cardboard",
        "Cardboard Box / Carton",
        "a photo of brown corrugated cardboard boxes, shipping cartons, or folded cardboard packaging",
    ),
    (
        "glass",
        "Glass Bottle / Container",
        "a photo of a clear or colored glass bottle, wine glass, glass jar, or drinking glass",
    ),
    (
        "metal",
        "Metal Scrap / Utensil",
        "a photo of metal scrap, steel, aluminum, scissors, spoons, forks, pipes, nails, or hardware",
    ),
    (
        "can",
        "Metal Beverage Can",
        "a close-up photo of aluminum soda cans, beer cans, or tin food cans only",
    ),
    (
        "food_waste",
        "Food Waste / Leftovers",
        "a photo of cooked food scraps, plate leftovers, bread, rice, or kitchen food waste",
    ),
    (
        "organic_waste",
        "Organic / Fruit / Plant Waste",
        "a photo of fruit peels, banana peel, apple core, vegetables, dry leaves, or garden organic waste",
    ),
    (
        "clothes",
        "Clothes / Textile Waste",
        "a photo of old clothes, shirts, jeans, fabric scraps, or textile garments",
    ),
    (
        "wood",
        "Wood Scrap",
        "a photo of scrap wood planks, broken wooden furniture, plywood, or lumber pieces",
    ),
    (
        "rubber",
        "Rubber / Tire Waste",
        "a photo of old rubber tires, rubber hose, or rubber scraps",
    ),
    (
        "mask",
        "Disposable Face Mask",
        "a photo of a used disposable surgical face mask or N95 mask",
    ),
    (
        "tetrapack",
        "Tetra Pak / Beverage Carton",
        "a photo of a tetra pak juice box, milk carton, or drink carton",
    ),
    (
        "styrofoam",
        "Styrofoam / Polystyrene",
        "a photo of white styrofoam foam tray, EPS packaging blocks, or polystyrene cup",
    ),
    (
        "unknown",
        "No Waste / Blank Background",
        "a photo of a completely blank solid color wall, empty ceiling, plain floor, or dark black screen with nothing on it",
    ),
    (
        "unknown",
        "Person / Portrait",
        "a portrait selfie photo of a person's face looking at the camera",
    ),
]


class ClipWasteClassifier:
    _instance = None

    def __init__(self):
        self._model = None
        self._processor = None
        self._text_features = None
        self._load_error: Optional[str] = None

    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    @property
    def is_loaded(self) -> bool:
        return self._model is not None and self._text_features is not None

    @staticmethod
    def _extract_feature_tensor(output: Any) -> Any:
        import torch
        if isinstance(output, torch.Tensor):
            return output
        if hasattr(output, "pooler_output") and output.pooler_output is not None:
            return output.pooler_output
        if hasattr(output, "text_embeds") and output.text_embeds is not None:
            return output.text_embeds
        if hasattr(output, "image_embeds") and output.image_embeds is not None:
            return output.image_embeds
        if isinstance(output, (tuple, list)) and len(output) > 0:
            return output[0]
        raise TypeError(f"Unsupported CLIP feature output type: {type(output)}")

    def load_model(self) -> bool:
        if self.is_loaded:
            return True
        try:
            import torch
            from transformers import CLIPModel, CLIPProcessor

            t0 = time.perf_counter()
            logger.info(f"Loading CLIP waste classifier '{MODEL_ID}'...")
            try:
                self._processor = CLIPProcessor.from_pretrained(MODEL_ID, local_files_only=True)
                self._model = CLIPModel.from_pretrained(MODEL_ID, local_files_only=True)
            except Exception:
                self._processor = CLIPProcessor.from_pretrained(MODEL_ID)
                self._model = CLIPModel.from_pretrained(MODEL_ID)
            self._model.eval()

            prompts = [c[2] for c in CLIP_CANDIDATES]
            with torch.no_grad():
                text_inputs = self._processor(text=prompts, return_tensors="pt", padding=True, truncation=True)
                tf = self._extract_feature_tensor(self._model.get_text_features(**text_inputs))
                self._text_features = tf / tf.norm(dim=-1, keepdim=True)

            self._load_error = None
            logger.info(
                f"CLIP waste classifier ready in {time.perf_counter() - t0:.2f}s "
                f"({len({c[0] for c in CLIP_CANDIDATES if c[0] != 'unknown'})} waste categories)"
            )
            return True
        except Exception as e:
            self._load_error = str(e)
            logger.warning(f"CLIP classifier unavailable (continuing with YOLOv8 only): {e}")
            return False

    def get_status(self) -> Dict[str, Any]:
        return {
            "loaded": self.is_loaded,
            "model_id": MODEL_ID,
            "error": self._load_error,
            "categories": sorted({c[0] for c in CLIP_CANDIDATES if c[0] != "unknown"}),
        }

    def classify_bytes(self, image_bytes: bytes, top_k: int = 3) -> Dict[str, Any]:
        pil_img = Image.open(io.BytesIO(image_bytes))
        pil_img = ImageOps.exif_transpose(pil_img).convert("RGB")
        return self.classify_pil(pil_img, top_k=top_k)

    def classify_pil(self, pil_img: Image.Image, top_k: int = 3) -> Dict[str, Any]:
        if not self.is_loaded:
            if not self.load_model():
                return {"available": False, "error": self._load_error}

        import torch
        t0 = time.perf_counter()
        with torch.no_grad():
            img_inputs = self._processor(images=pil_img.convert("RGB"), return_tensors="pt")
            img_features = self._extract_feature_tensor(self._model.get_image_features(**img_inputs))
            img_features = img_features / img_features.norm(dim=-1, keepdim=True)
            probs = (100.0 * img_features @ self._text_features.T).softmax(dim=-1)[0]

        elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)
        indices = torch.topk(probs, min(top_k, len(CLIP_CANDIDATES))).indices.tolist()
        top_predictions = [
            {
                "category": CLIP_CANDIDATES[i][0],
                "display_name": CLIP_CANDIDATES[i][1],
                "confidence": round(float(probs[i]), 4),
            }
            for i in indices
        ]
        best = top_predictions[0]
        return {
            "available": True,
            "category": best["category"],
            "display_name": best["display_name"],
            "confidence": best["confidence"],
            "top_predictions": top_predictions,
            "processing_time_ms": elapsed_ms,
        }


clip_classifier = ClipWasteClassifier.get_instance()
