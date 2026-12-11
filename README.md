# THE COFFEE CORNER — AI-Powered Smart Vintage Café

A full-stack, zero-setup smart café web application built for a university Artificial Intelligence capstone project. It blends a warm vintage coffeehouse aesthetic (`#241710` Espresso Brown, `#4B2E24` Coffee Brown, `#F5EBDD` Cream, `#B78350` Caramel, `#DCCBB5` Beige; `Playfair Display` + `Poppins`) with a custom **2-in-1 Stacked Coffee Cup Builder**, **Table-Specific QR Ordering**, **8-Stamp Digital Loyalty Rewards**, **Google Gemini AI / Rule-Based Coffee Assistant**, and **AI Business Analytics**.

---

## 1. Complete Project Structure

```text
Quba Project/
├── app.py                              # Python 3.12 HTTP + SSE server entrypoint
├── .env.example                        # Environment variable template (never commit .env)
├── README.md                           # Setup, testing, QR & teacher demo guide
├── backend/
│   ├── __init__.py
│   ├── config.py                       # .env & server-side configuration loader
│   ├── auth.py                         # PBKDF2-SHA256 hashing & HMAC session tokens
│   ├── db.py                           # SQLite schema initialization & demo seed data
│   ├── qr_generator.py                 # Pure-Python ISO 18004 QR Code SVG generator
│   ├── ai_engine.py                    # Gemini API + Rule-Based Recommender & Analytics
│   └── routes.py                       # REST API router, RBAC & SSE OrderEventBus
├── database/
│   ├── schema_sqlite.sql               # Local SQLite database DDL
│   └── schema_postgres_supabase.sql    # Cloud PostgreSQL / Supabase DDL
├── static/
│   ├── index.html                      # SPA shell, cart drawer, modal & demo ribbon
│   ├── css/
│   │   └── styles.css                  # Vintage luxury responsive design system
│   ├── images/                         # Local coffeehouse photography & SVG art
│   └── js/
│       ├── api.js                      # Fetch client & Server-Sent Events subscriber
│       ├── state.js                    # Reactive state, cart math & table QR detector
│       ├── main.js                     # SPA hash router & global order-ready watcher
│       └── components/
│           ├── home.js                 # Landing page with all required sections
│           ├── menu.js                 # 12-category digital menu & customization modal
│           ├── signatureCup.js         # Interactive 2-in-1 stacked cup visualizer
│           ├── aiAssistant.js          # "FIND YOUR PERFECT COFFEE" AI recommender
│           ├── cartDrawer.js           # Cart controls, notes, table binding & checkout
│           ├── orderTracker.js         # Live 4-step tracking & ready alert banner
│           ├── loyaltyCard.js          # Vintage 8-stamp digital loyalty card & gifts
│           ├── experience.js           # Photography, Reading, Music & Gift corners
│           ├── contact.js              # Location, hours, star-rated feedback & FAQ
│           ├── account.js              # Customer auth, order history & favorites
│           └── admin.js                # Role-guarded Admin Dashboard & AI Analytics
└── tests/
    └── test_app.py                     # End-to-end automated verification suite
```

---

## 2. Environment Variables

Copy `.env.example` to `.env` if you want to customize settings or enable Google Gemini AI:

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `8000` | Port the web server listens on |
| `HOST` | `127.0.0.1` | Host interface (`0.0.0.0` for LAN phone QR scanning) |
| `DB_PATH` | `database/coffee_corner.db` | Local SQLite database file path |
| `APP_SECRET` | Auto-generated per boot | HMAC-SHA256 secret for signing session tokens |
| `GEMINI_API_KEY` | *(empty)* | Optional Google Gemini API key (backend-only; never sent to frontend) |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini model used when `GEMINI_API_KEY` is set |
| `DEMO_MODE` | `true` | Enables Demo Mode ribbon, one-click demo accounts & QR simulator |

---

## 3. Database Setup

### Option A: Local SQLite (Zero Setup — Automatic)
On startup, `app.py` automatically creates `database/coffee_corner.db` from `database/schema_sqlite.sql` and seeds:
- **12 coffee categories** and **16 sample PKR menu items**
- **5 café tables** (`T01`–`T05`)
- **5 loyalty rewards** (`Free Coffee`, `Artisanal Chocolate`, `Vintage Candies`, `Pocket Perfume`, `Special Gift`)
- **Demo accounts** (`is_demo = 1`) and **8 sample orders** (`is_demo = 1`) clearly separated from live orders (`is_demo = 0`).

### Option B: PostgreSQL / Supabase (Cloud Deployment)
1. Create a project at [Supabase](https://supabase.com/) or provision a PostgreSQL database.
2. Open the **SQL Editor** and run `database/schema_postgres_supabase.sql`.
3. Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `DATABASE_URL` in `.env`.

---

## 4. How to Run Locally

Requires **Python 3.12+** (zero third-party `pip` packages needed):

```powershell
python app.py
```

Then open **http://127.0.0.1:8000** in your browser.

To run the automated test suite:

```powershell
python -m unittest discover -s tests -v
```

---

## 5. How to Configure & Test AI Features

### With Google Gemini API
1. Create an API key in Google AI Studio.
2. Copy `.env.example` to `.env` and set `GEMINI_API_KEY=your-key-here`.
3. Restart `python app.py`.
4. Navigate to **AI Barista (`#/ai-assistant`)** — the badge updates from `Rule-Based AI Demo Mode` to `Google Gemini AI (gemini-2.5-flash)`.

### Without an API Key (Rule-Based Demo Mode)
- Leave `GEMINI_API_KEY` blank.
- The **FIND YOUR PERFECT COFFEE** assistant runs an explainable multi-factor scoring engine across temperature, roast strength, sweetness, milk preference, flavor notes, and PKR budget, returning top 3 real menu items + a personalized 2-in-1 cup pairing.
- **AI Business Analytics** in the Admin Dashboard computes live metrics from stored SQLite orders (`All Orders`, `Live Orders Only`, or `Demo Sample Data Only`) and generates data-driven insights without hardcoding fake numbers.

---

## 6. How to Generate & Scan Table QR Codes

1. Sign in as Admin (or click **Demo Admin** in the top demo ribbon).
2. Open **Admin -> Table QR Codes**.
3. View scannable SVG QR codes for **Table 01 (`T01`)** through **Table 05 (`T05`)**, add new tables (e.g. `T06`), download SVG files for printing, or click **Simulate Scan**.
4. To scan with a real smartphone on the same Wi-Fi, set `HOST=0.0.0.0` in `.env` and access the server via your PC's LAN IP before downloading/scanning the QR codes.

---

## 7. Teacher Demonstration Walkthrough (Step-by-Step)

1. **Open the Website**: Run `python app.py` and visit `http://127.0.0.1:8000`. Point out the vintage coffeehouse aesthetic and **AI Project Demo Mode** ribbon.
2. **Simulate a Table QR Code**: Click **Simulate Table QR** in the top ribbon (or visit `http://127.0.0.1:8000/?table=T02`). Show how the navbar badge binds to `Table T02`.
3. **Sign In as Demo Customer**: Click **Demo Customer** in the ribbon (`Ayesha Khan`, pre-seeded with **7/8 loyalty stamps**).
4. **Customize the Signature 2-in-1 Cup**: Go to **2-in-1 Cup**, choose **Option B: Double 2-in-1 Cup**, pick two flavors (e.g., *Royal Spanish Latte* + *Belgian Dark Mocha*), choose temperature/size/milk/sugar and a **Surprise Gift**, watch the stacked cup visual update live, and click **Add Signature Cup to Cart**.
5. **Test AI Coffee Assistant**: Visit **AI Barista** (`FIND YOUR PERFECT COFFEE`), select preferences and budget, click **Recommend My Perfect Coffee**, read the explanations, and add a recommended item to the cart.
6. **Place the Order**: Open the **Cart**, verify `Table T02` is attached, add an order note, choose **Pay at Counter**, and click **Confirm & Place Order** to get the unique Order ID.
7. **Admin Status Update -> Live Customer Ready Notification**: Open **Demo Admin** (`#/admin`), click **Ready!** (`Ready for Pickup`) on the new order, then switch to **Track Order** (`#/track`) — the golden alert *"Your coffee is ready! Please collect your order from the counter."* appears automatically.
8. **Complete Order & Unlock 8/8 Loyalty Reward**: In Admin, click **Completed** on Ayesha's order, then visit **Loyalty** (`#/loyalty`) to show her card reach **8/8 stamps** and redeem a reward (`Free Coffee`, `Artisanal Chocolate`, etc.).
9. **Show AI Business Analytics**: In **Admin -> AI Business Analytics**, toggle between **All Orders**, **Live Orders Only**, and **Demo Sample Data Only** to prove all charts, peak hours, 2-in-1 pairings, and AI insights are computed directly from database records.
