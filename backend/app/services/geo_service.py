import httpx
from typing import Optional
from math import radians, sin, cos, sqrt, atan2
from loguru import logger

from app.config import settings


CITY_COORDINATES: dict[str, tuple[float, float]] = {
    "ahmedabad": (23.0225, 72.5714),
    "gandhinagar": (23.2156, 72.6369),
    "rajkot": (22.3039, 70.8022),
    "surat": (21.1702, 72.8311),
    "vadodara": (22.3072, 73.1812),
    "baroda": (22.3072, 73.1812),
    "bhavnagar": (21.7645, 72.1519),
    "jamnagar": (22.4707, 70.0577),
    "junagadh": (21.5222, 70.4579),
    "anand": (22.5645, 72.9289),
    "nadiad": (22.6916, 72.8634),
    "bharuch": (21.7051, 72.9959),
    "vapi": (20.3893, 72.9106),
    "valsad": (20.5992, 72.9342),
    "mumbai": (19.0760, 72.8777),
    "pune": (18.5204, 73.8567),
    "bangalore": (12.9716, 77.5946),
    "bengaluru": (12.9716, 77.5946),
    "delhi": (28.6139, 77.2090),
    "new delhi": (28.6139, 77.2090),
    "hyderabad": (17.3850, 78.4867),
    "chennai": (13.0827, 80.2707),
    "kolkata": (22.5726, 88.3639),
    "indore": (22.7196, 75.8577),
    "jaipur": (26.9124, 75.7873),
    "kanpur": (26.4499, 80.3319),
    "roorkee": (29.8543, 77.8880),
    "lalkuan": (29.0723, 79.5160),
    "gurgaon": (28.4595, 77.0266),
    "patna": (25.5941, 85.1376),
    "noida": (28.5355, 77.3910),
    "solan": (30.9084, 77.0999),
    "nagpur": (21.1458, 79.0882),
}


def resolve_city_coordinates(city_name: Optional[str], entity_id: Optional[str] = None) -> Optional[tuple[float, float]]:
    if not city_name:
        return None
    
    clean_city = city_name.strip().lower()
    base_coords = None
    for k, v in CITY_COORDINATES.items():
        if k in clean_city or clean_city in k:
            base_coords = v
            break

    if not base_coords:
        return None

    if entity_id:
        import hashlib
        h = int(hashlib.md5(entity_id.encode('utf-8')).hexdigest(), 16)
        lat_offset = (((h % 100) - 50) / 1000.0) * 0.4  # ~1.5 - 4.5 km offset within city
        lng_offset = ((((h // 100) % 100) - 50) / 1000.0) * 0.4
        return (round(base_coords[0] + lat_offset, 4), round(base_coords[1] + lng_offset, 4))
    
    return base_coords


class GeoService:

    async def reverse_geocode(self, lat: float, lng: float) -> dict:
        try:
            # Try Google Maps first
            if settings.GOOGLE_MAPS_API_KEY:
                async with httpx.AsyncClient(timeout=5.0) as client:
                    resp = await client.get(
                        "https://maps.googleapis.com/maps/api/geocode/json",
                        params={"latlng": f"{lat},{lng}", "key": settings.GOOGLE_MAPS_API_KEY},
                    )
                    data = resp.json()
                    if data.get("status") == "OK" and data.get("results"):
                        result = data["results"][0]
                        city, state, country = "", "", ""
                        for comp in result.get("address_components", []):
                            types = comp.get("types", [])
                            if "locality" in types:
                                city = comp["long_name"]
                            elif "administrative_area_level_1" in types:
                                state = comp["long_name"]
                            elif "country" in types:
                                country = comp["long_name"]
                        return {"city": city, "state": state, "country": country}
        except Exception as e:
            logger.warning(f"Google geocode failed: {e}")

        # Fallback: Nominatim (OpenStreetMap)
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                resp = await client.get(
                    "https://nominatim.openstreetmap.org/reverse",
                    params={"lat": lat, "lon": lng, "format": "json"},
                    headers={"User-Agent": "EcoVisionAI/1.0"},
                )
                data = resp.json()
                addr = data.get("address", {})
                return {
                    "city": addr.get("city") or addr.get("town") or addr.get("village") or "",
                    "state": addr.get("state", ""),
                    "country": addr.get("country", ""),
                }
        except Exception as e:
            logger.warning(f"Nominatim geocode failed: {e}")

        return {"city": "", "state": "", "country": ""}

    async def get_nearby_recycling_centers(
        self,
        lat: float,
        lng: float,
        radius_km: float = 10.0,
        waste_category: Optional[str] = None,
        db=None,
    ) -> list:
        from sqlalchemy import select, func
        from app.models.analytics import RecyclingCenter

        if db is not None:
            # Haversine distance filter using PostgreSQL
            lat_r = radians(lat)
            query = select(RecyclingCenter).where(RecyclingCenter.is_active == True)

            result = await db.execute(query)
            all_centers = result.scalars().all()

            centers_with_distance = []
            for c in all_centers:
                dist = self.haversine(lat, lng, c.latitude, c.longitude)
                if dist <= radius_km:
                    if waste_category and waste_category not in (c.accepted_categories or []):
                        continue
                    centers_with_distance.append({
                        "id": str(c.id),
                        "name": c.name,
                        "address": c.address,
                        "latitude": c.latitude,
                        "longitude": c.longitude,
                        "city": c.city,
                        "state": c.state,
                        "center_type": c.center_type,
                        "accepted_categories": c.accepted_categories,
                        "phone": c.phone,
                        "website": c.website,
                        "opening_hours": c.opening_hours,
                        "rating": c.rating,
                        "distance_km": round(dist, 2),
                    })

            centers_with_distance.sort(key=lambda x: x["distance_km"])
            return centers_with_distance[:10]

        # Fallback: Google Maps Places API
        if settings.GOOGLE_MAPS_API_KEY:
            try:
                keyword = "recycling center" if not waste_category else f"{waste_category} recycling"
                async with httpx.AsyncClient(timeout=8.0) as client:
                    resp = await client.get(
                        "https://maps.googleapis.com/maps/api/place/nearbysearch/json",
                        params={
                            "location": f"{lat},{lng}",
                            "radius": int(radius_km * 1000),
                            "keyword": keyword,
                            "key": settings.GOOGLE_MAPS_API_KEY,
                        },
                    )
                    data = resp.json()
                    centers = []
                    for place in data.get("results", [])[:10]:
                        ploc = place.get("geometry", {}).get("location", {})
                        dist = self.haversine(lat, lng, ploc.get("lat", lat), ploc.get("lng", lng))
                        centers.append({
                            "id": place.get("place_id"),
                            "name": place.get("name"),
                            "address": place.get("vicinity"),
                            "latitude": ploc.get("lat"),
                            "longitude": ploc.get("lng"),
                            "rating": place.get("rating"),
                            "distance_km": round(dist, 2),
                            "center_type": "recycling",
                            "accepted_categories": [],
                        })
                    return sorted(centers, key=lambda x: x["distance_km"])
            except Exception as e:
                logger.warning(f"Google Places API failed: {e}")

        return []

    def haversine(self, lat1: float, lng1: float, lat2: float, lng2: float) -> float:
        R = 6371.0
        dlat = radians(lat2 - lat1)
        dlng = radians(lng2 - lng1)
        a = sin(dlat / 2) ** 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlng / 2) ** 2
        return R * 2 * atan2(sqrt(a), sqrt(1 - a))


geo_service = GeoService()
