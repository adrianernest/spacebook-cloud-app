"""Unit and integration tests for the SpaceBook HTTP REST API."""

import tempfile
import unittest
from pathlib import Path

from app import create_app


class SpaceBookApiTests(unittest.TestCase):
    def setUp(self):
        self.tmp_dir = tempfile.TemporaryDirectory()
        self.data_file = Path(self.tmp_dir.name) / "test_data.json"
        self.app = create_app(data_file=self.data_file)
        self.client = self.app.test_client()

    def tearDown(self):
        self.tmp_dir.cleanup()

    def test_health_and_auth_flow(self):
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json()["status"], "ok")

        reg = self.client.post(
            "/api/auth/register",
            json={
                "name": "Siti Rahma",
                "email": "siti@student.telkomuniversity.ac.id",
                "password": "secret",
                "department": "Informatics",
            },
        )
        self.assertEqual(reg.status_code, 201)
        user_id = reg.get_json()["user"]["user_id"]

        login = self.client.post(
            "/api/auth/login",
            json={"email": "siti@student.telkomuniversity.ac.id", "password": "secret"},
        )
        self.assertEqual(login.status_code, 200)
        self.assertEqual(login.get_json()["user"]["user_id"], user_id)

    def test_crud_and_multi_entity_booking_lifecycle(self):
        # Create room & equipment
        room_res = self.client.post(
            "/api/rooms",
            json={"room_name": "Lab D-302", "building": "TULT Lt. 3", "capacity": 8},
        )
        self.assertEqual(room_res.status_code, 201)
        room_id = room_res.get_json()["room_id"]

        eq_res = self.client.post(
            "/api/equipment",
            json={"item_name": "Wireless Mic", "category": "Audio", "quantity_available": 2},
        )
        self.assertEqual(eq_res.status_code, 201)
        eq_id = eq_res.get_json()["equipment_id"]

        # Multi-entity booking: User + Room + Equipment -> Booking
        bk_res = self.client.post(
            "/api/bookings",
            json={
                "user_id": "U-01",
                "room_id": room_id,
                "equipment_id": eq_id,
                "booking_date": "2026-12-15",
                "time_slot": "09:00-11:00",
            },
        )
        self.assertEqual(bk_res.status_code, 201)
        bk_id = bk_res.get_json()["booking_id"]

        # Verify room marked unavailable & equipment stock decremented
        self.assertFalse(self.client.get(f"/api/rooms/{room_id}").get_json()["is_available"])
        self.assertEqual(self.client.get(f"/api/equipment/{eq_id}").get_json()["quantity_available"], 1)

        # Verify dashboard aggregation joins entity fields
        dash = self.client.get("/api/dashboard?user_id=U-01").get_json()
        joined = [b for b in dash["bookings"] if b["booking_id"] == bk_id][0]
        self.assertEqual(joined["room_name"], "Lab D-302")
        self.assertEqual(joined["equipment_name"], "Wireless Mic")

        # Update booking time slot
        upd = self.client.put(f"/api/bookings/{bk_id}", json={"time_slot": "10:00-12:00"})
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.get_json()["time_slot"], "10:00-12:00")

        # Delete booking -> restores room availability & equipment stock
        del_res = self.client.delete(f"/api/bookings/{bk_id}")
        self.assertEqual(del_res.status_code, 200)
        self.assertTrue(self.client.get(f"/api/rooms/{room_id}").get_json()["is_available"])
        self.assertEqual(self.client.get(f"/api/equipment/{eq_id}").get_json()["quantity_available"], 2)

    def test_twelve_factor_env_config(self):
        import os
        from config import load_config

        old_env = {k: os.environ.get(k) for k in ("APP_ENV", "SPACEBOOK_PORT")}
        try:
            os.environ["APP_ENV"] = "staging"
            os.environ["SPACEBOOK_PORT"] = "5055"
            cfg = load_config(Path(self.tmp_dir.name) / "nonexistent.env")
            self.assertEqual(cfg["APP_ENV"], "staging")
            self.assertEqual(cfg["PORT"], 5055)
        finally:
            for k, v in old_env.items():
                if v is None:
                    os.environ.pop(k, None)
                else:
                    os.environ[k] = v


if __name__ == "__main__":
    unittest.main()
