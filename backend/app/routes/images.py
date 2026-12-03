from typing import Literal

from fastapi import APIRouter, Query

from app.services.image_service import find_gallery, find_image

router = APIRouter(prefix="/images", tags=["images"])


@router.get("")
def image(
    q: str = Query(..., min_length=2, max_length=120, description="Place / hotel name"),
    kind: Literal["place", "city", "hotel"] = "place",
    exclude: str = Query("", max_length=120, description="Words to ignore when matching, e.g. the city name"),
    city: str = Query("", max_length=120),
):
    """Returns {url, source, credit, generic}; url is null when no matching photo exists."""
    return find_image(q, kind, exclude, city)


@router.get("/gallery")
def gallery(q: str = Query(..., min_length=2, max_length=120), count: int = Query(5, ge=1, le=8),
            city: str = Query("", max_length=120, description="Set when q is a place inside this city")):
    """Several real photos of a destination (or of a place inside `city`): {items: [{url, source, credit}]}."""
    return {"items": find_gallery(q, count, city)}
