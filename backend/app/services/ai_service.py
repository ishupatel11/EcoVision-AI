import asyncio
import base64
import json
import re
from typing import Any, Dict, List, Optional, Tuple

import httpx
from loguru import logger
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.analytics import RecyclingCenter
from app.models.requirement import CompanyRequirement, RequirementStatus, WastePickupRequest
from app.models.user import User, UserRole
from app.services.geo_service import CITY_COORDINATES, geo_service, resolve_city_coordinates
from app.services.yolo_service import WASTE_CATEGORIES, yolo_service

ECOVISION_SYSTEM_PROMPT = """You are EcoVision AI, an expert environmental consultant and circular economy advisor for India.
Your goal is to provide helpful, actionable, and accurate information on:
- Waste item segregation and identification (plastic, paper, cardboard, glass, metal, organic/food, battery, e-waste, hazardous, textiles).
- Recyclability status, proper disposal methods (GREEN/YELLOW/RED/BLUE bins), and local recycling best practices.
- Carbon footprint reduction (kg CO2 saved) and economic value (INR) using the grounded live EcoVision database context provided.
- Nearby verified recycling facilities, live buyer prices, and EcoVision platform workflows (Live Scan, Eco Map, Doorstep Pickup).

Always prioritize the live EcoVision database facts, prices, distances, and vision detections provided in the system context. Be concise, well-structured, and helpful."""

ECOVISION_VISION_PROMPT = """Analyze the provided waste image for an AI waste classification and recycling system.
IMPORTANT: If the image shows a person, face, selfie, background, wall, or NO waste item, respond with "detected": false, "waste_category": "none", and "object_name": "No Waste Item Detected".

Respond ONLY with a valid raw JSON object matching this exact schema (no markdown, no ```json formatting):
{
  "detected": true,
  "object_name": "PET Plastic Bottle",
  "waste_category": "plastic_bottle",
  "confidence_score": 0.96,
  "is_recyclable": true,
  "recyclability_reason": "PET plastics (#1) are widely accepted by recycling plants.",
  "disposal_method": "Rinse, remove cap, and place in Green Recycling Bin.",
  "reasoning": "Visual inspection shows a clear cylindrical PET bottle with neck ring and cap.",
  "carbon_saved": 0.082,
  "estimated_value": 2.50,
  "reuse_ideas": ["Plant pot", "Water container"],
  "diy_ideas": ["Self-watering planter", "Mini greenhouse"]
}

Allowed waste_category values:
- "plastic_bottle" (PET/HDPE bottles, plastic containers, cups, jugs)
- "plastic_bag" (shopping bags, polythene wrappers, plastic film)
- "bottle_cap" (loose plastic bottle caps)
- "paper" (paper, newspapers, books, notebooks, documents)
- "cardboard" (boxes, packaging, corrugated cardboard)
- "tetrapack" (milk/juice beverage cartons)
- "glass" (bottles, jars, glass containers)
- "metal" (scrap metal, utensils, aluminum foil, steel/copper items)
- "can" (aluminum soda cans, tin cans)
- "e_waste" (electronics, cell phones, laptops, cables, chargers, appliances)
- "electronic_component" (PCB, circuit boards, microchips, resistors, motherboards)
- "battery" (AA/AAA cells, lithium batteries, battery packs)
- "medicine_waste" (syringes, needles, expired pills, blister packs, biomedical sharps)
- "hazardous_waste" (chemicals, acid containers, toxic lab waste, paint cans)
- "mask" (disposable surgical/N95 face masks)
- "styrofoam" (EPS foam trays, thermocol packaging)
- "food_waste" (cooked food, leftovers, bread, kitchen scraps)
- "organic_waste" (fruit peels, leaves, plants, garden waste)
- "clothes" (garments, textiles, fabrics, shoes)
- "wood" (wood planks, lumber scrap, wooden items)
- "rubber" (rubber tires, tubes, rubber scrap)
- "none" (if NO waste item is present in the image, or if image contains a person/face with no waste item)
"""

# Lifecycle CO2 savings in kg CO2e per 1 kg of recycled material
CO2_KG_PER_KG_MATERIAL: Dict[str, float] = {
    "plastic_bottle": 1.8,
    "plastic_bag": 1.4,
    "bottle_cap": 1.5,
    "paper": 1.1,
    "cardboard": 1.2,
    "tetrapack": 1.0,
    "glass": 0.35,
    "metal": 6.5,
    "can": 9.0,
    "e_waste": 3.2,
    "electronic_component": 3.5,
    "battery": 2.5,
    "clothes": 3.6,
    "wood": 0.7,
    "rubber": 1.5,
    "food_waste": 0.5,
    "organic_waste": 0.5,
}

# Average item weight in kg for unit-based calculations when user specifies weight vs count
AVG_UNIT_WEIGHT_KG: Dict[str, float] = {
    "plastic_bottle": 0.035,
    "cardboard": 0.25,
    "paper": 0.05,
    "can": 0.015,
    "metal": 0.25,
    "glass": 0.35,
    "battery": 0.05,
    "e_waste": 1.0,
    "clothes": 0.4,
    "food_waste": 0.3,
    "organic_waste": 0.3,
}

CATEGORY_KEYWORDS: List[Tuple[str, List[str]]] = [
    ("battery", ["battery", "batteries", "lithium", "li-ion", "cell", "aa ", "aaa ", "lead-acid", "lead acid"]),
    ("electronic_component", ["pcb", "circuit board", "motherboard", "microchip", "ic chip", "resistor", "capacitor"]),
    ("e_waste", ["e-waste", "ewaste", "electronic", "electronics", "laptop", "mobile", "phone", "charger", "cable", "wire", "computer", "appliance", "monitor", "tv"]),
    ("medicine_waste", ["medicine", "medicines", "pill", "tablet", "syringe", "needle", "medical", "biohazard", "expired drug"]),
    ("hazardous_waste", ["chemical", "acid", "solvent", "toxic", "paint", "pesticide", "corrosive", "hazardous"]),
    ("plastic_bottle", ["pet bottle", "pet ", "plastic bottle", "plastic", "hdpe", "polymer", "panni", "water bottle", "jug"]),
    ("plastic_bag", ["plastic bag", "polythene", "wrapper", "film", "carry bag"]),
    ("cardboard", ["cardboard", "corrugated", "carton", "cartons", "boxes", "box"]),
    ("paper", ["paper", "newspaper", "book", "books", "notebook", "magazine", "kagaj", "pulp"]),
    ("can", ["aluminum can", "aluminium can", "soda can", "beer can", "tin can", "cans"]),
    ("metal", ["metal", "aluminium", "aluminum", "steel", "iron", "copper", "brass", "scrap metal", "loha", "tin", "foil", "alloy"]),
    ("glass", ["glass", "jar", "jars", "kaanch", "mirror", "wine bottle"]),
    ("clothes", ["clothes", "clothing", "textile", "textiles", "fabric", "shirt", "jeans", "garment", "kapda", "shoes"]),
    ("food_waste", ["food", "leftover", "kitchen waste", "cooked", "bread", "rice"]),
    ("organic_waste", ["organic", "compost", "garden", "leaves", "peel", "banana", "vegetable", "wet waste", "bio"]),
    ("wood", ["wood", "wooden", "timber", "plywood", "furniture"]),
    ("rubber", ["rubber", "tire", "tyre"]),
    ("tetrapack", ["tetra pak", "tetrapack", "juice box", "milk carton"]),
    ("styrofoam", ["styrofoam", "polystyrene", "thermocol"]),
    ("mask", ["mask", "n95"]),
]

BIN_LABELS: Dict[str, str] = {
    "GREEN": "Green Bin (Dry Recyclables)",
    "YELLOW": "Yellow Bin (Reusable / Upcyclable)",
    "RED": "Red / Hazardous Drop-off (Special Handling)",
    "BLUE": "Blue / Organic Wet Bin (Compostable)",
}


class AIService:
    _instance = None

    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    @staticmethod
    def _is_valid_key(key: str) -> bool:
        return bool(key and not key.startswith("your_") and len(key) > 10)

    def __init__(self):
        openrouter_key = (settings.OPENROUTER_API_KEY or settings.AI_API_KEY or "").strip()
        gemini_key = getattr(settings, "GEMINI_API_KEY", "").strip()

        if self._is_valid_key(openrouter_key):
            self.api_key = openrouter_key
            self.base_url = getattr(settings, "OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1").rstrip("/")
            self.model = getattr(settings, "OPENROUTER_MODEL", "google/gemini-2.5-flash")
            self.provider = "openrouter"
        elif self._is_valid_key(gemini_key):
            self.api_key = gemini_key
            self.base_url = "https://generativelanguage.googleapis.com/v1beta/openai"
            self.model = getattr(settings, "GEMINI_MODEL", "gemini-3.1-flash-lite-preview")
            self.provider = "gemini"
        else:
            self.api_key = ""
            self.base_url = getattr(settings, "OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1").rstrip("/")
            self.model = getattr(settings, "OPENROUTER_MODEL", "google/gemini-2.5-flash")
            self.provider = "local"

        self._async_client: Optional[httpx.AsyncClient] = None

    @property
    def has_vision_api_key(self) -> bool:
        return self._is_valid_key(self.api_key)

    @property
    def has_openrouter_key(self) -> bool:
        return self.has_vision_api_key

    @property
    def client(self) -> httpx.AsyncClient:
        if self._async_client is None or self._async_client.is_closed:
            self._async_client = httpx.AsyncClient(
                timeout=25.0,
                limits=httpx.Limits(max_keepalive_connections=20, max_connections=50),
            )
        return self._async_client

    def _get_headers(self) -> Dict[str, str]:
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }
        if self.provider == "openrouter":
            headers["HTTP-Referer"] = settings.FRONTEND_URL
            headers["X-Title"] = "EcoVision AI Assistant"
        return headers

    async def _post_chat_completions(self, payload: Dict[str, Any], allow_fallback: bool = True) -> tuple[httpx.Response, str]:
        requested_model = str(payload.get("model") or self.model)
        response = await self.client.post(
            f"{self.base_url}/chat/completions",
            headers=self._get_headers(),
            json=payload,
        )
        if allow_fallback and self.provider == "gemini" and response.status_code in (404, 429, 503):
            for alt_model in (
                "gemini-3.1-flash-lite-preview",
                "gemini-3-flash-preview",
                "gemini-3.5-flash",
                "gemini-3.5-flash-lite",
                "gemini-flash-lite-latest",
            ):
                if alt_model == requested_model:
                    continue
                retry_payload = {**payload, "model": alt_model}
                retry_resp = await self.client.post(
                    f"{self.base_url}/chat/completions",
                    headers=self._get_headers(),
                    json=retry_payload,
                )
                if retry_resp.status_code == 200:
                    return retry_resp, alt_model
                response = retry_resp
        return response, requested_model

    def get_status(self) -> Dict[str, Any]:
        yolo_loaded = yolo_service._model is not None
        from app.services.clip_service import clip_classifier

        clip_loaded = clip_classifier.is_loaded
        if self.has_vision_api_key:
            if self.provider == "gemini":
                engine = "Google Gemini Vision + Live Circular DB"
                badge = "Gemini Live + DB"
            else:
                engine = "OpenRouter LLM + Live Circular DB"
                badge = "OpenRouter Live + DB"
            model_name = self.model
        else:
            engine = "Hybrid YOLOv8 + CLIP + Live Circular DB"
            model_name = "ecovision-hybrid-yolo-clip-db"
            badge = "EcoVision Hybrid AI + Live DB"
        return {
            "openrouter_configured": self.has_vision_api_key,
            "vision_provider": self.provider,
            "active_engine": engine,
            "model": model_name,
            "badge": badge,
            "yolo_loaded": yolo_loaded,
            "clip_loaded": clip_loaded,
            "vision_ready": yolo_loaded or clip_loaded or self.has_vision_api_key,
        }

    @staticmethod
    def _decode_b64_image(image_b64: str) -> bytes:
        raw = image_b64.strip()
        if "," in raw and raw.startswith("data:"):
            raw = raw.split(",", 1)[1]
        return base64.b64decode(raw)

    @staticmethod
    def _extract_categories(query: str) -> List[str]:
        q = f" {query.lower()} "
        found: List[str] = []
        for cat_id, keywords in CATEGORY_KEYWORDS:
            if any(kw in q for kw in keywords):
                if cat_id not in found:
                    found.append(cat_id)
        return found

    @staticmethod
    def _extract_city(query: str) -> Optional[str]:
        q = query.lower()
        for city_key in sorted(CITY_COORDINATES.keys(), key=len, reverse=True):
            if city_key in q:
                return city_key
        return None

    @staticmethod
    def _extract_quantity(query: str) -> Optional[Tuple[float, str]]:
        q = query.lower()
        # Match weight units first (ton, mt, kg, gram)
        m_weight = re.search(
            r"(\d+(?:\.\d+)?)\s*(tons?|tonnes?|mt|metric\s*tons?|kgs?|kilograms?|grams?|g\b)",
            q,
        )
        if m_weight:
            val = float(m_weight.group(1))
            unit_raw = m_weight.group(2)
            if any(u in unit_raw for u in ("ton", "tonne", "mt")):
                return (val, "ton")
            if "kg" in unit_raw or "kilogram" in unit_raw:
                return (val, "kg")
            return (val, "g")

        # Match item counts (e.g. "50 cardboard boxes", "100 bottles")
        m_count = re.search(
            r"(\d+(?:\.\d+)?)\s*(?:cardboard\s+)?(boxes?|bottles?|cans?|items?|pieces?|units?|batteries?|devices?|laptops?|phones?|jars?|bags?)",
            q,
        )
        if m_count:
            return (float(m_count.group(1)), "units")

        return None

    async def _fetch_matching_requirements(
        self, db: AsyncSession, categories: List[str], limit: int = 5
    ) -> List[CompanyRequirement]:
        expanded = list(categories)
        if "cardboard" in expanded and "paper" not in expanded:
            expanded.append("paper")
        if "can" in expanded and "metal" not in expanded:
            expanded.append("metal")
        if "battery" in expanded and "e_waste" not in expanded:
            expanded.append("e_waste")
        if "electronic_component" in expanded and "e_waste" not in expanded:
            expanded.append("e_waste")
        if "food_waste" in expanded and "organic_waste" not in expanded:
            expanded.append("organic_waste")
        if "plastic_bag" in expanded and "plastic_bottle" not in expanded:
            expanded.append("plastic_bottle")

        stmt = select(CompanyRequirement).where(CompanyRequirement.status == RequirementStatus.active)
        if expanded:
            stmt = stmt.where(CompanyRequirement.waste_category.in_(expanded))
        stmt = stmt.order_by(desc(CompanyRequirement.price_per_ton)).limit(limit)
        res = await db.execute(stmt)
        return list(res.scalars().all())

    async def _fetch_nearby_facilities(
        self,
        db: AsyncSession,
        categories: List[str],
        lat: float,
        lng: float,
        limit: int = 4,
    ) -> List[Dict[str, Any]]:
        facilities: List[Dict[str, Any]] = []

        # 1. Public depots
        c_res = await db.execute(select(RecyclingCenter).where(RecyclingCenter.is_active == True))
        for c in c_res.scalars().all():
            cats = [x.lower() for x in (c.accepted_categories or [])]
            if categories and not any(cat in cats for cat in categories):
                # Allow e_waste queries to match e-waste center_type
                if not ("e_waste" in categories and "e-waste" in (c.center_type or "").lower()):
                    continue
            dist = round(geo_service.haversine(lat, lng, c.latitude, c.longitude), 1)
            facilities.append({
                "name": c.name,
                "city": c.city,
                "kind": "Drop-off Hub",
                "distance_km": dist,
                "phone": c.phone or "N/A",
                "categories": cats,
                "price_per_ton": None,
            })

        # 2. Approved companies + active requirements
        req_res = await db.execute(
            select(CompanyRequirement).where(CompanyRequirement.status == RequirementStatus.active)
        )
        req_map: Dict[str, CompanyRequirement] = {}
        for r in req_res.scalars().all():
            if r.company_id:
                existing = req_map.get(str(r.company_id))
                if not existing or (r.price_per_ton or 0) > (existing.price_per_ton or 0):
                    req_map[str(r.company_id)] = r

        u_res = await db.execute(
            select(User).where(
                User.role == UserRole.company,
                User.is_active == True,
                User.verification_status == "approved",
            )
        )
        for u in u_res.scalars().all():
            req = req_map.get(str(u.id))
            b_info = f"{u.business_type or ''} {u.company_name or ''} {req.waste_category if req else ''}".lower()
            if categories:
                matched = False
                for cat in categories:
                    if cat == "e_waste" and any(k in b_info for k in ("e-waste", "ewaste", "electronic", "battery", "it asset", "hazard")):
                        matched = True
                    elif cat == "battery" and any(k in b_info for k in ("battery", "e-waste", "ewaste", "lead-acid")):
                        matched = True
                    elif cat == "plastic_bottle" and any(k in b_info for k in ("plastic", "pet", "polymer", "pyrolysis")):
                        matched = True
                    elif cat in ("paper", "cardboard") and any(k in b_info for k in ("paper", "pulp", "corrugated", "cardboard")):
                        matched = True
                    elif cat in ("metal", "can") and any(k in b_info for k in ("metal", "lead", "alloy", "aluminium", "steel", "smelt")):
                        matched = True
                    elif cat in ("organic_waste", "food_waste") and any(k in b_info for k in ("organic", "compost", "solid waste", "biomedical", "carbon")):
                        matched = True
                if not matched:
                    continue

            coords = (
                (u.latitude, u.longitude)
                if (u.latitude is not None and u.longitude is not None)
                else resolve_city_coordinates(u.city, str(u.id)) or (23.0225, 72.5714)
            )
            dist = round(geo_service.haversine(lat, lng, coords[0], coords[1]), 1)
            facilities.append({
                "name": u.company_name or u.username,
                "city": u.city or "India",
                "kind": "Verified Buyer",
                "distance_km": dist,
                "phone": u.phone or "N/A",
                "categories": [req.waste_category] if req else [],
                "price_per_ton": req.price_per_ton if req else None,
            })

        facilities.sort(key=lambda x: x["distance_km"])
        return facilities[:limit]

    async def _build_context_data(
        self,
        db: Optional[AsyncSession],
        user_message: str,
        current_user: Optional[User] = None,
        latitude: Optional[float] = None,
        longitude: Optional[float] = None,
        city: Optional[str] = None,
        vision_result: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        categories = self._extract_categories(user_message)
        if vision_result and vision_result.get("detected"):
            v_cat = vision_result.get("waste_category")
            if v_cat and v_cat not in categories:
                categories.insert(0, v_cat)

        mentioned_city = self._extract_city(user_message)
        resolved_city = mentioned_city or city or (current_user.city if current_user else None) or "Ahmedabad"

        if mentioned_city and mentioned_city in CITY_COORDINATES:
            lat, lng = CITY_COORDINATES[mentioned_city]
        elif latitude is not None and longitude is not None:
            lat, lng = latitude, longitude
        elif current_user and current_user.latitude is not None and current_user.longitude is not None:
            lat, lng = current_user.latitude, current_user.longitude
        else:
            coords = resolve_city_coordinates(resolved_city)
            lat, lng = coords if coords else (23.0225, 72.5714)

        qty_info = self._extract_quantity(user_message)

        buyers: List[CompanyRequirement] = []
        nearby: List[Dict[str, Any]] = []
        user_pickups_count = 0

        if db is not None:
            buyers = await self._fetch_matching_requirements(db, categories, limit=4)
            nearby = await self._fetch_nearby_facilities(db, categories, lat, lng, limit=4)
            if current_user:
                p_res = await db.execute(
                    select(WastePickupRequest.id).where(WastePickupRequest.user_id == current_user.id)
                )
                user_pickups_count = len(p_res.all())

        return {
            "categories": categories,
            "resolved_city": resolved_city.title(),
            "lat": lat,
            "lng": lng,
            "quantity": qty_info,
            "buyers": buyers,
            "nearby": nearby,
            "vision": vision_result,
            "user_pickups_count": user_pickups_count,
            "current_user": current_user,
        }

    def _format_grounded_context_for_llm(self, ctx: Dict[str, Any]) -> str:
        lines: List[str] = [f"Active Location Context: {ctx['resolved_city']} ({ctx['lat']:.4f}, {ctx['lng']:.4f})"]

        if ctx.get("vision"):
            v = ctx["vision"]
            if v.get("detected"):
                lines.append(
                    f"Image Vision Result: {v.get('object_name')} | Category: {v.get('waste_category')} | "
                    f"Confidence: {round(float(v.get('confidence_score', 0)) * 100, 1)}% | "
                    f"Bin: {v.get('color_code')} | Recyclable: {v.get('is_recyclable')} | "
                    f"Disposal: {v.get('disposal_method')}"
                )
            else:
                lines.append(f"Image Vision Result: No waste item detected ({v.get('no_detection_message')})")

        if ctx["buyers"]:
            buyer_str = "; ".join(
                f"{b.company_name} ({b.city}) buying {b.waste_category} at ₹{b.price_per_ton:,.0f}/ton ({b.quantity_required_ton}t needed)"
                for b in ctx["buyers"]
            )
            lines.append(f"Live Verified Buyers in DB: {buyer_str}")

        if ctx["nearby"]:
            near_str = "; ".join(
                f"{n['name']} [{n['kind']}, {n['city']}, {n['distance_km']} km away, phone: {n['phone']}"
                + (f", ₹{n['price_per_ton']:,.0f}/ton" if n.get("price_per_ton") else "")
                + "]"
                for n in ctx["nearby"]
            )
            lines.append(f"Nearest Facilities in DB: {near_str}")

        if ctx["current_user"]:
            u = ctx["current_user"]
            lines.append(
                f"User Profile: {u.full_name} ({u.role.value if hasattr(u.role, 'value') else u.role}), "
                f"Green Points: {u.green_points}, Eco Score: {u.eco_score}, Total Scans: {u.total_detections}, "
                f"CO2 Saved: {u.total_co2_saved:.2f}, Pickups: {ctx['user_pickups_count']}"
            )

        return "\n".join(lines)

    def _build_smart_local_response(self, query: str, ctx: Dict[str, Any]) -> Dict[str, Any]:
        q = query.lower()
        categories: List[str] = ctx["categories"]
        primary_cat = categories[0] if categories else None
        buyers: List[CompanyRequirement] = ctx["buyers"]
        nearby: List[Dict[str, Any]] = ctx["nearby"]
        qty = ctx["quantity"]
        vision = ctx.get("vision")

        # 1. Image attachment analyzed by Hybrid YOLOv8 + CLIP
        if vision is not None:
            if vision.get("detected"):
                cat = vision.get("waste_category", "unknown")
                meta = WASTE_CATEGORIES.get(cat, WASTE_CATEGORIES["unknown"])
                conf_pct = round(float(vision.get("confidence_score", 0.0)) * 100, 1)
                bin_label = BIN_LABELS.get(vision.get("color_code", "GREEN"), "Recycling Bin")
                parts = [
                    f"🔍 **AI Vision Detection:** **{vision.get('object_name')}** (`{cat}`, {conf_pct}% confidence)",
                    f"• **Bin & Recyclability:** {bin_label} — {'Recyclable' if vision.get('is_recyclable') else 'Special / Non-Recyclable'}",
                    f"• **Disposal Guide:** {vision.get('disposal_method')}",
                    f"• **Impact & Value:** ~{vision.get('carbon_saved', 0)} kg CO₂ saved per unit · ~₹{vision.get('estimated_value', 0)} est. unit value",
                ]
                reuse = meta.get("reuse_ideas") or []
                if reuse:
                    parts.append(f"• **Reuse Ideas:** {', '.join(reuse[:3])}")
                if buyers:
                    top_b = buyers[0]
                    parts.append(
                        f"• **Top Verified Buyer:** **{top_b.company_name}** ({top_b.city}) at **₹{top_b.price_per_ton:,.0f}/ton** — book pickup on `/detect` or `/map`."
                    )
                return {
                    "success": True,
                    "response": "\n".join(parts),
                    "model_used": "ecovision-hybrid-yolo-clip",
                    "badge": "Hybrid YOLOv8 + CLIP Vision",
                }
            else:
                msg = vision.get("no_detection_message") or "No clear waste item was detected in that image."
                return {
                    "success": True,
                    "response": f"📷 **Image Check:** {msg}\n\nTry a well-lit close-up of the waste item, or open `/detect` for Live Scan.",
                    "model_used": "ecovision-hybrid-yolo-clip",
                    "badge": "Hybrid YOLOv8 + CLIP Vision",
                }

        # 2. User stats / account query
        if any(k in q for k in ("my points", "green points", "my score", "eco score", "my stats", "my pickups", "my scans", "mera")):
            u = ctx.get("current_user")
            if u:
                return {
                    "success": True,
                    "response": (
                        f"📊 **Your EcoVision Impact ({u.full_name}):**\n"
                        f"• **Green Points:** {u.green_points:,} pts (Eco Score: {u.eco_score:.1f})\n"
                        f"• **Total AI Scans:** {u.total_detections} scans ({u.recycling_rate:.1f}% recycling rate)\n"
                        f"• **Total CO₂ Offset:** {u.total_co2_saved:.3f} tons\n"
                        f"• **Pickup Requests:** {ctx['user_pickups_count']} submitted\n\n"
                        f"Visit `/dashboard` or `/rewards` to track badges and leaderboard rank."
                    ),
                    "model_used": "ecovision-live-db",
                    "badge": "Live Account Telemetry",
                }
            return {
                "success": True,
                "response": "🔐 Sign in at `/login` to view your live Green Points, Eco Score, CO₂ savings, and pickup history!",
                "model_used": "ecovision-live-db",
                "badge": "EcoVision AI · Live DB",
            }

        # 3. Carbon / Value Calculator when quantity or calculation/price is requested
        is_calc = qty is not None or any(
            k in q for k in ("co2", "co₂", "carbon", "offset", "value", "price", "rate", "worth", "calculate", "kitna", "bhav", "ketla")
        )
        if is_calc and (primary_cat or qty is not None):
            cat = primary_cat or "plastic_bottle"
            meta = WASTE_CATEGORIES.get(cat, WASTE_CATEGORIES["plastic_bottle"])
            per_kg_co2 = CO2_KG_PER_KG_MATERIAL.get(cat, 1.2)

            if qty is not None:
                amount, unit = qty
                if unit == "ton":
                    weight_kg = amount * 1000.0
                    co2_kg = weight_kg * per_kg_co2
                    qty_label = f"{amount:g} Ton ({weight_kg:,.0f} kg)"
                elif unit == "kg":
                    weight_kg = amount
                    co2_kg = weight_kg * per_kg_co2
                    qty_label = f"{amount:g} kg"
                elif unit == "g":
                    weight_kg = amount / 1000.0
                    co2_kg = weight_kg * per_kg_co2
                    qty_label = f"{amount:g} g"
                else:
                    # unit count
                    per_unit_co2 = float(meta.get("carbon_saved_kg_per_unit") or 0.1)
                    co2_kg = amount * per_unit_co2
                    weight_kg = amount * AVG_UNIT_WEIGHT_KG.get(cat, 0.2)
                    qty_label = f"{amount:g} units (~{weight_kg:.1f} kg)"
            else:
                weight_kg = 1000.0
                co2_kg = weight_kg * per_kg_co2
                qty_label = "1 Ton (1,000 kg)"

            weight_ton = weight_kg / 1000.0
            lines = [
                f"🧮 **Circular Impact & Value Estimate — {meta['display_name']} ({qty_label})**",
                f"• **CO₂ Emissions Saved:** **{co2_kg:,.2f} kg CO₂e** ({co2_kg / 1000:.3f} metric tons)",
            ]

            if buyers:
                prices = [b.price_per_ton for b in buyers if b.price_per_ton]
                min_p, max_p = min(prices), max(prices)
                est_min = weight_ton * min_p
                est_max = weight_ton * max_p
                if min_p == max_p:
                    lines.append(f"• **Live Market Payout:** **₹{est_max:,.0f}** (@ ₹{max_p:,.0f}/ton)")
                else:
                    lines.append(
                        f"• **Live Market Payout Range:** **₹{est_min:,.0f} – ₹{est_max:,.0f}** (₹{min_p:,.0f}–₹{max_p:,.0f}/ton)"
                    )
                lines.append("• **Active Verified Buyers:**")
                for b in buyers[:3]:
                    lines.append(f"  - **{b.company_name}** ({b.city}): **₹{b.price_per_ton:,.0f}/ton** ({b.quantity_required_ton:g}t demand)")
            else:
                unit_val = float(meta.get("estimated_value_inr") or 0.0)
                if unit_val > 0 and qty and qty[1] == "units":
                    lines.append(f"• **Estimated Scrap Value:** ~₹{qty[0] * unit_val:,.0f}")

            lines.append(f"• **Eco Tip:** {meta['disposal_method']} Explore buyers on `/map` or `/detect`.")
            return {
                "success": True,
                "response": "\n".join(lines),
                "model_used": "ecovision-calculator-db",
                "badge": "Live Circular Calculator + DB",
            }

        # 4. Nearest recycling center / facility lookup
        is_location_query = any(
            k in q for k in ("nearest", "nearby", "near me", "center", "centre", "facility", "hub", "where", "location", "map", "sell", "kahan", "kya")
        )
        if is_location_query and nearby:
            cat_label = WASTE_CATEGORIES[primary_cat]["display_name"] if primary_cat and primary_cat in WASTE_CATEGORIES else "Recycling"
            lines = [
                f"📍 **Nearest {cat_label} Facilities from {ctx['resolved_city']}:**"
            ]
            for idx, f in enumerate(nearby[:4], 1):
                price_part = f" · **₹{f['price_per_ton']:,.0f}/ton**" if f.get("price_per_ton") else ""
                lines.append(
                    f"{idx}. **{f['name']}** ({f['kind']} · {f['city']}, **{f['distance_km']} km**){price_part}\n   📞 {f['phone']}"
                )
            lines.append("\nOpen `/map` to view live route lines, map layers, and book a doorstep pickup in 1 click!")
            return {
                "success": True,
                "response": "\n".join(lines),
                "model_used": "ecovision-geo-db",
                "badge": "Eco Map Live DB",
            }

        # 5. Category disposal / recyclability / safety guide
        if primary_cat and primary_cat in WASTE_CATEGORIES:
            meta = WASTE_CATEGORIES[primary_cat]
            bin_label = BIN_LABELS.get(meta["color_code"], meta["color_code"])
            lines = [
                f"♻️ **{meta['display_name']} — Disposal & Circular Guide**",
                f"• **Bin & Status:** {bin_label} — {'Recyclable' if meta['is_recyclable'] else 'Special Disposal / Non-Recyclable'}",
                f"• **How to Dispose:** {meta['disposal_method']}",
                f"• **Preparation:** {meta['recycling_instructions']}",
                f"• **Environmental Impact:** {meta['environmental_impact']}",
            ]
            if meta.get("reuse_ideas"):
                lines.append(f"• **Reuse / DIY:** {', '.join(meta['reuse_ideas'][:3])}")
            if buyers:
                top_b = buyers[0]
                lines.append(
                    f"• **Verified Buyer in DB:** **{top_b.company_name}** ({top_b.city}) paying **₹{top_b.price_per_ton:,.0f}/ton**."
                )
            elif nearby:
                top_n = nearby[0]
                lines.append(
                    f"• **Nearest Hub:** **{top_n['name']}** ({top_n['city']}, {top_n['distance_km']} km away)."
                )
            return {
                "success": True,
                "response": "\n".join(lines),
                "model_used": "ecovision-knowledge-db",
                "badge": "Verified Eco Guide + Live DB",
            }

        # 6. Platform navigation / general sustainability assistant
        if any(k in q for k in ("hello", "hi", "hey", "namaste", "kem cho", "help", "what can you do")):
            return {
                "success": True,
                "response": (
                    "🌿 **Hello! I am Ask Eco AI — connected to EcoVision's Live Circular DB & Vision Models.**\n\n"
                    "Here is what I can answer right now:\n"
                    "• **Waste Segregation & Safety:** Ask about batteries, PCB/e-waste, PET plastic, glass, textiles, or medical waste.\n"
                    "• **Live Scrap Prices & CO₂ Calculator:** e.g. *\"Value of 1 Ton PET bottles\"* or *\"CO2 saved for 50 cardboard boxes\"*.\n"
                    "• **Nearest Recyclers:** e.g. *\"Nearest e-waste recycling center in Mumbai\"*.\n"
                    "• **Image Scan in Chat:** Attach any waste photo using the 📎 button for instant YOLOv8 + CLIP identification!"
                ),
                "model_used": "ecovision-assistant",
                "badge": "EcoVision AI · Live DB",
            }

        # Rich general fallback including nearest top buyer & platform links
        top_buyer_note = ""
        if buyers:
            top_b = buyers[0]
            top_buyer_note = f"\n\n💡 **Live Marketplace Highlight:** **{top_b.company_name}** ({top_b.city}) is actively buying `{top_b.waste_category}` at **₹{top_b.price_per_ton:,.0f}/ton**."

        return {
            "success": True,
            "response": (
                f"🌿 **EcoVision AI Guidance for \"{query}\":**\n"
                "• **4-Bin Rule:** **Green** (clean dry plastic/paper/metal/glass), **Blue** (food & organic compost), **Yellow** (reusable clothes/wood/rubber), **Red** (hazardous e-waste, batteries, medical).\n"
                "• **Scan & Earn:** Use `/detect` to classify waste with YOLOv8 + CLIP and match buyers, or `/map` to explore 40 verified hubs across India."
                f"{top_buyer_note}"
            ),
            "model_used": "ecovision-assistant",
            "badge": "EcoVision AI · Live DB",
        }

    async def generate_chat_response(
        self,
        user_message: str,
        chat_history: Optional[List[Dict[str, str]]] = None,
        image_b64: Optional[str] = None,
        db: Optional[AsyncSession] = None,
        current_user: Optional[User] = None,
        latitude: Optional[float] = None,
        longitude: Optional[float] = None,
        city: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Generates a grounded AI chat response using local Hybrid YOLOv8+CLIP Vision,
        live Circular Economy PostgreSQL/SQLite data, and OpenRouter LLM (when configured).
        """
        vision_result: Optional[Dict[str, Any]] = None
        if image_b64 and not settings.LIGHTWEIGHT_AI_MODE and yolo_service._model is not None:
            try:
                img_bytes = self._decode_b64_image(image_b64)
                vision_result = await asyncio.to_thread(yolo_service.detect_image, img_bytes)
            except Exception as e:
                logger.warning(f"Local vision analysis in chat failed: {e}")

        ctx = await self._build_context_data(
            db=db,
            user_message=user_message,
            current_user=current_user,
            latitude=latitude,
            longitude=longitude,
            city=city,
            vision_result=vision_result,
        )

        # Try OpenRouter Live LLM grounded with real EcoVision DB + Vision context when API key is configured
        if self.has_openrouter_key:
            grounded_context = self._format_grounded_context_for_llm(ctx)
            messages: List[Dict[str, Any]] = [
                {"role": "system", "content": f"{ECOVISION_SYSTEM_PROMPT}\n\n[LIVE ECOVISION CONTEXT]\n{grounded_context}"}
            ]

            if chat_history:
                for msg in chat_history[-8:]:
                    role = "assistant" if msg.get("sender") in ("ai", "assistant") else "user"
                    messages.append({"role": role, "content": msg.get("text", "")})

            if image_b64:
                image_data_url = (
                    image_b64 if image_b64.startswith("data:") else f"data:image/jpeg;base64,{image_b64}"
                )
                messages.append({
                    "role": "user",
                    "content": [
                        {"type": "text", "text": user_message or "Analyze this waste image and tell me how to recycle or sell it."},
                        {"type": "image_url", "image_url": {"url": image_data_url}},
                    ],
                })
            else:
                messages.append({"role": "user", "content": user_message})

            payload = {
                "model": self.model,
                "messages": messages,
                "temperature": 0.6,
                "max_tokens": 900,
            }

            try:
                response, used_model = await self._post_chat_completions(payload)
                if response.status_code == 200:
                    data = response.json()
                    choices = data.get("choices", [])
                    if choices:
                        ai_text = choices[0].get("message", {}).get("content", "").strip()
                        if ai_text:
                            return {
                                "success": True,
                                "response": ai_text,
                                "model_used": used_model,
                                "badge": "Gemini Live + DB" if self.provider == "gemini" else "OpenRouter Live + DB",
                            }
                logger.warning(f"OpenRouter API returned status {response.status_code}: {response.text}")
            except Exception as e:
                logger.warning(f"OpenRouter API unavailable, using local Hybrid AI + Live DB: {e}")

        # Local Hybrid Vision + Live DB + Calculator response (always accurate, zero downtime)
        return self._build_smart_local_response(user_message, ctx)

    async def analyze_waste_image(self, image_bytes: bytes, user_prompt: Optional[str] = None, allow_fallback: bool = True) -> Dict[str, Any]:
        """
        Multimodal waste classification using OpenRouter Vision when configured,
        with automatic Hybrid YOLOv8 + CLIP local fallback.
        """
        if self.has_openrouter_key:
            image_b64 = base64.b64encode(image_bytes).decode("utf-8")
            prompt = user_prompt or ECOVISION_VISION_PROMPT

            if image_bytes.startswith(b"\x89PNG"):
                mime_type = "image/png"
            elif image_bytes.startswith(b"RIFF"):
                mime_type = "image/webp"
            else:
                mime_type = "image/jpeg"

            payload = {
                "model": self.model,
                "max_tokens": 1000,
                "messages": [
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": prompt},
                            {"type": "image_url", "image_url": {"url": f"data:{mime_type};base64,{image_b64}"}},
                        ],
                    }
                ],
            }

            try:
                response, used_model = await self._post_chat_completions(payload, allow_fallback=allow_fallback)
                if response.status_code == 200:
                    data = response.json()
                    choices = data.get("choices", [])
                    if choices:
                        raw_text = choices[0].get("message", {}).get("content", "").strip()
                        cleaned_text = raw_text
                        if "```json" in cleaned_text:
                            cleaned_text = cleaned_text.split("```json")[1].split("```")[0].strip()
                        elif "```" in cleaned_text:
                            cleaned_text = cleaned_text.split("```")[1].split("```")[0].strip()

                        parsed_json = None
                        try:
                            parsed_json = json.loads(cleaned_text)
                        except Exception:
                            match = re.search(r"\{.*\}", cleaned_text, re.DOTALL)
                            if match:
                                try:
                                    parsed_json = json.loads(match.group(0))
                                except Exception:
                                    pass

                        if parsed_json and isinstance(parsed_json, dict):
                            return {
                                "success": True,
                                "detection": parsed_json,
                                "model_used": used_model,
                            }
                last_status = response.status_code
                logger.warning(f"{self.provider} analyze_waste_image returned status {last_status}")
                if settings.LIGHTWEIGHT_AI_MODE and yolo_service._model is None:
                    return {
                        "success": False,
                        "status_code": last_status,
                        "error": "AI rate limit reached briefly; please wait a few seconds and retry." if last_status == 429 else f"Vision API returned status {last_status}",
                    }
            except Exception as e:
                logger.warning(f"{self.provider} analyze_waste_image failed ({e})")
                if settings.LIGHTWEIGHT_AI_MODE and yolo_service._model is None:
                    return {"success": False, "error": f"Vision API request failed: {str(e)}"}

        if settings.LIGHTWEIGHT_AI_MODE and yolo_service._model is None:
            return {"success": False, "error": "Vision API key not configured for lightweight mode."}

        # Local Hybrid YOLOv8 + CLIP Vision fallback
        try:
            res = await asyncio.to_thread(yolo_service.detect_image, image_bytes)
            circular = res.get("circular_economy") or {}
            return {
                "success": True,
                "detection": {
                    "detected": res.get("detected", False),
                    "object_name": res.get("object_name", "Unknown"),
                    "waste_category": res.get("waste_category", "unknown"),
                    "confidence_score": res.get("confidence_score", 0.0),
                    "is_recyclable": res.get("is_recyclable", False),
                    "recyclability_reason": res.get("recyclability_reason", ""),
                    "disposal_method": res.get("disposal_method", ""),
                    "carbon_saved": res.get("carbon_saved", 0.0),
                    "estimated_value": res.get("estimated_value", 0.0),
                    "reuse_ideas": circular.get("reuse_ideas", []),
                    "diy_ideas": circular.get("diy_ideas", []),
                },
                "model_used": "ecovision-hybrid-yolo-clip",
            }
        except Exception as e:
            logger.error(f"Local waste analysis failed: {e}")
            return {"success": False, "error": f"Could not process image: {str(e)}"}


ai_service = AIService.get_instance()
