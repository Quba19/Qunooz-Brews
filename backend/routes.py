"""REST API router, authentication guards, loyalty automation, and live order events."""

from __future__ import annotations

import json
import re
import secrets
import sqlite3
import threading
import time
from collections import defaultdict
from datetime import datetime
from typing import Any
from urllib.parse import parse_qs, urlparse

from backend.ai_engine import compute_business_analytics, recommend_coffee
from backend.auth import (
    create_session_token,
    hash_password,
    verify_password,
    verify_session_token,
)
from backend.config import settings
from backend.db import get_cafe_settings, get_connection, init_db
from backend.qr_generator import render_qr_svg


class OrderEventBus:
    """Thread-safe pub/sub bus for real-time order status updates via SSE."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._subscribers: dict[str, list[threading.Condition]] = defaultdict(list)
        self._latest: dict[str, dict[str, Any]] = {}

    def publish(self, channel: str, payload: dict[str, Any]) -> None:
        with self._lock:
            self._latest[channel] = payload
            for cond in list(self._subscribers.get(channel, [])):
                with cond:
                    cond.notify_all()

    def wait_for_update(self, channel: str, timeout: float = 15.0) -> dict[str, Any] | None:
        cond = threading.Condition()
        with self._lock:
            self._subscribers[channel].append(cond)
        try:
            with cond:
                notified = cond.wait(timeout=timeout)
            if not notified:
                return None
            with self._lock:
                return self._latest.get(channel)
        finally:
            with self._lock:
                subs = self._subscribers.get(channel, [])
                if cond in subs:
                    subs.remove(cond)


event_bus = OrderEventBus()

ALLOWED_ORDER_STATUSES = {
    "Order Received",
    "Preparing",
    "Ready for Pickup",
    "Completed",
    "Rejected",
}

SIZE_DELTAS_PKR = {
    "Single": 0,
    "Double": 120,
    "Small": -60,
    "Regular": 0,
    "Large": 90,
}

MILK_DELTAS_PKR = {
    "Regular Milk": 0,
    "Skim Milk": 0,
    "No Milk": 0,
    "Oat Milk": 90,
    "Almond Milk": 90,
}


def _slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug or f"item-{secrets.token_hex(3)}"


def _extract_token(headers: Any) -> str | None:
    auth = headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        return auth[7:].strip()
    cookie_header = headers.get("Cookie", "")
    for part in cookie_header.split(";"):
        part = part.strip()
        if part.startswith("tcc_session="):
            return part[len("tcc_session="):].strip()
    return None


def get_current_user(conn: sqlite3.Connection, headers: Any) -> dict[str, Any] | None:
    token = _extract_token(headers)
    if not token:
        return None
    claims = verify_session_token(token)
    if not claims:
        return None
    row = conn.execute(
        "SELECT id, full_name, email, phone, role, is_demo, created_at FROM users WHERE id = ?",
        (claims["uid"],),
    ).fetchone()
    return dict(row) if row else None


def _ensure_loyalty_card(conn: sqlite3.Connection, user_id: int) -> dict[str, Any]:
    card = conn.execute(
        "SELECT * FROM loyalty_cards WHERE user_id = ?", (user_id,)
    ).fetchone()
    if not card:
        cur = conn.execute(
            """
            INSERT INTO loyalty_cards (user_id, card_number, stamps_count, total_lifetime_stamps, rewards_redeemed)
            VALUES (?, ?, 0, 0, 0)
            """,
            (user_id, f"TCC-VIP-{1000 + int(user_id)}"),
        )
        card = conn.execute(
            "SELECT * FROM loyalty_cards WHERE id = ?", (cur.lastrowid,)
        ).fetchone()
    return dict(card)


def _serialize_order(conn: sqlite3.Connection, order_row: sqlite3.Row | dict[str, Any]) -> dict[str, Any]:
    o = dict(order_row)
    items = conn.execute(
        "SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC", (o["id"],)
    ).fetchall()
    o["items"] = [dict(i) for i in items]
    o["is_ready_notification"] = o["status"] == "Ready for Pickup"
    if o["status"] == "Ready for Pickup":
        o["notification_message"] = "Your coffee is ready! Please collect your order from the counter."
    else:
        o["notification_message"] = ""
    return o


def _award_loyalty_stamp_if_eligible(conn: sqlite3.Connection, order_row: dict[str, Any]) -> bool:
    """Award 1 stamp for a Completed order with an associated customer, preventing duplicates."""
    if order_row["status"] != "Completed" or not order_row["user_id"]:
        return False
    existing = conn.execute(
        "SELECT id FROM loyalty_stamps WHERE order_id = ?", (order_row["id"],)
    ).fetchone()
    if existing:
        return False
    card = _ensure_loyalty_card(conn, int(order_row["user_id"]))
    new_count = int(card["stamps_count"]) + 1
    new_lifetime = int(card["total_lifetime_stamps"]) + 1
    conn.execute(
        """
        UPDATE loyalty_cards
        SET stamps_count = ?, total_lifetime_stamps = ?, updated_at = datetime('now')
        WHERE id = ?
        """,
        (new_count, new_lifetime, card["id"]),
    )
    conn.execute(
        """
        INSERT INTO loyalty_stamps (loyalty_card_id, order_id, stamp_index)
        VALUES (?, ?, ?)
        """,
        (card["id"], order_row["id"], new_lifetime),
    )
    return True


def _serialize_product(row: sqlite3.Row) -> dict[str, Any]:
    d = dict(row)
    d["sizes"] = json.loads(d.pop("sizes_json", '["Regular"]'))
    d["hot_available"] = bool(d["hot_available"])
    d["cold_available"] = bool(d["cold_available"])
    d["milk_based"] = bool(d["milk_based"])
    d["is_bestseller"] = bool(d["is_bestseller"])
    d["is_signature_flavor"] = bool(d["is_signature_flavor"])
    d["is_available"] = bool(d["is_available"])
    return d


def handle_api_request(
    method: str,
    raw_path: str,
    headers: Any,
    body_bytes: bytes,
    host_origin: str,
) -> tuple[int, dict[str, Any] | str, str, list[str]]:
    """Process an API request and return (status_code, payload_or_text, content_type, set_cookies)."""
    parsed = urlparse(raw_path)
    path = parsed.path.rstrip("/") or "/"
    query = parse_qs(parsed.query)
    cookies_out: list[str] = []

    payload: dict[str, Any] = {}
    if body_bytes:
        try:
            payload = json.loads(body_bytes.decode("utf-8"))
            if not isinstance(payload, dict):
                return 400, {"error": "JSON body must be an object"}, "application/json", cookies_out
        except (UnicodeDecodeError, json.JSONDecodeError):
            return 400, {"error": "Invalid JSON request body"}, "application/json", cookies_out

    conn = get_connection()
    try:
        user = get_current_user(conn, headers)

        # ---- HEALTH & BOOTSTRAP ----
        if method == "GET" and path == "/api/health":
            return 200, {"ok": True, "service": "THE COFFEE CORNER API", "gemini_configured": settings.gemini_configured}, "application/json", cookies_out

        if method == "GET" and path == "/api/bootstrap":
            cafe_cfg = get_cafe_settings(conn)
            cats = [dict(r) for r in conn.execute("SELECT * FROM categories ORDER BY display_order ASC").fetchall()]
            prods = [
                _serialize_product(r)
                for r in conn.execute(
                    """
                    SELECT p.*, c.name AS category_name, c.slug AS category_slug
                    FROM products p
                    JOIN categories c ON p.category_id = c.id
                    ORDER BY c.display_order ASC, p.is_bestseller DESC, p.id ASC
                    """
                ).fetchall()
            ]
            tables = [dict(r) for r in conn.execute("SELECT * FROM cafe_tables ORDER BY table_code ASC").fetchall()]
            rewards = [dict(r) for r in conn.execute("SELECT * FROM rewards WHERE is_active = 1 ORDER BY id ASC").fetchall()]
            feedback = [
                dict(r)
                for r in conn.execute("SELECT * FROM feedback ORDER BY created_at DESC, id DESC LIMIT 12").fetchall()
            ]
            favorites: list[int] = []
            if user:
                favorites = [
                    r["product_id"]
                    for r in conn.execute(
                        "SELECT product_id FROM customer_favorites WHERE user_id = ?", (user["id"],)
                    ).fetchall()
                ]
            return 200, {
                "settings": cafe_cfg,
                "user": user,
                "favorites": favorites,
                "categories": cats,
                "products": prods,
                "tables": tables,
                "rewards": rewards,
                "feedback": feedback,
            }, "application/json", cookies_out

        # ---- AUTHENTICATION ----
        if method == "POST" and path == "/api/auth/register":
            full_name = str(payload.get("full_name", "")).strip()
            email = str(payload.get("email", "")).strip().lower()
            phone = str(payload.get("phone", "")).strip()
            password = str(payload.get("password", ""))
            if len(full_name) < 2:
                return 400, {"error": "Please enter your full name."}, "application/json", cookies_out
            if "@" not in email or "." not in email:
                return 400, {"error": "Please enter a valid email address."}, "application/json", cookies_out
            if len(password) < 6:
                return 400, {"error": "Password must be at least 6 characters long."}, "application/json", cookies_out

            existing = conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
            if existing:
                return 409, {"error": "An account with this email already exists."}, "application/json", cookies_out

            cur = conn.execute(
                """
                INSERT INTO users (full_name, email, phone, password_hash, role, is_demo)
                VALUES (?, ?, ?, ?, 'customer', 0)
                """,
                (full_name, email, phone, hash_password(password)),
            )
            uid = int(cur.lastrowid)
            _ensure_loyalty_card(conn, uid)
            conn.commit()
            token = create_session_token(uid, "customer", email)
            cookies_out.append(f"tcc_session={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800")
            new_user = dict(
                conn.execute(
                    "SELECT id, full_name, email, phone, role, is_demo, created_at FROM users WHERE id = ?",
                    (uid,),
                ).fetchone()
            )
            return 201, {"user": new_user, "token": token}, "application/json", cookies_out

        if method == "POST" and path == "/api/auth/login":
            email = str(payload.get("email", "")).strip().lower()
            password = str(payload.get("password", ""))
            row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
            if not row or not verify_password(password, row["password_hash"]):
                return 401, {"error": "Invalid email or password."}, "application/json", cookies_out

            token = create_session_token(int(row["id"]), row["role"], row["email"])
            cookies_out.append(f"tcc_session={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800")
            user_out = {
                k: row[k]
                for k in ("id", "full_name", "email", "phone", "role", "is_demo", "created_at")
            }
            return 200, {"user": user_out, "token": token}, "application/json", cookies_out

        if method == "POST" and path == "/api/auth/demo-login":
            if not settings.DEMO_MODE:
                return 403, {"error": "Demo login is disabled when DEMO_MODE=false."}, "application/json", cookies_out
            role = str(payload.get("role", "customer")).strip().lower()
            target_email = (
                "admin@thecoffeecorner.pk" if role == "admin" else "ayesha.demo@thecoffeecorner.pk"
            )
            row = conn.execute("SELECT * FROM users WHERE email = ?", (target_email,)).fetchone()
            if not row:
                return 404, {"error": "Demo account not found."}, "application/json", cookies_out
            token = create_session_token(int(row["id"]), row["role"], row["email"])
            cookies_out.append(f"tcc_session={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800")
            user_out = {
                k: row[k]
                for k in ("id", "full_name", "email", "phone", "role", "is_demo", "created_at")
            }
            return 200, {"user": user_out, "token": token}, "application/json", cookies_out

        if method == "POST" and path == "/api/auth/logout":
            cookies_out.append("tcc_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0")
            return 200, {"ok": True}, "application/json", cookies_out

        if method == "GET" and path == "/api/auth/me":
            if not user:
                return 401, {"error": "Not authenticated."}, "application/json", cookies_out
            return 200, {"user": user}, "application/json", cookies_out

        # ---- MENU & FAVORITES ----
        if method == "GET" and path == "/api/menu":
            prods = [
                _serialize_product(r)
                for r in conn.execute(
                    """
                    SELECT p.*, c.name AS category_name, c.slug AS category_slug
                    FROM products p
                    JOIN categories c ON p.category_id = c.id
                    ORDER BY c.display_order ASC, p.is_bestseller DESC, p.id ASC
                    """
                ).fetchall()
            ]
            return 200, {"products": prods}, "application/json", cookies_out

        fav_match = re.fullmatch(r"/api/favorites/(\d+)", path)
        if fav_match and method == "POST":
            if not user:
                return 401, {"error": "Please sign in to save favorite coffees."}, "application/json", cookies_out
            pid = int(fav_match.group(1))
            exists = conn.execute(
                "SELECT 1 FROM customer_favorites WHERE user_id = ? AND product_id = ?",
                (user["id"], pid),
            ).fetchone()
            if exists:
                conn.execute(
                    "DELETE FROM customer_favorites WHERE user_id = ? AND product_id = ?",
                    (user["id"], pid),
                )
                saved = False
            else:
                conn.execute(
                    "INSERT OR IGNORE INTO customer_favorites (user_id, product_id) VALUES (?, ?)",
                    (user["id"], pid),
                )
                saved = True
            conn.commit()
            return 200, {"product_id": pid, "favorited": saved}, "application/json", cookies_out

        # ---- TABLE QR CODES ----
        if method == "GET" and path == "/api/tables":
            tables = [
                dict(r)
                for r in conn.execute("SELECT * FROM cafe_tables ORDER BY table_code ASC").fetchall()
            ]
            return 200, {"tables": tables}, "application/json", cookies_out

        qr_match = re.fullmatch(r"/api/tables/([A-Za-z0-9_-]+)/qr\.svg", path)
        if qr_match and method == "GET":
            code = qr_match.group(1).upper()
            tbl = conn.execute(
                "SELECT * FROM cafe_tables WHERE UPPER(table_code) = ?", (code,)
            ).fetchone()
            if not tbl:
                return 404, {"error": "Table not found."}, "application/json", cookies_out
            base_url = query.get("base_url", [host_origin])[0].rstrip("/")
            target_url = f"{base_url}/?table={tbl['table_code']}"
            svg = render_qr_svg(target_url, label=f"{tbl['table_name']} ({tbl['table_code']})")
            return 200, svg, "image/svg+xml; charset=utf-8", cookies_out

        # ---- AI COFFEE RECOMMENDATION ASSISTANT ----
        if method == "POST" and path == "/api/ai/recommend":
            res = recommend_coffee(conn, payload)
            return 200, res, "application/json", cookies_out

        # ---- ORDERS & TRACKING ----
        if method == "POST" and path == "/api/orders":
            items = payload.get("items", [])
            if not isinstance(items, list) or not items:
                return 400, {"error": "Your cart is empty. Add at least one coffee before placing an order."}, "application/json", cookies_out

            customer_name = str(payload.get("customer_name", "")).strip() or (
                user["full_name"] if user else "Walk-in / Table Guest"
            )
            customer_phone = str(payload.get("customer_phone", "")).strip() or (
                user["phone"] if user else ""
            )
            table_code = str(payload.get("table_code", "")).strip().upper()
            payment_method = str(payload.get("payment_method", "Pay at Counter")).strip()
            if payment_method not in ("Pay at Counter", "Cash on Pickup"):
                payment_method = "Pay at Counter"
            notes = str(payload.get("notes", "")).strip()[:500]

            table_id = None
            if table_code:
                trow = conn.execute(
                    "SELECT id, table_code, is_active FROM cafe_tables WHERE UPPER(table_code) = ?",
                    (table_code,),
                ).fetchone()
                if trow:
                    table_id = trow["id"]
                    table_code = trow["table_code"]

            cafe_cfg = get_cafe_settings(conn)
            base_single = int(cafe_cfg.get("signature_base_single_pkr", 650))
            base_double = int(cafe_cfg.get("signature_base_double_pkr", 890))

            prepared_items: list[dict[str, Any]] = []
            subtotal = 0

            for raw_item in items:
                if not isinstance(raw_item, dict):
                    return 400, {"error": "Invalid order item format."}, "application/json", cookies_out
                qty = max(1, min(20, int(raw_item.get("quantity", 1))))
                temp = "Cold" if str(raw_item.get("temperature", "Hot")).lower() == "cold" else "Hot"
                cup_size = str(raw_item.get("cup_size", "Regular"))
                if cup_size not in SIZE_DELTAS_PKR:
                    cup_size = "Regular"
                sugar_level = str(raw_item.get("sugar_level", "Normal"))
                milk_pref = str(raw_item.get("milk_preference", "Regular Milk"))
                milk_delta = MILK_DELTAS_PKR.get(milk_pref, 0)
                size_delta = SIZE_DELTAS_PKR.get(cup_size, 0)

                item_type = str(raw_item.get("item_type", "standard"))
                if item_type == "signature_2in1":
                    cup_mode = "double" if str(raw_item.get("cup_mode", "double")) == "double" else "single"
                    primary_flavor = str(raw_item.get("primary_flavor", "Royal Spanish Latte")).strip() or "Royal Spanish Latte"
                    secondary_flavor = (
                        str(raw_item.get("secondary_flavor", "Belgian Dark Mocha")).strip()
                        if cup_mode == "double"
                        else ""
                    )
                    gift = str(raw_item.get("surprise_gift", "Brass Coffee Keychain")).strip() or "Brass Coffee Keychain"
                    unit_price = max(350, (base_double if cup_mode == "double" else base_single) + size_delta + milk_delta)
                    item_name = (
                        f"Signature 2-in-1 Cup ({primary_flavor} + {secondary_flavor})"
                        if cup_mode == "double"
                        else f"Signature Single Cup ({primary_flavor})"
                    )
                    pid = raw_item.get("product_id")
                else:
                    pid = raw_item.get("product_id")
                    if not pid:
                        return 400, {"error": "Missing product_id for menu item."}, "application/json", cookies_out
                    prod = conn.execute(
                        "SELECT * FROM products WHERE id = ? AND is_available = 1", (int(pid),)
                    ).fetchone()
                    if not prod:
                        return 400, {"error": "Selected coffee item is currently unavailable."}, "application/json", cookies_out
                    cup_mode = "single"
                    primary_flavor = prod["name"]
                    secondary_flavor = ""
                    gift = ""
                    unit_price = max(250, int(prod["price_pkr"]) + size_delta + milk_delta)
                    item_name = prod["name"]

                line_total = unit_price * qty
                subtotal += line_total
                prepared_items.append({
                    "product_id": int(pid) if pid else None,
                    "item_type": item_type,
                    "item_name": item_name,
                    "cup_mode": cup_mode,
                    "primary_flavor": primary_flavor,
                    "secondary_flavor": secondary_flavor,
                    "temperature": temp,
                    "cup_size": cup_size,
                    "sugar_level": sugar_level,
                    "milk_preference": milk_pref,
                    "surprise_gift": gift,
                    "quantity": qty,
                    "unit_price_pkr": unit_price,
                    "line_total_pkr": line_total,
                })

            order_code = f"TCC-{datetime.now().strftime('%m%d')}-{secrets.token_hex(2).upper()}"
            is_demo_order = 1 if (user and user.get("is_demo")) else 0

            cur = conn.execute(
                """
                INSERT INTO orders (
                    order_code, user_id, table_id, table_code, customer_name, customer_phone,
                    status, payment_method, subtotal_pkr, discount_pkr, total_pkr, notes, is_demo
                ) VALUES (?, ?, ?, ?, ?, ?, 'Order Received', ?, ?, 0, ?, ?, ?)
                """,
                (
                    order_code,
                    user["id"] if user else None,
                    table_id,
                    table_code,
                    customer_name,
                    customer_phone,
                    payment_method,
                    subtotal,
                    subtotal,
                    notes,
                    is_demo_order,
                ),
            )
            order_id = int(cur.lastrowid)
            for pi in prepared_items:
                conn.execute(
                    """
                    INSERT INTO order_items (
                        order_id, product_id, item_type, item_name, cup_mode,
                        primary_flavor, secondary_flavor, temperature, cup_size,
                        sugar_level, milk_preference, surprise_gift, quantity,
                        unit_price_pkr, line_total_pkr
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        order_id, pi["product_id"], pi["item_type"], pi["item_name"], pi["cup_mode"],
                        pi["primary_flavor"], pi["secondary_flavor"], pi["temperature"], pi["cup_size"],
                        pi["sugar_level"], pi["milk_preference"], pi["surprise_gift"], pi["quantity"],
                        pi["unit_price_pkr"], pi["line_total_pkr"],
                    ),
                )
            conn.commit()
            created = _serialize_order(
                conn, conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
            )
            event_bus.publish("admin_orders", {"event": "new_order", "order": created})
            event_bus.publish(f"order:{order_code}", created)
            return 201, {"order": created}, "application/json", cookies_out

        track_match = re.fullmatch(r"/api/orders/track/([A-Za-z0-9-]+)", path)
        if track_match and method == "GET":
            code = track_match.group(1).upper()
            row = conn.execute(
                "SELECT * FROM orders WHERE UPPER(order_code) = ?", (code,)
            ).fetchone()
            if not row:
                return 404, {"error": f"Order '{code}' was not found."}, "application/json", cookies_out
            return 200, {"order": _serialize_order(conn, row)}, "application/json", cookies_out

        if method == "GET" and path == "/api/orders/my":
            if not user:
                return 401, {"error": "Please sign in to view your orders."}, "application/json", cookies_out
            rows = conn.execute(
                "SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 30",
                (user["id"],),
            ).fetchall()
            return 200, {"orders": [_serialize_order(conn, r) for r in rows]}, "application/json", cookies_out

        # ---- LOYALTY CARD & REWARDS ----
        if method == "GET" and path == "/api/loyalty/me":
            if not user:
                return 401, {"error": "Please sign in to access your vintage loyalty card."}, "application/json", cookies_out
            card = _ensure_loyalty_card(conn, int(user["id"]))
            conn.commit()
            stamps = [
                dict(r)
                for r in conn.execute(
                    "SELECT * FROM loyalty_stamps WHERE loyalty_card_id = ? ORDER BY id DESC LIMIT 24",
                    (card["id"],),
                ).fetchall()
            ]
            redemptions = [
                dict(r)
                for r in conn.execute(
                    "SELECT * FROM reward_redemptions WHERE loyalty_card_id = ? ORDER BY id DESC LIMIT 12",
                    (card["id"],),
                ).fetchall()
            ]
            rewards = [
                dict(r)
                for r in conn.execute("SELECT * FROM rewards WHERE is_active = 1 ORDER BY id ASC").fetchall()
            ]
            return 200, {
                "card": card,
                "stamps": stamps,
                "redemptions": redemptions,
                "rewards": rewards,
                "stamps_target": 8,
            }, "application/json", cookies_out

        if method == "POST" and path == "/api/loyalty/redeem":
            if not user:
                return 401, {"error": "Please sign in to redeem a reward."}, "application/json", cookies_out
            reward_id = int(payload.get("reward_id", 0))
            reward = conn.execute(
                "SELECT * FROM rewards WHERE id = ? AND is_active = 1", (reward_id,)
            ).fetchone()
            if not reward:
                return 404, {"error": "Selected reward is not available."}, "application/json", cookies_out
            card = _ensure_loyalty_card(conn, int(user["id"]))
            req_stamps = int(reward["stamps_required"])
            if int(card["stamps_count"]) < req_stamps:
                return 400, {
                    "error": f"You need {req_stamps} stamps to unlock '{reward['title']}'. You currently have {card['stamps_count']}."
                }, "application/json", cookies_out

            new_stamps = int(card["stamps_count"]) - req_stamps
            new_redeemed = int(card["rewards_redeemed"]) + 1
            conn.execute(
                """
                UPDATE loyalty_cards
                SET stamps_count = ?, rewards_redeemed = ?, updated_at = datetime('now')
                WHERE id = ?
                """,
                (new_stamps, new_redeemed, card["id"]),
            )
            conn.execute(
                """
                INSERT INTO reward_redemptions (loyalty_card_id, reward_id, reward_title)
                VALUES (?, ?, ?)
                """,
                (card["id"], reward["id"], reward["title"]),
            )
            conn.commit()
            voucher = f"GIFT-{secrets.token_hex(3).upper()}"
            updated_card = dict(conn.execute("SELECT * FROM loyalty_cards WHERE id = ?", (card["id"],)).fetchone())
            return 200, {
                "message": f"Reward '{reward['title']}' unlocked! Show voucher {voucher} at the counter.",
                "voucher_code": voucher,
                "card": updated_card,
            }, "application/json", cookies_out

        # ---- FEEDBACK ----
        if method == "GET" and path == "/api/feedback":
            rows = [
                dict(r)
                for r in conn.execute("SELECT * FROM feedback ORDER BY created_at DESC, id DESC LIMIT 25").fetchall()
            ]
            return 200, {"feedback": rows}, "application/json", cookies_out

        if method == "POST" and path == "/api/feedback":
            cname = str(payload.get("customer_name", "")).strip() or (
                user["full_name"] if user else "Guest Coffee Lover"
            )
            rating = int(payload.get("rating", 5))
            comment = str(payload.get("comment", "")).strip()
            corner = str(payload.get("favorite_corner", "Signature 2-in-1 Cup")).strip()
            if not (1 <= rating <= 5):
                return 400, {"error": "Rating must be between 1 and 5 stars."}, "application/json", cookies_out
            if len(comment) < 5:
                return 400, {"error": "Please write a brief review (at least 5 characters)."}, "application/json", cookies_out
            cur = conn.execute(
                """
                INSERT INTO feedback (user_id, customer_name, rating, comment, favorite_corner, is_demo)
                VALUES (?, ?, ?, ?, ?, 0)
                """,
                (user["id"] if user else None, cname, rating, comment, corner),
            )
            conn.commit()
            saved_fb = dict(conn.execute("SELECT * FROM feedback WHERE id = ?", (cur.lastrowid,)).fetchone())
            return 201, {"feedback": saved_fb}, "application/json", cookies_out

        # ---- ADMIN ENDPOINTS (RBAC PROTECTED) ----
        if path.startswith("/api/admin"):
            if not user:
                return 401, {"error": "Authentication required for admin dashboard."}, "application/json", cookies_out
            if user["role"] != "admin":
                return 403, {"error": "Forbidden: Admin privileges required."}, "application/json", cookies_out

            if method == "GET" and path == "/api/admin/overview":
                orders_rows = conn.execute(
                    "SELECT * FROM orders ORDER BY created_at DESC, id DESC"
                ).fetchall()
                orders = [_serialize_order(conn, r) for r in orders_rows]
                analytics = compute_business_analytics(conn, scope="all")
                loyalty_cards = [
                    dict(r)
                    for r in conn.execute(
                        """
                        SELECT lc.*, u.full_name, u.email, u.is_demo
                        FROM loyalty_cards lc
                        JOIN users u ON lc.user_id = u.id
                        ORDER BY lc.total_lifetime_stamps DESC
                        """
                    ).fetchall()
                ]
                rewards = [dict(r) for r in conn.execute("SELECT * FROM rewards ORDER BY id ASC").fetchall()]
                return 200, {
                    "orders": orders,
                    "analytics": analytics,
                    "loyalty_cards": loyalty_cards,
                    "rewards": rewards,
                    "settings": get_cafe_settings(conn),
                }, "application/json", cookies_out

            if method == "GET" and path == "/api/admin/analytics":
                scope = query.get("scope", ["all"])[0]
                if scope not in ("all", "real", "demo"):
                    scope = "all"
                return 200, compute_business_analytics(conn, scope=scope), "application/json", cookies_out

            if method == "GET" and path == "/api/admin/orders":
                rows = conn.execute(
                    "SELECT * FROM orders ORDER BY created_at DESC, id DESC LIMIT 100"
                ).fetchall()
                return 200, {"orders": [_serialize_order(conn, r) for r in rows]}, "application/json", cookies_out

            order_status_match = re.fullmatch(r"/api/admin/orders/(\d+)/status", path)
            if order_status_match and method == "PATCH":
                oid = int(order_status_match.group(1))
                new_status = str(payload.get("status", "")).strip()
                if new_status not in ALLOWED_ORDER_STATUSES:
                    return 400, {"error": f"Invalid status '{new_status}'."}, "application/json", cookies_out
                existing_order = conn.execute("SELECT * FROM orders WHERE id = ?", (oid,)).fetchone()
                if not existing_order:
                    return 404, {"error": "Order not found."}, "application/json", cookies_out

                conn.execute(
                    "UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?",
                    (new_status, oid),
                )
                updated_row = dict(conn.execute("SELECT * FROM orders WHERE id = ?", (oid,)).fetchone())
                stamp_awarded = _award_loyalty_stamp_if_eligible(conn, updated_row)
                conn.commit()
                serialized = _serialize_order(conn, updated_row)
                serialized["stamp_awarded"] = stamp_awarded
                event_bus.publish(f"order:{serialized['order_code']}", serialized)
                event_bus.publish("admin_orders", {"event": "status_updated", "order": serialized})
                return 200, {"order": serialized, "stamp_awarded": stamp_awarded}, "application/json", cookies_out

            # Menu CRUD
            if method == "POST" and path == "/api/admin/products":
                name = str(payload.get("name", "")).strip()
                category_id = int(payload.get("category_id", 0))
                description = str(payload.get("description", "")).strip()
                price_pkr = int(payload.get("price_pkr", 0))
                if not name or not category_id or price_pkr <= 0:
                    return 400, {"error": "Name, category, and positive PKR price are required."}, "application/json", cookies_out
                slug = _slugify(name)
                if conn.execute("SELECT 1 FROM products WHERE slug = ?", (slug,)).fetchone():
                    slug = f"{slug}-{secrets.token_hex(2)}"
                sizes = payload.get("sizes") or ["Small", "Regular", "Large"]
                cur = conn.execute(
                    """
                    INSERT INTO products (
                        category_id, name, slug, description, price_pkr, image_url,
                        hot_available, cold_available, sizes_json, flavor_profile,
                        strength_level, sweetness_level, milk_based, is_bestseller,
                        is_signature_flavor, is_available, accent_color
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        category_id,
                        name,
                        slug,
                        description or "Freshly handcrafted specialty roast.",
                        price_pkr,
                        str(payload.get("image_url") or "/static/images/latte-art.jpg"),
                        1 if payload.get("hot_available", True) else 0,
                        1 if payload.get("cold_available", True) else 0,
                        json.dumps(sizes),
                        str(payload.get("flavor_profile", "balanced")),
                        str(payload.get("strength_level", "medium")),
                        str(payload.get("sweetness_level", "medium")),
                        1 if payload.get("milk_based", True) else 0,
                        1 if payload.get("is_bestseller", False) else 0,
                        1 if payload.get("is_signature_flavor", True) else 0,
                        1 if payload.get("is_available", True) else 0,
                        str(payload.get("accent_color", "#6F4E37")),
                    ),
                )
                conn.commit()
                prod = conn.execute(
                    """
                    SELECT p.*, c.name AS category_name, c.slug AS category_slug
                    FROM products p JOIN categories c ON p.category_id = c.id
                    WHERE p.id = ?
                    """,
                    (cur.lastrowid,),
                ).fetchone()
                return 201, {"product": _serialize_product(prod)}, "application/json", cookies_out

            prod_match = re.fullmatch(r"/api/admin/products/(\d+)", path)
            if prod_match and method == "PUT":
                pid = int(prod_match.group(1))
                existing = conn.execute("SELECT * FROM products WHERE id = ?", (pid,)).fetchone()
                if not existing:
                    return 404, {"error": "Product not found."}, "application/json", cookies_out
                sizes = payload.get("sizes")
                sizes_json = json.dumps(sizes) if isinstance(sizes, list) else existing["sizes_json"]
                conn.execute(
                    """
                    UPDATE products SET
                        category_id = ?, name = ?, description = ?, price_pkr = ?,
                        image_url = ?, hot_available = ?, cold_available = ?,
                        sizes_json = ?, flavor_profile = ?, strength_level = ?,
                        sweetness_level = ?, milk_based = ?, is_bestseller = ?,
                        is_signature_flavor = ?, is_available = ?
                    WHERE id = ?
                    """,
                    (
                        int(payload.get("category_id", existing["category_id"])),
                        str(payload.get("name", existing["name"])).strip(),
                        str(payload.get("description", existing["description"])).strip(),
                        int(payload.get("price_pkr", existing["price_pkr"])),
                        str(payload.get("image_url", existing["image_url"])),
                        1 if payload.get("hot_available", bool(existing["hot_available"])) else 0,
                        1 if payload.get("cold_available", bool(existing["cold_available"])) else 0,
                        sizes_json,
                        str(payload.get("flavor_profile", existing["flavor_profile"])),
                        str(payload.get("strength_level", existing["strength_level"])),
                        str(payload.get("sweetness_level", existing["sweetness_level"])),
                        1 if payload.get("milk_based", bool(existing["milk_based"])) else 0,
                        1 if payload.get("is_bestseller", bool(existing["is_bestseller"])) else 0,
                        1 if payload.get("is_signature_flavor", bool(existing["is_signature_flavor"])) else 0,
                        1 if payload.get("is_available", bool(existing["is_available"])) else 0,
                        pid,
                    ),
                )
                conn.commit()
                prod = conn.execute(
                    """
                    SELECT p.*, c.name AS category_name, c.slug AS category_slug
                    FROM products p JOIN categories c ON p.category_id = c.id
                    WHERE p.id = ?
                    """,
                    (pid,),
                ).fetchone()
                return 200, {"product": _serialize_product(prod)}, "application/json", cookies_out

            if prod_match and method == "DELETE":
                pid = int(prod_match.group(1))
                conn.execute("DELETE FROM products WHERE id = ?", (pid,))
                conn.commit()
                return 200, {"deleted": pid}, "application/json", cookies_out

            # Tables Management
            if method == "POST" and path == "/api/admin/tables":
                tcode = str(payload.get("table_code", "")).strip().upper()
                tname = str(payload.get("table_name", "")).strip()
                seats = max(1, int(payload.get("seats", 4)))
                zone = str(payload.get("zone", "Main Vintage Hall")).strip()
                if not tcode or not tname:
                    return 400, {"error": "Table code and name are required."}, "application/json", cookies_out
                if conn.execute("SELECT 1 FROM cafe_tables WHERE UPPER(table_code) = ?", (tcode,)).fetchone():
                    return 409, {"error": f"Table code {tcode} already exists."}, "application/json", cookies_out
                cur = conn.execute(
                    "INSERT INTO cafe_tables (table_code, table_name, seats, zone, is_active) VALUES (?, ?, ?, ?, 1)",
                    (tcode, tname, seats, zone),
                )
                conn.commit()
                tbl = dict(conn.execute("SELECT * FROM cafe_tables WHERE id = ?", (cur.lastrowid,)).fetchone())
                return 201, {"table": tbl}, "application/json", cookies_out

            tbl_toggle = re.fullmatch(r"/api/admin/tables/(\d+)/toggle", path)
            if tbl_toggle and method == "POST":
                tid = int(tbl_toggle.group(1))
                row = conn.execute("SELECT * FROM cafe_tables WHERE id = ?", (tid,)).fetchone()
                if not row:
                    return 404, {"error": "Table not found."}, "application/json", cookies_out
                new_val = 0 if row["is_active"] else 1
                conn.execute("UPDATE cafe_tables SET is_active = ? WHERE id = ?", (new_val, tid))
                conn.commit()
                return 200, {"table": dict(conn.execute("SELECT * FROM cafe_tables WHERE id = ?", (tid,)).fetchone())}, "application/json", cookies_out

            # Rewards CRUD
            if method == "POST" and path == "/api/admin/rewards":
                title = str(payload.get("title", "")).strip()
                desc = str(payload.get("description", "")).strip()
                category = str(payload.get("category", "Gift")).strip()
                stamps_req = max(1, int(payload.get("stamps_required", 8)))
                if not title:
                    return 400, {"error": "Reward title is required."}, "application/json", cookies_out
                cur = conn.execute(
                    "INSERT INTO rewards (title, description, category, stamps_required, is_active) VALUES (?, ?, ?, ?, 1)",
                    (title, desc or title, category, stamps_req),
                )
                conn.commit()
                rw = dict(conn.execute("SELECT * FROM rewards WHERE id = ?", (cur.lastrowid,)).fetchone())
                return 201, {"reward": rw}, "application/json", cookies_out

            rw_match = re.fullmatch(r"/api/admin/rewards/(\d+)", path)
            if rw_match and method == "PUT":
                rid = int(rw_match.group(1))
                existing = conn.execute("SELECT * FROM rewards WHERE id = ?", (rid,)).fetchone()
                if not existing:
                    return 404, {"error": "Reward not found."}, "application/json", cookies_out
                conn.execute(
                    """
                    UPDATE rewards SET title = ?, description = ?, category = ?, stamps_required = ?, is_active = ?
                    WHERE id = ?
                    """,
                    (
                        str(payload.get("title", existing["title"])).strip(),
                        str(payload.get("description", existing["description"])).strip(),
                        str(payload.get("category", existing["category"])).strip(),
                        int(payload.get("stamps_required", existing["stamps_required"])),
                        1 if payload.get("is_active", bool(existing["is_active"])) else 0,
                        rid,
                    ),
                )
                conn.commit()
                return 200, {"reward": dict(conn.execute("SELECT * FROM rewards WHERE id = ?", (rid,)).fetchone())}, "application/json", cookies_out

            if rw_match and method == "DELETE":
                rid = int(rw_match.group(1))
                conn.execute("DELETE FROM rewards WHERE id = ?", (rid,))
                conn.commit()
                return 200, {"deleted": rid}, "application/json", cookies_out

            # Cafe Settings
            if method == "PUT" and path == "/api/admin/settings":
                editable_keys = {
                    "cafe_name", "tagline", "address", "opening_hours",
                    "phone", "email", "instagram", "signature_base_single_pkr",
                    "signature_base_double_pkr", "demo_banner_text",
                }
                for key, val in payload.items():
                    if key in editable_keys:
                        conn.execute(
                            "INSERT OR REPLACE INTO cafe_settings (key, value) VALUES (?, ?)",
                            (key, str(val).strip()),
                        )
                conn.commit()
                return 200, {"settings": get_cafe_settings(conn)}, "application/json", cookies_out

        return 404, {"error": f"Endpoint {method} {path} not found."}, "application/json", cookies_out
    finally:
        conn.close()
