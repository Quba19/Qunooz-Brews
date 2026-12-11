-- THE COFFEE CORNER - PostgreSQL / Supabase Production Schema
-- Run this script in Supabase SQL Editor or psql to provision the cloud PostgreSQL database.

CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT DEFAULT '',
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
    id BIGSERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    description TEXT DEFAULT '',
    display_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
    id BIGSERIAL PRIMARY KEY,
    category_id BIGINT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL,
    price_pkr INTEGER NOT NULL CHECK (price_pkr >= 0),
    image_url TEXT NOT NULL,
    hot_available BOOLEAN NOT NULL DEFAULT TRUE,
    cold_available BOOLEAN NOT NULL DEFAULT TRUE,
    sizes_json JSONB NOT NULL DEFAULT '["Small","Regular","Large"]'::jsonb,
    flavor_profile TEXT NOT NULL DEFAULT 'balanced',
    strength_level TEXT NOT NULL DEFAULT 'medium',
    sweetness_level TEXT NOT NULL DEFAULT 'medium',
    milk_based BOOLEAN NOT NULL DEFAULT TRUE,
    is_bestseller BOOLEAN NOT NULL DEFAULT FALSE,
    is_signature_flavor BOOLEAN NOT NULL DEFAULT TRUE,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    accent_color TEXT NOT NULL DEFAULT '#6F4E37',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cafe_tables (
    id BIGSERIAL PRIMARY KEY,
    table_code TEXT NOT NULL UNIQUE,
    table_name TEXT NOT NULL,
    seats INTEGER NOT NULL DEFAULT 4,
    zone TEXT NOT NULL DEFAULT 'Main Vintage Hall',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
    id BIGSERIAL PRIMARY KEY,
    order_code TEXT NOT NULL UNIQUE,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    table_id BIGINT REFERENCES cafe_tables(id) ON DELETE SET NULL,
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
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id BIGINT REFERENCES products(id) ON DELETE SET NULL,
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
    line_total_pkr INTEGER NOT NULL CHECK (line_total_pkr >= 0)
);

CREATE TABLE IF NOT EXISTS loyalty_cards (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    card_number TEXT NOT NULL UNIQUE,
    stamps_count INTEGER NOT NULL DEFAULT 0,
    total_lifetime_stamps INTEGER NOT NULL DEFAULT 0,
    rewards_redeemed INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rewards (
    id BIGSERIAL PRIMARY KEY,
    title TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Gift',
    stamps_required INTEGER NOT NULL DEFAULT 8 CHECK (stamps_required > 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS loyalty_stamps (
    id BIGSERIAL PRIMARY KEY,
    loyalty_card_id BIGINT NOT NULL REFERENCES loyalty_cards(id) ON DELETE CASCADE,
    order_id BIGINT UNIQUE REFERENCES orders(id) ON DELETE SET NULL,
    stamp_index INTEGER NOT NULL,
    earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reward_redemptions (
    id BIGSERIAL PRIMARY KEY,
    loyalty_card_id BIGINT NOT NULL REFERENCES loyalty_cards(id) ON DELETE CASCADE,
    reward_id BIGINT NOT NULL REFERENCES rewards(id) ON DELETE RESTRICT,
    reward_title TEXT NOT NULL,
    redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS feedback (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    customer_name TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT NOT NULL,
    favorite_corner TEXT DEFAULT 'Signature 2-in-1 Cup',
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS customer_favorites (
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, product_id)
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
