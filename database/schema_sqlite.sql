-- THE COFFEE CORNER - SQLite Database Schema
-- Matches the PostgreSQL / Supabase schema structure for seamless portability

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT DEFAULT '',
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    description TEXT DEFAULT '',
    display_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL,
    price_pkr INTEGER NOT NULL CHECK (price_pkr >= 0),
    image_url TEXT NOT NULL,
    hot_available INTEGER NOT NULL DEFAULT 1,
    cold_available INTEGER NOT NULL DEFAULT 1,
    sizes_json TEXT NOT NULL DEFAULT '["Small","Regular","Large"]',
    flavor_profile TEXT NOT NULL DEFAULT 'balanced', -- bold, balanced, sweet, creamy, chocolatey, spiced, fruity
    strength_level TEXT NOT NULL DEFAULT 'medium', -- mild, medium, strong
    sweetness_level TEXT NOT NULL DEFAULT 'medium', -- low, medium, sweet
    milk_based INTEGER NOT NULL DEFAULT 1,
    is_bestseller INTEGER NOT NULL DEFAULT 0,
    is_signature_flavor INTEGER NOT NULL DEFAULT 1,
    is_available INTEGER NOT NULL DEFAULT 1,
    accent_color TEXT NOT NULL DEFAULT '#6F4E37',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS cafe_tables (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    table_code TEXT NOT NULL UNIQUE, -- e.g. T01, T02
    table_name TEXT NOT NULL,        -- e.g. Table 01
    seats INTEGER NOT NULL DEFAULT 4,
    zone TEXT NOT NULL DEFAULT 'Main Vintage Hall',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_code TEXT NOT NULL UNIQUE,
    user_id INTEGER NULL,
    table_id INTEGER NULL,
    table_code TEXT DEFAULT '',
    customer_name TEXT NOT NULL,
    customer_phone TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Order Received'
        CHECK (status IN ('Order Received', 'Preparing', 'Ready for Pickup', 'Completed', 'Rejected')),
    payment_method TEXT NOT NULL DEFAULT 'Pay at Counter'
        CHECK (payment_method IN ('Pay at Counter', 'Cash on Pickup')),
    subtotal_pkr INTEGER NOT NULL DEFAULT 0,
    discount_pkr INTEGER NOT NULL DEFAULT 0,
    total_pkr INTEGER NOT NULL DEFAULT 0,
    notes TEXT DEFAULT '',
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (table_id) REFERENCES cafe_tables(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER NULL,
    item_type TEXT NOT NULL DEFAULT 'standard' CHECK (item_type IN ('standard', 'signature_2in1')),
    item_name TEXT NOT NULL,
    cup_mode TEXT NOT NULL DEFAULT 'single' CHECK (cup_mode IN ('single', 'double')),
    primary_flavor TEXT NOT NULL,
    secondary_flavor TEXT DEFAULT '',
    temperature TEXT NOT NULL DEFAULT 'Hot' CHECK (temperature IN ('Hot', 'Cold')),
    cup_size TEXT NOT NULL DEFAULT 'Regular',
    sugar_level TEXT NOT NULL DEFAULT 'Normal',
    milk_preference TEXT NOT NULL DEFAULT 'Regular Milk',
    surprise_gift TEXT DEFAULT '',
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit_price_pkr INTEGER NOT NULL CHECK (unit_price_pkr >= 0),
    line_total_pkr INTEGER NOT NULL CHECK (line_total_pkr >= 0),
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS loyalty_cards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE,
    card_number TEXT NOT NULL UNIQUE,
    stamps_count INTEGER NOT NULL DEFAULT 0,
    total_lifetime_stamps INTEGER NOT NULL DEFAULT 0,
    rewards_redeemed INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS rewards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Gift',
    stamps_required INTEGER NOT NULL DEFAULT 8 CHECK (stamps_required > 0),
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS loyalty_stamps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    loyalty_card_id INTEGER NOT NULL,
    order_id INTEGER NULL UNIQUE, -- Enforces one stamp per eligible completed order
    stamp_index INTEGER NOT NULL,
    earned_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (loyalty_card_id) REFERENCES loyalty_cards(id) ON DELETE CASCADE,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS reward_redemptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    loyalty_card_id INTEGER NOT NULL,
    reward_id INTEGER NOT NULL,
    reward_title TEXT NOT NULL,
    redeemed_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (loyalty_card_id) REFERENCES loyalty_cards(id) ON DELETE CASCADE,
    FOREIGN KEY (reward_id) REFERENCES rewards(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS feedback (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NULL,
    customer_name TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT NOT NULL,
    favorite_corner TEXT DEFAULT 'Signature 2-in-1 Cup',
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS customer_favorites (
    user_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, product_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS cafe_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_products_category_id ON products(category_id);
