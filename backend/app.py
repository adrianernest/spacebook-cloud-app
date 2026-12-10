"""SpaceBook Flask REST API backend using JSON/dict storage without a database."""

from pathlib import Path
from flask import Flask, jsonify, request

from config import load_config
from store import load_store, next_id, save_store


def create_app(data_file: Path | None = None) -> Flask:
    """Create and configure the SpaceBook Flask application."""
    cfg = load_config()
    app = Flask(__name__)
    app.config["DATA_FILE"] = data_file or cfg["DATA_FILE"]
    app.config["APP_ENV"] = cfg["APP_ENV"]
    app.config["CORS_ORIGIN"] = cfg["CORS_ORIGIN"]

    def get_store() -> dict:
        return load_store(app.config["DATA_FILE"])

    def persist(store: dict) -> None:
        save_store(store, app.config["DATA_FILE"])

    @app.after_request
    def add_cors_headers(response):
        response.headers["Access-Control-Allow-Origin"] = app.config["CORS_ORIGIN"]
        response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
        return response

    @app.route("/api/health", methods=["GET"])
    def health():
        return jsonify({"status": "ok", "service": "spacebook-backend", "env": app.config["APP_ENV"]}), 200

    # --- Authentication (Committed Features: Register & Login) ---

    @app.route("/api/auth/register", methods=["POST", "OPTIONS"])
    def register():
        if request.method == "OPTIONS":
            return "", 204
        payload = request.get_json(silent=True) or {}
        name = (payload.get("name") or "").strip()
        email = (payload.get("email") or "").strip().lower()
        password = payload.get("password") or ""
        department = (payload.get("department") or "Informatics").strip()

        if not name or not email or not password:
            return jsonify({"error": "name, email, and password are required"}), 400

        store = get_store()
        if any(u["email"].lower() == email for u in store["users"].values()):
            return jsonify({"error": "Email is already registered"}), 409

        user_id = next_id(store["users"], "U")
        user = {
            "user_id": user_id,
            "name": name,
            "email": email,
            "password": password,
            "role": "student",
            "department": department,
        }
        store["users"][user_id] = user
        persist(store)
        safe_user = {k: v for k, v in user.items() if k != "password"}
        return jsonify({"message": "Registration successful", "user": safe_user}), 201

    @app.route("/api/auth/login", methods=["POST", "OPTIONS"])
    def login():
        if request.method == "OPTIONS":
            return "", 204
        payload = request.get_json(silent=True) or {}
        email = (payload.get("email") or "").strip().lower()
        password = payload.get("password") or ""

        if not email or not password:
            return jsonify({"error": "email and password are required"}), 400

        store = get_store()
        for user in store["users"].values():
            if user["email"].lower() == email and user["password"] == password:
                safe_user = {k: v for k, v in user.items() if k != "password"}
                return jsonify({"message": "Login successful", "user": safe_user}), 200
        return jsonify({"error": "Invalid email or password"}), 401

    # --- Generic CRUD Helpers for Simple Entities (Users, Rooms, Equipment) ---

    def handle_collection(entity_key: str, id_field: str, prefix: str, required_fields: list[str], defaults: dict):
        store = get_store()
        collection = store[entity_key]

        if request.method == "GET":
            items = list(collection.values())
            if entity_key == "users":
                items = [{k: v for k, v in item.items() if k != "password"} for item in items]
            return jsonify(items), 200

        payload = request.get_json(silent=True) or {}
        missing = [f for f in required_fields if payload.get(f) in (None, "")]
        if missing:
            return jsonify({"error": f"Missing required fields: {', '.join(missing)}"}), 400

        entity_id = payload.get(id_field) or next_id(collection, prefix)
        if entity_id in collection:
            return jsonify({"error": f"{entity_id} already exists"}), 409

        record = {**defaults, **payload, id_field: entity_id}
        collection[entity_id] = record
        persist(store)
        response_record = {k: v for k, v in record.items() if k != "password"} if entity_key == "users" else record
        return jsonify(response_record), 201

    def handle_item(entity_key: str, item_id: str, id_field: str):
        store = get_store()
        collection = store[entity_key]
        if item_id not in collection:
            return jsonify({"error": f"{item_id} not found"}), 404

        if request.method == "GET":
            record = collection[item_id]
            if entity_key == "users":
                record = {k: v for k, v in record.items() if k != "password"}
            return jsonify(record), 200

        if request.method == "PUT":
            payload = request.get_json(silent=True) or {}
            updated = {**collection[item_id], **payload, id_field: item_id}
            collection[item_id] = updated
            persist(store)
            resp = {k: v for k, v in updated.items() if k != "password"} if entity_key == "users" else updated
            return jsonify(resp), 200

        deleted = collection.pop(item_id)
        persist(store)
        return jsonify({"message": f"{item_id} deleted", "deleted": deleted}), 200

    # --- Users CRUD ---

    @app.route("/api/users", methods=["GET", "POST", "OPTIONS"])
    def users_collection():
        if request.method == "OPTIONS":
            return "", 204
        return handle_collection(
            "users",
            "user_id",
            "U",
            ["name", "email"],
            {"password": "password123", "role": "student", "department": "Informatics"},
        )

    @app.route("/api/users/<user_id>", methods=["GET", "PUT", "DELETE", "OPTIONS"])
    def user_item(user_id: str):
        if request.method == "OPTIONS":
            return "", 204
        return handle_item("users", user_id, "user_id")

    # --- Rooms CRUD ---

    @app.route("/api/rooms", methods=["GET", "POST", "OPTIONS"])
    def rooms_collection():
        if request.method == "OPTIONS":
            return "", 204
        return handle_collection(
            "rooms",
            "room_id",
            "R",
            ["room_name", "building", "capacity"],
            {"is_available": True},
        )

    @app.route("/api/rooms/<room_id>", methods=["GET", "PUT", "DELETE", "OPTIONS"])
    def room_item(room_id: str):
        if request.method == "OPTIONS":
            return "", 204
        return handle_item("rooms", room_id, "room_id")

    # --- Equipment CRUD ---

    @app.route("/api/equipment", methods=["GET", "POST", "OPTIONS"])
    def equipment_collection():
        if request.method == "OPTIONS":
            return "", 204
        return handle_collection(
            "equipment",
            "equipment_id",
            "E",
            ["item_name", "category", "quantity_available"],
            {},
        )

    @app.route("/api/equipment/<equipment_id>", methods=["GET", "PUT", "DELETE", "OPTIONS"])
    def equipment_item(equipment_id: str):
        if request.method == "OPTIONS":
            return "", 204
        return handle_item("equipment", equipment_id, "equipment_id")

    # --- Bookings CRUD & Multi-Entity Operations ---

    @app.route("/api/bookings", methods=["GET", "POST", "OPTIONS"])
    def bookings_collection():
        if request.method == "OPTIONS":
            return "", 204
        store = get_store()

        if request.method == "GET":
            user_filter = request.args.get("user_id")
            bookings = list(store["bookings"].values())
            if user_filter:
                bookings = [b for b in bookings if b["user_id"] == user_filter]
            return jsonify(bookings), 200

        payload = request.get_json(silent=True) or {}
        user_id = payload.get("user_id")
        room_id = payload.get("room_id")
        equipment_id = payload.get("equipment_id") or None
        booking_date = payload.get("booking_date")
        time_slot = payload.get("time_slot")

        if not user_id or not room_id or not booking_date or not time_slot:
            return jsonify({"error": "user_id, room_id, booking_date, and time_slot are required"}), 400

        if user_id not in store["users"]:
            return jsonify({"error": f"User {user_id} not found"}), 404
        if room_id not in store["rooms"]:
            return jsonify({"error": f"Room {room_id} not found"}), 404

        room = store["rooms"][room_id]
        if not room["is_available"]:
            return jsonify({"error": f"Room {room['room_name']} is currently unavailable"}), 409

        if equipment_id:
            if equipment_id not in store["equipment"]:
                return jsonify({"error": f"Equipment {equipment_id} not found"}), 404
            equip = store["equipment"][equipment_id]
            if int(equip["quantity_available"]) <= 0:
                return jsonify({"error": f"Equipment {equip['item_name']} is out of stock"}), 409
            equip["quantity_available"] = int(equip["quantity_available"]) - 1

        room["is_available"] = False
        booking_id = next_id(store["bookings"], "BK")
        booking = {
            "booking_id": booking_id,
            "user_id": user_id,
            "room_id": room_id,
            "equipment_id": equipment_id,
            "booking_date": booking_date,
            "time_slot": time_slot,
            "status": "confirmed",
        }
        store["bookings"][booking_id] = booking
        persist(store)
        return jsonify(booking), 201

    @app.route("/api/bookings/<booking_id>", methods=["GET", "PUT", "DELETE", "OPTIONS"])
    def booking_item(booking_id: str):
        if request.method == "OPTIONS":
            return "", 204
        store = get_store()
        if booking_id not in store["bookings"]:
            return jsonify({"error": f"Booking {booking_id} not found"}), 404

        booking = store["bookings"][booking_id]

        if request.method == "GET":
            return jsonify(booking), 200

        if request.method == "PUT":
            payload = request.get_json(silent=True) or {}
            prev_status = booking["status"]
            new_status = payload.get("status", prev_status)
            booking["booking_date"] = payload.get("booking_date", booking["booking_date"])
            booking["time_slot"] = payload.get("time_slot", booking["time_slot"])
            booking["status"] = new_status

            if prev_status == "confirmed" and new_status == "cancelled":
                _release_booking_resources(store, booking)

            persist(store)
            return jsonify(booking), 200

        # DELETE: remove booking and release room & equipment if it was confirmed
        if booking["status"] == "confirmed":
            _release_booking_resources(store, booking)
        deleted = store["bookings"].pop(booking_id)
        persist(store)
        return jsonify({"message": f"Booking {booking_id} deleted", "deleted": deleted}), 200

    # --- Multi-Entity Dashboard Aggregation Endpoint ---

    @app.route("/api/dashboard", methods=["GET"])
    def dashboard():
        store = get_store()
        user_id = request.args.get("user_id")
        available_rooms = sum(1 for r in store["rooms"].values() if r["is_available"])
        total_equipment = sum(int(e["quantity_available"]) for e in store["equipment"].values())

        enriched_bookings = []
        for b in store["bookings"].values():
            if user_id and b["user_id"] != user_id:
                continue
            user = store["users"].get(b["user_id"], {})
            room = store["rooms"].get(b["room_id"], {})
            equip = store["equipment"].get(b.get("equipment_id") or "", {})
            enriched_bookings.append(
                {
                    **b,
                    "user_name": user.get("name", b["user_id"]),
                    "room_name": room.get("room_name", b["room_id"]),
                    "building": room.get("building", "-"),
                    "equipment_name": equip.get("item_name", "None") if b.get("equipment_id") else "None",
                }
            )

        active_count = sum(1 for b in enriched_bookings if b["status"] == "confirmed")
        return (
            jsonify(
                {
                    "summary": {
                        "available_rooms": available_rooms,
                        "equipment_stock": total_equipment,
                        "active_bookings": active_count,
                    },
                    "rooms": list(store["rooms"].values()),
                    "equipment": list(store["equipment"].values()),
                    "bookings": enriched_bookings,
                }
            ),
            200,
        )

    return app


def _release_booking_resources(store: dict, booking: dict) -> None:
    """Restore room availability and equipment quantity when a booking is cancelled or deleted."""
    room = store["rooms"].get(booking["room_id"])
    if room is not None:
        room["is_available"] = True
    equip_id = booking.get("equipment_id")
    if equip_id and equip_id in store["equipment"]:
        store["equipment"][equip_id]["quantity_available"] = (
            int(store["equipment"][equip_id]["quantity_available"]) + 1
        )


if __name__ == "__main__":
    cfg = load_config()
    app = create_app()
    app.run(host=cfg["HOST"], port=cfg["PORT"], debug=cfg["DEBUG"])
