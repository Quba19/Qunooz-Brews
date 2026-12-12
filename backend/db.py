"""SQLite database connection, schema bootstrap, and demo seed data."""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

from backend.auth import hash_password
from backend.config import settings


def get_connection(db_path: Path | None = None) -> sqlite3.Connection:
    """Open a SQLite connection with foreign keys and Row factory enabled."""
    target = db_path or settings.DB_PATH
    target.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(target), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db(db_path: Path | None = None, seed_demo: bool = True) -> None:
    """Create tables from SQLite schema and optionally seed initial data."""
    conn = get_connection(db_path)
    try:
        schema_sql = settings.SCHEMA_PATH.read_text(encoding="utf-8")
        conn.executescript(schema_sql)
        if seed_demo:
            _seed_initial_data(conn)
        conn.commit()
    finally:
        conn.close()


def _seed_initial_data(conn: sqlite3.Connection) -> None:
    """Populate initial café settings, menu, tables, rewards, and demo records idempotently."""
    default_settings = {
        "cafe_name": "Qunooz-Brews",
        "tagline": "Vintage Soul. Smart Brewing.",
        "address": "24-B Heritage Arcade, Gulberg III, Lahore, Pakistan",
        "opening_hours": "Mon - Thu: 8:00 AM - 11:30 PM | Fri - Sun: 8:00 AM - 1:00 AM",
        "phone": "+92 300 555 0194",
        "email": "hello@qunooz-brews.pk",
        "instagram": "@qunooz.brews",
        "currency": "PKR",
        "signature_base_single_pkr": "650",
        "signature_base_double_pkr": "890",
        "demo_banner_text": "University AI Demo Mode Active — Sample orders & demo logins are clearly labeled.",
    }
    for k, v in default_settings.items():
        conn.execute(
            "INSERT OR IGNORE INTO cafe_settings (key, value) VALUES (?, ?)",
            (k, v),
        )

    # Upgrade legacy brand/image seed values in existing DBs cleanly
    conn.execute("UPDATE cafe_settings SET value = 'Qunooz-Brews' WHERE key = 'cafe_name' AND value = 'THE COFFEE CORNER'")
    conn.execute("UPDATE cafe_settings SET value = 'hello@qunooz-brews.pk' WHERE key = 'email' AND value = 'hello@thecoffeecorner.pk'")
    conn.execute("UPDATE cafe_settings SET value = '@qunooz.brews' WHERE key = 'instagram' AND value = '@thecoffeecorner.pk'")
    conn.execute("UPDATE products SET image_url = '/static/images/iced-coffee.jpg' WHERE image_url = '/static/images/iced-coffee.svg'")
    conn.execute("UPDATE products SET image_url = '/static/images/mocha-chocolate.jpg' WHERE image_url = '/static/images/mocha-chocolate.svg'")

    # Seed Categories (all 12 required categories)
    categories_seed = [
        ("Espresso", "espresso", "Pure concentrated Italian-style espresso shots with velvety crema.", 1),
        ("Americano", "americano", "Smooth espresso diluted with hot or chilled spring water.", 2),
        ("Cappuccino", "cappuccino", "Balanced espresso topped with silky steamed milk and thick microfoam.", 3),
        ("Latte", "latte", "Creamy steamed milk harmonized with a rich double espresso.", 4),
        ("Spanish Latte", "spanish-latte", "Our velvety house favorite kissed with caramelized condensed milk.", 5),
        ("Mocha", "mocha", "Belgian cocoa folded into bold espresso and steamed milk.", 6),
        ("Macchiato", "macchiato", "Espresso marked with caramel drizzle or delicate milk foam.", 7),
        ("Cold Coffee", "cold-coffee", "Chilled, blended vintage-style creamy cold coffee creations.", 8),
        ("Iced Coffee", "iced-coffee", "Crisp espresso poured over crystal ice and textured milk.", 9),
        ("Hot Chocolate", "hot-chocolate", "Decadent single-origin melted chocolate whisked with warm milk.", 10),
        ("Specialty Coffee", "specialty-coffee", "Slow-crafted signature pours and artisan single-origin roasts.", 11),
        ("Seasonal Specials", "seasonal-specials", "Limited-edition spiced and floral creations crafted by season.", 12),
    ]
    for name, slug, desc, order in categories_seed:
        conn.execute(
            """
            INSERT OR IGNORE INTO categories (name, slug, description, display_order)
            VALUES (?, ?, ?, ?)
            """,
            (name, slug, desc, order),
        )

    cat_rows = {
        row["slug"]: row["id"]
        for row in conn.execute("SELECT id, slug FROM categories").fetchall()
    }

    # Seed Products with realistic PKR prices and AI metadata
    products_seed = [
        (
            "espresso", "Double Heritage Espresso", "double-heritage-espresso",
            "Intense 18g Arabica pull with hazelnut-gold crema and dark cacao finish.",
            480, "/static/images/espresso-classic.jpg", 1, 0, ["Single", "Double"],
            "bold", "strong", "low", 0, 1, 1, "#3B2216",
        ),
        (
            "espresso", "Ristretto Cortado", "ristretto-cortado",
            "Short, syrupy espresso cut with an equal measure of warm velvety milk.",
            540, "/static/images/espresso-classic.jpg", 1, 0, ["Small", "Regular"],
            "bold", "strong", "low", 1, 0, 1, "#4E2F20",
        ),
        (
            "americano", "Classic Roast Americano", "classic-roast-americano",
            "Clean, aromatic double shot over 92°C filtered water — hot or iced.",
            500, "/static/images/espresso-classic.jpg", 1, 1, ["Small", "Regular", "Large"],
            "balanced", "medium", "low", 0, 0, 1, "#4A2D1F",
        ),
        (
            "cappuccino", "Velvet Vintage Cappuccino", "velvet-vintage-cappuccino",
            "Classic 1:1:1 espresso, steamed milk, and airy microfoam dusted with cocoa.",
            620, "/static/images/latte-art.jpg", 1, 0, ["Small", "Regular", "Large"],
            "balanced", "medium", "low", 1, 1, 1, "#8A5A3B",
        ),
        (
            "latte", "Artisan Honey Oat Latte", "artisan-honey-oat-latte",
            "Silky rosetta latte gently sweetened with wildflower honey notes.",
            690, "/static/images/latte-art.jpg", 1, 1, ["Small", "Regular", "Large"],
            "creamy", "mild", "medium", 1, 0, 1, "#C49363",
        ),
        (
            "latte", "French Vanilla Bean Latte", "french-vanilla-bean-latte",
            "Smooth espresso infused with Madagascar vanilla bean syrup and steamed milk.",
            680, "/static/images/latte-art.jpg", 1, 1, ["Small", "Regular", "Large"],
            "sweet", "mild", "sweet", 1, 1, 1, "#D5A879",
        ),
        (
            "spanish-latte", "Royal Spanish Latte", "royal-spanish-latte",
            "Our #1 bestseller: double ristretto folded into sweet condensed milk and velvet foam.",
            750, "/static/images/iced-coffee.jpg", 1, 1, ["Small", "Regular", "Large"],
            "sweet", "medium", "sweet", 1, 1, 1, "#C98D56",
        ),
        (
            "mocha", "Belgian Dark Mocha", "belgian-dark-mocha",
            "70% Belgian dark chocolate melted into hot espresso and crowned with cocoa nibs.",
            740, "/static/images/mocha-chocolate.jpg", 1, 1, ["Small", "Regular", "Large"],
            "chocolatey", "medium", "medium", 1, 1, 1, "#542E21",
        ),
        (
            "macchiato", "Salted Caramel Macchiato", "salted-caramel-macchiato",
            "Layered vanilla milk, bold espresso mark, and house-made burnt caramel drizzle.",
            720, "/static/images/latte-art.jpg", 1, 1, ["Small", "Regular", "Large"],
            "sweet", "medium", "sweet", 1, 1, 1, "#B78350",
        ),
        (
            "cold-coffee", "Hazelnut Frosted Cold Coffee", "hazelnut-frosted-cold-coffee",
            "Whipped chilled espresso blended with roasted Piedmont hazelnut cream.",
            760, "/static/images/iced-coffee.jpg", 0, 1, ["Regular", "Large"],
            "creamy", "mild", "sweet", 1, 1, 1, "#9B6D47",
        ),
        (
            "iced-coffee", "Iced Brown Sugar Shaken Espresso", "iced-brown-sugar-espresso",
            "Double shot hand-shaken with muscovado syrup, cinnamon dust, and oat milk over ice.",
            780, "/static/images/iced-coffee.jpg", 0, 1, ["Regular", "Large"],
            "spiced", "strong", "medium", 1, 1, 1, "#7F4D2F",
        ),
        (
            "iced-coffee", "Cold Brew Tonic Citrus", "cold-brew-tonic-citrus",
            "18-hour slow-steeped Ethiopian cold brew layered over botanical tonic and orange peel.",
            670, "/static/images/iced-coffee.jpg", 0, 1, ["Regular", "Large"],
            "fruity", "strong", "low", 0, 0, 1, "#4F2B1D",
        ),
        (
            "hot-chocolate", "Victorian Spiced Hot Chocolate", "victorian-spiced-hot-chocolate",
            "Zero-caffeine rich dark cocoa whisked with cinnamon, nutmeg, and toasted marshmallow.",
            660, "/static/images/mocha-chocolate.jpg", 1, 0, ["Small", "Regular", "Large"],
            "chocolatey", "mild", "sweet", 1, 0, 1, "#462319",
        ),
        (
            "specialty-coffee", "Ethiopian V60 Pour-Over", "ethiopian-v60-pour-over",
            "Single-origin Yirgacheffe hand-poured for jasmine, bergamot, and cocoa clarity.",
            790, "/static/images/hero-coffee.jpg", 1, 1, ["Regular"],
            "fruity", "medium", "low", 0, 0, 1, "#6A3B23",
        ),
        (
            "specialty-coffee", "Signature 2-in-1 Heritage Duo", "signature-2in1-heritage-duo",
            "Our iconic stacked dual-chamber cup with two custom flavors and a surprise keepsake gift.",
            890, "/static/images/signature-2in1-cup.jpg", 1, 1, ["Regular", "Large"],
            "balanced", "medium", "medium", 1, 1, 0, "#B78350",
        ),
        (
            "seasonal-specials", "Cardamom Rose Saffron Latte", "cardamom-rose-saffron-latte",
            "Lahore heritage infusion of crushed green cardamom, Damascus rose petals, and espresso.",
            820, "/static/images/latte-art.jpg", 1, 1, ["Small", "Regular", "Large"],
            "spiced", "mild", "medium", 1, 1, 1, "#B87A56",
        ),
    ]
    for (
        cat_slug, name, slug, desc, price, img, hot_av, cold_av, sizes,
        flavor, strength, sweetness, milk_based, bestseller, sig_flavor, accent
    ) in products_seed:
        conn.execute(
            """
            INSERT OR IGNORE INTO products (
                category_id, name, slug, description, price_pkr, image_url,
                hot_available, cold_available, sizes_json, flavor_profile,
                strength_level, sweetness_level, milk_based, is_bestseller,
                is_signature_flavor, is_available, accent_color
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
            """,
            (
                cat_rows[cat_slug], name, slug, desc, price, img,
                hot_av, cold_av, json.dumps(sizes), flavor,
                strength, sweetness, milk_based, bestseller,
                sig_flavor, accent,
            ),
        )

    # Seed Tables 01-05
    tables_seed = [
        ("T01", "Table 01", 2, "Window & Brass Bar"),
        ("T02", "Table 02", 4, "Vintage Photography Corner"),
        ("T03", "Table 03", 4, "Classic Reading Corner"),
        ("T04", "Table 04", 4, "Vinyl Music Corner"),
        ("T05", "Table 05", 6, "Heritage Courtyard Lounge"),
    ]
    for code, name, seats, zone in tables_seed:
        conn.execute(
            """
            INSERT OR IGNORE INTO cafe_tables (table_code, table_name, seats, zone, is_active)
            VALUES (?, ?, ?, ?, 1)
            """,
            (code, name, seats, zone),
        )

    # Seed Rewards
    rewards_seed = [
        ("Free Coffee", "Enjoy any handcrafted regular coffee of your choice on the house.", "Coffee", 8),
        ("Artisanal Chocolate", "A vintage box of handmade Belgian hazelnut truffles.", "Chocolate", 8),
        ("Vintage Candies", "Classic caramelized coffee & butterscotch drops in a keepsake tin.", "Candies", 8),
        ("Pocket Perfume", "Roasted Coffee & Warm Amber travel parfum mist (15ml).", "Perfume", 8),
        ("Special Gift", "Signature brass coffee-bean keychain & curated mini gift set.", "Special Gift", 8),
    ]
    for title, desc, cat, req in rewards_seed:
        conn.execute(
            """
            INSERT OR IGNORE INTO rewards (title, description, category, stamps_required, is_active)
            VALUES (?, ?, ?, ?, 1)
            """,
            (title, desc, cat, req),
        )

    # Seed Demo Users only if none exist yet
    admin_row = conn.execute(
        "SELECT id FROM users WHERE email = ?", ("admin@thecoffeecorner.pk",)
    ).fetchone()
    if not admin_row:
        conn.execute(
            """
            INSERT INTO users (full_name, email, phone, password_hash, role, is_demo)
            VALUES (?, ?, ?, ?, 'admin', 1)
            """,
            ("Roastery Owner (Demo Admin)", "admin@thecoffeecorner.pk", "+92 300 555 0100", hash_password("admin1234")),
        )

    demo_cust = conn.execute(
        "SELECT id FROM users WHERE email = ?", ("ayesha.demo@thecoffeecorner.pk",)
    ).fetchone()
    if not demo_cust:
        cur = conn.execute(
            """
            INSERT INTO users (full_name, email, phone, password_hash, role, is_demo)
            VALUES (?, ?, ?, ?, 'customer', 1)
            """,
            ("Ayesha Khan (Demo Customer)", "ayesha.demo@thecoffeecorner.pk", "+92 321 555 0142", hash_password("demo1234")),
        )
        cust_id = cur.lastrowid
        card_cur = conn.execute(
            """
            INSERT INTO loyalty_cards (user_id, card_number, stamps_count, total_lifetime_stamps, rewards_redeemed)
            VALUES (?, ?, 7, 7, 0)
            """,
            (cust_id, f"TCC-VIP-{1000 + int(cust_id)}"),
        )
        card_id = card_cur.lastrowid
        for idx in range(1, 8):
            conn.execute(
                """
                INSERT INTO loyalty_stamps (loyalty_card_id, order_id, stamp_index)
                VALUES (?, NULL, ?)
                """,
                (card_id, idx),
            )

    # Seed Feedback if empty
    fb_count = conn.execute("SELECT COUNT(*) AS c FROM feedback").fetchone()["c"]
    if fb_count == 0:
        feedback_seed = [
            (
                "Zainab Tariq", 5,
                "The 2-in-1 Signature Cup let me pair Royal Spanish Latte with Belgian Dark Mocha in one cup — and the brass coffee keychain gift made my day!",
                "Signature 2-in-1 Cup",
            ),
            (
                "Hamza Siddiqui", 5,
                "Scanned Table 03 QR in the Reading Corner, used the AI Coffee Assistant, and got my Iced Brown Sugar Espresso without leaving my book.",
                "Reading Corner",
            ),
            (
                "Maham Raza", 5,
                "Warm antique mirrors, soft vinyl jazz, and real barista craft. Easily the coziest spot in town for studying and portraits.",
                "Vintage Photography Corner",
            ),
        ]
        for cname, rating, comment, corner in feedback_seed:
            conn.execute(
                """
                INSERT INTO feedback (user_id, customer_name, rating, comment, favorite_corner, is_demo)
                VALUES (NULL, ?, ?, ?, ?, 1)
                """,
                (cname, rating, comment, corner),
            )

    # Seed Sample Orders for University Demo Analytics (only if orders table is empty)
    order_count = conn.execute("SELECT COUNT(*) AS c FROM orders").fetchone()["c"]
    if order_count == 0:
        _seed_demo_orders(conn)


def _seed_demo_orders(conn: sqlite3.Connection) -> None:
    """Create realistic demo sample orders across days & hours so analytics reflect real DB rows."""
    prod_map = {
        row["slug"]: dict(row)
        for row in conn.execute("SELECT id, slug, name, price_pkr FROM products").fetchall()
    }
    table_map = {
        row["table_code"]: row["id"]
        for row in conn.execute("SELECT id, table_code FROM cafe_tables").fetchall()
    }
    demo_cust = conn.execute(
        "SELECT id FROM users WHERE email = ?", ("ayesha.demo@thecoffeecorner.pk",)
    ).fetchone()
    cust_id = demo_cust["id"] if demo_cust else None

    now = datetime.now()
    sample_orders = [
        # (days_ago, hour, table_code, cust_name, status, items)
        (6, 10, "T01", "Omar Farooq", "Completed", [
            ("standard", "royal-spanish-latte", "single", "Royal Spanish Latte", "", "Hot", "Regular", "Normal", "Regular Milk", "", 2, 750),
        ]),
        (5, 14, "T02", "Sana Malik", "Completed", [
            ("signature_2in1", "signature-2in1-heritage-duo", "double", "Royal Spanish Latte", "Belgian Dark Mocha", "Hot", "Large", "Normal", "Oat Milk", "Brass Coffee Keychain", 1, 990),
        ]),
        (4, 17, "T03", "Ayesha Khan (Demo Customer)", "Completed", [
            ("standard", "iced-brown-sugar-espresso", "single", "Iced Brown Sugar Shaken Espresso", "", "Cold", "Large", "Less Sugar", "Oat Milk", "", 1, 860),
            ("standard", "velvet-vintage-cappuccino", "single", "Velvet Vintage Cappuccino", "", "Hot", "Regular", "No Sugar", "Regular Milk", "", 1, 620),
        ]),
        (3, 18, "T04", "Bilal Ahmed", "Completed", [
            ("signature_2in1", "signature-2in1-heritage-duo", "double", "Royal Spanish Latte", "Salted Caramel Macchiato", "Cold", "Regular", "Normal", "Regular Milk", "Artisanal Chocolate", 2, 930),
        ]),
        (2, 16, "T02", "Hira Noor", "Completed", [
            ("standard", "hazelnut-frosted-cold-coffee", "single", "Hazelnut Frosted Cold Coffee", "", "Cold", "Large", "Sweet", "Regular Milk", "", 1, 840),
            ("standard", "royal-spanish-latte", "single", "Royal Spanish Latte", "", "Cold", "Regular", "Normal", "Regular Milk", "", 1, 790),
        ]),
        (1, 19, "T05", "Usman Tariq", "Completed", [
            ("signature_2in1", "signature-2in1-heritage-duo", "double", "Double Heritage Espresso", "Belgian Dark Mocha", "Hot", "Regular", "Less Sugar", "Almond Milk", "Vintage Candy", 1, 950),
            ("standard", "cardamom-rose-saffron-latte", "single", "Cardamom Rose Saffron Latte", "", "Hot", "Regular", "Normal", "Regular Milk", "", 1, 820),
        ]),
        (0, 11, "T01", "Daniyal Sheikh", "Completed", [
            ("standard", "royal-spanish-latte", "single", "Royal Spanish Latte", "", "Cold", "Large", "Normal", "Regular Milk", "", 2, 870),
        ]),
        (0, 15, "T03", "Ayesha Khan (Demo Customer)", "Preparing", [
            ("signature_2in1", "signature-2in1-heritage-duo", "double", "Royal Spanish Latte", "Belgian Dark Mocha", "Cold", "Regular", "Normal", "Oat Milk", "Brass Coffee Keychain", 1, 980),
        ]),
    ]

    for idx, (days_ago, hour, tcode, cname, status, items) in enumerate(sample_orders, start=1):
        ts = (now - timedelta(days=days_ago)).replace(hour=hour, minute=15 + idx * 3, second=0)
        ts_str = ts.strftime("%Y-%m-%d %H:%M:%S")
        subtotal = sum(item[10] * item[11] for item in items)
        order_code = f"TCC-DEMO-{1000 + idx}"
        uid = cust_id if "Ayesha" in cname else None

        cur = conn.execute(
            """
            INSERT INTO orders (
                order_code, user_id, table_id, table_code, customer_name, customer_phone,
                status, payment_method, subtotal_pkr, discount_pkr, total_pkr, notes,
                is_demo, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, '', ?, 'Pay at Counter', ?, 0, ?, 'Sample demo dataset order', 1, ?, ?)
            """,
            (order_code, uid, table_map.get(tcode), tcode, cname, status, subtotal, subtotal, ts_str, ts_str),
        )
        oid = cur.lastrowid
        for (
            itype, pslug, cmode, pflav, sflav, temp, csize, sugar, milk, gift, qty, uprice
        ) in items:
            prod = prod_map.get(pslug)
            iname = "Signature 2-in-1 Coffee Cup" if itype == "signature_2in1" else (prod["name"] if prod else pflav)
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
                    oid, prod["id"] if prod else None, itype, iname, cmode,
                    pflav, sflav, temp, csize, sugar, milk, gift, qty, uprice, qty * uprice,
                ),
            )


def get_cafe_settings(conn: sqlite3.Connection) -> dict[str, Any]:
    rows = conn.execute("SELECT key, value FROM cafe_settings").fetchall()
    out = {r["key"]: r["value"] for r in rows}
    out["gemini_configured"] = settings.gemini_configured
    out["demo_mode"] = settings.DEMO_MODE
    return out
