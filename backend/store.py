"""In-memory dictionary and JSON persistence store for SpaceBook (no external database)."""

from copy import deepcopy
import json
from pathlib import Path

DATA_FILE = Path(__file__).resolve().parent / "data.json"

INITIAL_DATA_STORE = {
    "users": {
        "U-01": {
            "user_id": "U-01",
            "name": "Budi Santoso",
            "email": "budi@student.telkomuniversity.ac.id",
            "password": "password123",
            "role": "student",
            "department": "Informatics",
        },
        "U-02": {
            "user_id": "U-02",
            "name": "Admin Kampus",
            "email": "admin@telkomuniversity.ac.id",
            "password": "admin123",
            "role": "admin",
            "department": "IT Facilities",
        },
    },
    "rooms": {
        "R-201": {
            "room_id": "R-201",
            "room_name": "Room A-201",
            "building": "TULT Lt. 2",
            "capacity": 6,
            "is_available": True,
        },
        "R-104": {
            "room_id": "R-104",
            "room_name": "Room B-104",
            "building": "GKU Lt. 1",
            "capacity": 10,
            "is_available": False,
        },
        "R-501": {
            "room_id": "R-501",
            "room_name": "Innovation Lab C",
            "building": "TULT Lt. 5",
            "capacity": 4,
            "is_available": True,
        },
    },
    "equipment": {
        "E-01": {
            "equipment_id": "E-01",
            "item_name": "HDMI Projector",
            "category": "Presentation",
            "quantity_available": 3,
        },
        "E-02": {
            "equipment_id": "E-02",
            "item_name": "Portable Whiteboard",
            "category": "Study Kit",
            "quantity_available": 5,
        },
    },
    "bookings": {
        "BK-101": {
            "booking_id": "BK-101",
            "user_id": "U-01",
            "room_id": "R-104",
            "equipment_id": "E-01",
            "booking_date": "2026-12-10",
            "time_slot": "13:00-15:00",
            "status": "confirmed",
        }
    },
}


def load_store(data_file: Path = DATA_FILE) -> dict:
    """Load store from JSON file, or initialize it from the hardcoded dictionary."""
    if data_file.exists():
        with data_file.open("r", encoding="utf-8") as f:
            return json.load(f)
    store = deepcopy(INITIAL_DATA_STORE)
    save_store(store, data_file)
    return store


def save_store(store: dict, data_file: Path = DATA_FILE) -> None:
    """Persist the dictionary state to a local JSON file."""
    with data_file.open("w", encoding="utf-8") as f:
        json.dump(store, f, indent=2, ensure_ascii=False)


def next_id(collection: dict, prefix: str) -> str:
    """Generate a sequential entity ID (e.g., U-03, BK-102) from existing keys."""
    max_num = 0
    for key in collection:
        if key.startswith(f"{prefix}-"):
            suffix = key[len(prefix) + 1 :]
            if suffix.isdigit():
                max_num = max(max_num, int(suffix))
    width = 3 if prefix == "BK" else 2
    return f"{prefix}-{max_num + 1:0{width}d}"
