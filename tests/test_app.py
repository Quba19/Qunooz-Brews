"""End-to-end automated test suite for THE COFFEE CORNER."""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from backend.config import settings  # noqa: E402
from backend.db import init_db  # noqa: E402
from backend.qr_generator import generate_qr_matrix, render_qr_svg  # noqa: E402
from backend.routes import handle_api_request  # noqa: E402


class CoffeeCornerEndToEndTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp_dir = tempfile.TemporaryDirectory()
        self.orig_db_path = settings.DB_PATH
        settings.DB_PATH = Path(self.tmp_dir.name) / "test_coffee.db"
        init_db(settings.DB_PATH, seed_demo=True)

    def tearDown(self) -> None:
        settings.DB_PATH = self.orig_db_path
        self.tmp_dir.cleanup()

    def _call(
        self,
        method: str,
        path: str,
        body: dict | None = None,
        token: str | None = None,
    ) -> tuple[int, dict | str]:
        headers = {}
        if token:
            headers["Authorization"] = f"Bearer {token}"
        raw_body = json.dumps(body).encode("utf-8") if body is not None else b""
        status, payload, _, _ = handle_api_request(
            method, path, headers, raw_body, "http://127.0.0.1:8000"
        )
        return status, payload

    def test_bootstrap_and_12_categories(self) -> None:
        status, data = self._call("GET", "/api/bootstrap")
        self.assertEqual(status, 200)
        assert isinstance(data, dict)
        self.assertEqual(len(data["categories"]), 12)
        self.assertGreaterEqual(len(data["products"]), 16)
        self.assertEqual(len(data["tables"]), 5)
        self.assertEqual(len(data["rewards"]), 5)

    def test_qr_matrix_and_svg_generation(self) -> None:
        matrix = generate_qr_matrix("http://127.0.0.1:8000/?table=T01")
        n = len(matrix)
        self.assertGreaterEqual(n, 21)
        # Top-left finder pattern center 3x3 dark block check
        self.assertEqual(matrix[3][3], 1)
        self.assertEqual(matrix[0][0], 1)
        self.assertEqual(matrix[1][1], 0)

        status, svg = self._call("GET", "/api/tables/T02/qr.svg")
        self.assertEqual(status, 200)
        assert isinstance(svg, str)
        self.assertIn("<svg", svg)
        self.assertIn("Table 02 (T02)", svg)

    def test_rbac_blocks_customer_and_anon_from_admin(self) -> None:
        # Anonymous -> 401
        s_anon, _ = self._call("GET", "/api/admin/overview")
        self.assertEqual(s_anon, 401)

        # Register real customer -> 403 on admin route
        s_reg, reg = self._call(
            "POST",
            "/api/auth/register",
            {"full_name": "Test User", "email": "test.user@example.com", "password": "password123"},
        )
        self.assertEqual(s_reg, 201)
        assert isinstance(reg, dict)
        cust_token = reg["token"]

        s_cust_admin, _ = self._call("GET", "/api/admin/overview", token=cust_token)
        self.assertEqual(s_cust_admin, 403)

    def test_ai_coffee_recommendation(self) -> None:
        status, res = self._call(
            "POST",
            "/api/ai/recommend",
            {
                "temperature": "cold",
                "strength": "medium",
                "sweetness": "sweet",
                "milk": "milk",
                "flavor": "sweet",
                "budget_pkr": 900,
            },
        )
        self.assertEqual(status, 200)
        assert isinstance(res, dict)
        self.assertEqual(res["mode"], "rule-based-demo")
        self.assertEqual(len(res["recommendations"]), 3)
        self.assertIn("explanation", res["recommendations"][0])
        self.assertIn("signature_pairing", res)

    def test_full_customer_order_admin_status_loyalty_and_analytics_workflow(self) -> None:
        # 1. Register live customer
        s_reg, reg = self._call(
            "POST",
            "/api/auth/register",
            {"full_name": "Zoya Raza", "email": "zoya@example.com", "password": "secret123"},
        )
        self.assertEqual(s_reg, 201)
        assert isinstance(reg, dict)
        cust_token = reg["token"]

        # 2. Place a Table T02 order with a standard coffee + 2-in-1 Signature Cup
        _, boot = self._call("GET", "/api/bootstrap")
        assert isinstance(boot, dict)
        spanish = next(p for p in boot["products"] if p["slug"] == "royal-spanish-latte")

        s_ord, ord_res = self._call(
            "POST",
            "/api/orders",
            {
                "customer_name": "Zoya Raza",
                "table_code": "T02",
                "payment_method": "Pay at Counter",
                "notes": "Serve in Reading Corner",
                "items": [
                    {
                        "product_id": spanish["id"],
                        "item_type": "standard",
                        "temperature": "Cold",
                        "cup_size": "Regular",
                        "sugar_level": "Normal",
                        "milk_preference": "Regular Milk",
                        "quantity": 1,
                    },
                    {
                        "item_type": "signature_2in1",
                        "cup_mode": "double",
                        "primary_flavor": "Royal Spanish Latte",
                        "secondary_flavor": "Belgian Dark Mocha",
                        "temperature": "Hot",
                        "cup_size": "Large",
                        "sugar_level": "Less Sugar",
                        "milk_preference": "Oat Milk",
                        "surprise_gift": "Brass Coffee Keychain",
                        "quantity": 1,
                    },
                ],
            },
            token=cust_token,
        )
        self.assertEqual(s_ord, 201)
        assert isinstance(ord_res, dict)
        order = ord_res["order"]
        self.assertEqual(order["table_code"], "T02")
        self.assertEqual(order["is_demo"], 0)
        # 750 + (890 + 90 large + 90 oat = 1070) = 1820
        self.assertEqual(order["total_pkr"], 1820)

        # 3. Demo admin logs in & transitions order status
        s_adm, adm = self._call("POST", "/api/auth/demo-login", {"role": "admin"})
        self.assertEqual(s_adm, 200)
        assert isinstance(adm, dict)
        admin_token = adm["token"]

        # Mark Ready for Pickup -> verify ready notification
        s_rdy, rdy_res = self._call(
            "PATCH",
            f"/api/admin/orders/{order['id']}/status",
            {"status": "Ready for Pickup"},
            token=admin_token,
        )
        self.assertEqual(s_rdy, 200)
        assert isinstance(rdy_res, dict)
        self.assertTrue(rdy_res["order"]["is_ready_notification"])
        self.assertIn("Your coffee is ready!", rdy_res["order"]["notification_message"])

        # Mark Completed -> verify 1 stamp awarded
        s_cmp, cmp_res = self._call(
            "PATCH",
            f"/api/admin/orders/{order['id']}/status",
            {"status": "Completed"},
            token=admin_token,
        )
        self.assertEqual(s_cmp, 200)
        assert isinstance(cmp_res, dict)
        self.assertTrue(cmp_res["stamp_awarded"])

        # Repeat Completed -> prevent duplicate stamp
        s_dup, dup_res = self._call(
            "PATCH",
            f"/api/admin/orders/{order['id']}/status",
            {"status": "Completed"},
            token=admin_token,
        )
        self.assertEqual(s_dup, 200)
        assert isinstance(dup_res, dict)
        self.assertFalse(dup_res["stamp_awarded"])

        s_loy, loy = self._call("GET", "/api/loyalty/me", token=cust_token)
        self.assertEqual(s_loy, 200)
        assert isinstance(loy, dict)
        self.assertEqual(loy["card"]["stamps_count"], 1)

        # 4. Analytics separation check: scope=real should reflect ONLY the 1 live order
        s_an, an_real = self._call("GET", "/api/admin/analytics?scope=real", token=admin_token)
        self.assertEqual(s_an, 200)
        assert isinstance(an_real, dict)
        self.assertEqual(an_real["kpis"]["total_orders"], 1)
        self.assertEqual(an_real["kpis"]["total_revenue_pkr"], 1820)

        # 5. Demo customer (7 stamps) completes 1 order -> reaches 8 -> redeems reward
        _, dc = self._call("POST", "/api/auth/demo-login", {"role": "customer"})
        assert isinstance(dc, dict)
        dc_token = dc["token"]
        _, dc_ord = self._call(
            "POST",
            "/api/orders",
            {
                "table_code": "T01",
                "items": [{"product_id": spanish["id"], "item_type": "standard", "quantity": 1}],
            },
            token=dc_token,
        )
        assert isinstance(dc_ord, dict)
        self._call(
            "PATCH",
            f"/api/admin/orders/{dc_ord['order']['id']}/status",
            {"status": "Completed"},
            token=admin_token,
        )
        _, dc_loy = self._call("GET", "/api/loyalty/me", token=dc_token)
        assert isinstance(dc_loy, dict)
        self.assertEqual(dc_loy["card"]["stamps_count"], 8)

        first_reward_id = dc_loy["rewards"][0]["id"]
        s_red, red_res = self._call(
            "POST", "/api/loyalty/redeem", {"reward_id": first_reward_id}, token=dc_token
        )
        self.assertEqual(s_red, 200)
        assert isinstance(red_res, dict)
        self.assertEqual(red_res["card"]["stamps_count"], 0)
        self.assertEqual(red_res["card"]["rewards_redeemed"], 1)

    def test_admin_menu_and_table_crud(self) -> None:
        _, adm = self._call("POST", "/api/auth/demo-login", {"role": "admin"})
        assert isinstance(adm, dict)
        token = adm["token"]

        _, boot = self._call("GET", "/api/bootstrap")
        assert isinstance(boot, dict)
        cat_id = boot["categories"][0]["id"]

        s_add, added = self._call(
            "POST",
            "/api/admin/products",
            {
                "name": "Kashmiri Pink Espresso Fusion",
                "category_id": cat_id,
                "price_pkr": 840,
                "description": "Pistachio cardamom espresso fusion.",
            },
            token=token,
        )
        self.assertEqual(s_add, 201)
        assert isinstance(added, dict)
        pid = added["product"]["id"]

        s_upd, upd = self._call(
            "PUT",
            f"/api/admin/products/{pid}",
            {"price_pkr": 880, "is_available": False},
            token=token,
        )
        self.assertEqual(s_upd, 200)
        assert isinstance(upd, dict)
        self.assertEqual(upd["product"]["price_pkr"], 880)
        self.assertFalse(upd["product"]["is_available"])

        s_del, _ = self._call("DELETE", f"/api/admin/products/{pid}", token=token)
        self.assertEqual(s_del, 200)

        s_tbl, tbl = self._call(
            "POST",
            "/api/admin/tables",
            {"table_code": "T06", "table_name": "Table 06", "zone": "Balcony", "seats": 2},
            token=token,
        )
        self.assertEqual(s_tbl, 201)
        s_qr, svg = self._call("GET", "/api/tables/T06/qr.svg")
        self.assertEqual(s_qr, 200)
        assert isinstance(svg, str)
        self.assertIn("Table 06 (T06)", svg)


if __name__ == "__main__":
    unittest.main(verbosity=2)
