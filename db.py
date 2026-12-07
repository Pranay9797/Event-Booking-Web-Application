import json
import os
import sqlite3
import tempfile
from datetime import date, timedelta

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if os.environ.get("VERCEL") or not os.access(BASE_DIR, os.W_OK):
    DB_PATH = os.path.join(tempfile.gettempdir(), "convention.db")
else:
    DB_PATH = os.path.join(BASE_DIR, "convention.db")


def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_connection()
    cur = conn.cursor()

    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS halls (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            tagline TEXT NOT NULL,
            min_guests INTEGER NOT NULL,
            max_guests INTEGER NOT NULL,
            area_sqft INTEGER NOT NULL,
            full_day_price INTEGER NOT NULL,
            half_day_price INTEGER NOT NULL,
            rating REAL NOT NULL,
            reviews_count INTEGER NOT NULL,
            amenities_json TEXT NOT NULL,
            image TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS packages (
            id TEXT PRIMARY KEY,
            event_type TEXT NOT NULL,
            name TEXT NOT NULL,
            subtitle TEXT NOT NULL,
            base_price INTEGER NOT NULL,
            default_hall_id TEXT NOT NULL,
            recommended_guests TEXT NOT NULL,
            highlights_json TEXT NOT NULL,
            image TEXT NOT NULL,
            badge TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS addons (
            id TEXT PRIMARY KEY,
            category TEXT NOT NULL,
            name TEXT NOT NULL,
            description TEXT NOT NULL,
            pricing_type TEXT NOT NULL,
            unit_price INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS bookings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            booking_ref TEXT UNIQUE NOT NULL,
            customer_name TEXT NOT NULL,
            customer_phone TEXT NOT NULL,
            customer_email TEXT DEFAULT '',
            event_type TEXT NOT NULL,
            package_id TEXT DEFAULT '',
            hall_id TEXT NOT NULL,
            event_date TEXT NOT NULL,
            time_slot TEXT NOT NULL,
            guest_count INTEGER NOT NULL,
            catering_tier TEXT DEFAULT 'none',
            addons_json TEXT DEFAULT '[]',
            custom_requirements TEXT DEFAULT '',
            estimated_total INTEGER NOT NULL,
            advance_amount INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            utm_info TEXT DEFAULT '',
            created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
        );

        CREATE TABLE IF NOT EXISTS inquiries (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            phone TEXT NOT NULL,
            event_type TEXT NOT NULL,
            preferred_date TEXT DEFAULT '',
            guest_count INTEGER DEFAULT 0,
            message TEXT DEFAULT '',
            utm_info TEXT DEFAULT '',
            status TEXT NOT NULL DEFAULT 'new',
            created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
        );
        """
    )

    for tbl in ("bookings", "inquiries"):
        cols = [r["name"] for r in cur.execute(f"PRAGMA table_info({tbl})").fetchall()]
        if "utm_info" not in cols:
            cur.execute(f"ALTER TABLE {tbl} ADD COLUMN utm_info TEXT DEFAULT ''")

    if cur.execute("SELECT COUNT(*) FROM halls").fetchone()[0] == 0:
        halls = [
            (
                "grand-maharaja",
                "Grand Maharaja AC Hall",
                "Pillarless heritage ballroom for grand weddings & receptions",
                250,
                1200,
                14500,
                145000,
                85000,
                4.9,
                142,
                json.dumps([
                    "Centralized Chilled AC",
                    "2 Luxury Bridal & Groom Suites",
                    "Dedicated 600-Seat Dining Wing",
                    "100% DG Power Backup",
                    "Concert-Grade Acoustic Ceiling",
                    "80+ Car Valet Parking",
                ]),
                "/static/images/real-wedding-mandap.jpg",
            ),
            (
                "royal-lawn",
                "Royal Courtyard & Twilight Lawn",
                "Lush open-air lawn with illuminated pavilion stage",
                150,
                900,
                18000,
                95000,
                60000,
                4.8,
                89,
                json.dumps([
                    "Manicured Landscaped Lawn",
                    "Designer Permanent Mandap Stage",
                    "Ambient Festoon & Garden Lighting",
                    "Weather-Proof Canopy Ready",
                    "Live Chaat & Barbecue Counters",
                    "Separate Service Entry",
                ]),
                "/static/images/real-naming-haldi.jpg",
            ),
            (
                "lotus-banquet",
                "Lotus Banquet & Celebration Suite",
                "Warm contemporary AC hall for birthdays, naming & engagements",
                60,
                350,
                5200,
                48000,
                29000,
                4.9,
                114,
                json.dumps([
                    "Warm Chandelier Lighting",
                    "In-House Dining & Buffet Zone",
                    "Dedicated Dressing Room",
                    "Built-in Sound & Mic System",
                    "Elevator & Senior-Friendly Access",
                ]),
                "/static/images/real-birthday-elephant.jpg",
            ),
            (
                "executive-atrium",
                "Executive Corporate Atrium",
                "Tech-equipped hall for summits, launches & dealer meets",
                40,
                250,
                4200,
                42000,
                25000,
                4.7,
                46,
                json.dumps([
                    "16x9 ft 4K P3 LED Stage Wall",
                    "Dual Wireless & Lapel Microphones",
                    "High-Speed 500 Mbps Fiber Wi-Fi",
                    "Theater / Classroom / Cluster Layouts",
                    "Executive Tea & Dining Lounge",
                ]),
                "/static/images/real-birthday-stage.jpg",
            ),
            (
                "full-buyout",
                "Full A Convention Estate Buyout",
                "Exclusive access to Grand Hall, Royal Lawn, Lotus Suite & all rooms",
                500,
                2100,
                37700,
                235000,
                165000,
                5.0,
                38,
                json.dumps([
                    "100% Private Entire Property Access",
                    "All 4 VIP & Bridal Suites Included",
                    "Simultaneous Ceremony + Dining Flow",
                    "200+ Vehicle Valet & Security",
                    "Dedicated On-Site Event Manager",
                ]),
                "/static/images/real-reception-lotus.jpg",
            ),
        ]
        cur.executemany(
            "INSERT INTO halls VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            halls,
        )

    if cur.execute("SELECT COUNT(*) FROM packages").fetchone()[0] == 0:
        packages = [
            (
                "royal-wedding",
                "Wedding",
                "Royal Muhurtham Wedding",
                "Complete Telugu & North Indian wedding execution with mandap, AC hall & dining",
                245000,
                "grand-maharaja",
                "400 – 1,200 Guests",
                json.dumps([
                    "Grand Maharaja AC Hall (Full Day)",
                    "Fresh Marigold & Jasmine Mandap Decor",
                    "2 AC Bridal & Groom Suites",
                    "Brass Kuthuvilakku & Nadaswaram Audio",
                    "Dedicated Dining Wing & Valet Team",
                ]),
                "/static/images/real-wedding-mandap.jpg",
                "Most Popular",
            ),
            (
                "grand-reception",
                "Reception",
                "Starlight Reception & Sangeet",
                "Crystal stage lighting, LED backdrop & gala dinner service",
                185000,
                "grand-maharaja",
                "300 – 1,000 Guests",
                json.dumps([
                    "Grand Hall or Royal Lawn Evening Slot",
                    "Designer Floral & Crystal Stage",
                    "Concert DJ, DMX Lighting & Fog Entry",
                    "Welcome Mocktail Lounge",
                    "VIP Family Dining Concierge",
                ]),
                "/static/images/real-reception-lotus.jpg",
                "Evening Showstopper",
            ),
            (
                "engagement-bliss",
                "Engagement",
                "Engagement & Ring Ceremony",
                "Intimate pastel floral ring backdrop with gourmet lunch or dinner setup",
                85000,
                "lotus-banquet",
                "100 – 350 Guests",
                json.dumps([
                    "Lotus Banquet AC Suite",
                    "Pastel Ring Arch & Couple Seating",
                    "Welcome Garland & Rosewater Service",
                    "In-House Ambient Sound System",
                    "Dedicated Gift & Trousseau Table",
                ]),
                "/static/images/real-engagement-peetam.jpg",
                "Curated Choice",
            ),
            (
                "milestone-birthday",
                "Birthday Party",
                "Milestone Birthday Bash",
                "Custom theme backdrop, balloon artistry, cake stage & kids fun zone",
                55000,
                "lotus-banquet",
                "60 – 300 Guests",
                json.dumps([
                    "Lotus Banquet AC Hall",
                    "Custom Theme Arch & Neon Name Sign",
                    "Artisanal Cake Pedestal & Spotlights",
                    "Games Host / Anchor Sound Setup",
                    "Separate Kids & Family Buffet Bay",
                ]),
                "/static/images/real-birthday-elephant.jpg",
                "Family Favorite",
            ),
            (
                "naming-ceremony",
                "Naming Ceremony",
                "Sacred Naming Ceremony (Namakaranam)",
                "Traditional floral cradle setup, morning puja ambiance & festive feast hall",
                45000,
                "lotus-banquet",
                "50 – 300 Guests",
                json.dumps([
                    "Lotus Banquet Hall (Morning Muhurtham Slot)",
                    "Decorated Wooden Cradle with Lotus & Jasmine",
                    "Brass Lamps & Traditional Rangoli Entry",
                    "Homa / Puja Friendly Ventilation",
                    "Pure Veg Banana-Leaf Dining Support",
                ]),
                "/static/images/real-naming-haldi.jpg",
                "Traditional",
            ),
            (
                "corporate-summit",
                "Corporate Event",
                "Corporate Summit & Gala",
                "Turnkey conferences, product launches, award nights & dealer meets",
                68000,
                "executive-atrium",
                "50 – 250 Guests",
                json.dumps([
                    "Executive Atrium with 4K LED Wall",
                    "Podium, Collar Mics & Recording Feed",
                    "500 Mbps Dedicated Wi-Fi",
                    "2 Hi-Tea Breaks & Executive Lunch Setup",
                    "Registration Desk & Branding Easels",
                ]),
                "/static/images/real-birthday-stage.jpg",
                "Business Ready",
            ),
            (
                "custom-celebration",
                "Custom Event",
                "Custom Event (Your Vision)",
                "Half-saree, thread ceremony, anniversary, baby shower or exhibition — fully modular",
                38000,
                "lotus-banquet",
                "40 – 2,000 Guests",
                json.dumps([
                    "Choice of Any Hall or Lawn Slot",
                    "Pay Only for Services You Select",
                    "Flexible Early-Morning or Late-Night Hours",
                    "Outside Vendor Friendly Option",
                    "Personalized Floor Plan Consultation",
                ]),
                "/static/images/real-puja-ganesha.jpg",
                "100% Flexible",
            ),
        ]
        cur.executemany(
            "INSERT INTO packages VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            packages,
        )

    if cur.execute("SELECT COUNT(*) FROM addons").fetchone()[0] == 0:
        addons = [
            ("decor-classic", "Decor & Stage", "Classic Fresh Floral & Drape Decor", "Stage backdrop, entrance arch & welcome floral standees", "flat", 28000),
            ("decor-royal", "Decor & Stage", "Royal Designer Mandap / Crystal Stage", "Custom theme architecture, exotic blooms, chandeliers & aisle props", "flat", 65000),
            ("photo-pro", "Photography", "Candid Photo + 4K Cinema + Drone", "2 candid photographers, 2 cinematographers, drone & highlights reel", "flat", 45000),
            ("dj-led", "Sound & Visuals", "DJ, Concert Sound & 16x9 LED Wall", "Pro DJ console, truss lighting, 4K LED backdrop & cold pyro entry", "flat", 32000),
            ("makeup-bridal", "Beauty & Styling", "Celebrity Bridal / Party Makeup", "HD/Airbrush styling, saree draping & hair for host/bride", "flat", 18000),
            ("live-counters", "Food & Beverage", "Live Chaat, Mocktail & Dessert Bar", "4 curated live counters with uniformed servers", "flat", 26000),
            ("valet-hospitality", "Hospitality", "6-Member Valet & Guest Welcome Desk", "Uniformed valet drivers, umbrellas & VIP escort", "flat", 12000),
            ("puja-setup", "Tradition", "Traditional Muhurtham & Nadaswaram Setup", "Brass lamps, havan kund, banana trees & live Nadaswaram duo", "flat", 15000),
        ]
        cur.executemany("INSERT INTO addons VALUES (?, ?, ?, ?, ?, ?)", addons)

    if cur.execute("SELECT COUNT(*) FROM bookings").fetchone()[0] == 0:
        today = date.today()
        samples = [
            (
                "ACV-2026-1001",
                "Srinivas Rao & Family",
                "9848011223",
                "srinivas.rao@example.com",
                "Wedding",
                "royal-wedding",
                "grand-maharaja",
                (today + timedelta(days=3)).isoformat(),
                "Full Day (6 AM - 11:30 PM)",
                750,
                "royal-veg",
                json.dumps(["decor-royal", "photo-pro", "puja-setup"]),
                "Early morning 5:30 AM Muhurtham access requested",
                645000,
                150000,
                "confirmed",
            ),
            (
                "ACV-2026-1002",
                "Harika & Karthik",
                "9912345678",
                "harika.k@example.com",
                "Engagement",
                "engagement-bliss",
                "lotus-banquet",
                (today + timedelta(days=5)).isoformat(),
                "Morning (6 AM - 2 PM)",
                220,
                "classic-veg",
                json.dumps(["decor-classic", "photo-pro"]),
                "Pastel rose & jasmine ring arch",
                224000,
                55000,
                "confirmed",
            ),
            (
                "ACV-2026-1003",
                "Vizianagaram Tech Forum",
                "9440123456",
                "events@vzmtech.in",
                "Corporate Event",
                "corporate-summit",
                "executive-atrium",
                (today + timedelta(days=7)).isoformat(),
                "Full Day (6 AM - 11:30 PM)",
                180,
                "executive-buffet",
                json.dumps(["dj-led"]),
                "Dual projector + registration desks at lobby",
                199000,
                50000,
                "confirmed",
            ),
            (
                "ACV-2026-1004",
                "Lakshmi Narayana",
                "9866554433",
                "lakshmi.n@example.com",
                "Naming Ceremony",
                "naming-ceremony",
                "lotus-banquet",
                (today + timedelta(days=10)).isoformat(),
                "Morning (6 AM - 2 PM)",
                160,
                "classic-veg",
                json.dumps(["puja-setup"]),
                "Traditional banana leaf lunch for 160 guests",
                148000,
                40000,
                "pending",
            ),
        ]
        cur.executemany(
            """
            INSERT INTO bookings (
                booking_ref, customer_name, customer_phone, customer_email,
                event_type, package_id, hall_id, event_date, time_slot,
                guest_count, catering_tier, addons_json, custom_requirements,
                estimated_total, advance_amount, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            samples,
        )

    # Always sync real photo paths for halls and packages
    hall_imgs = {
        "grand-maharaja": "/static/images/real-wedding-mandap.jpg",
        "royal-lawn": "/static/images/real-naming-haldi.jpg",
        "lotus-banquet": "/static/images/real-birthday-elephant.jpg",
        "executive-atrium": "/static/images/real-birthday-stage.jpg",
        "full-buyout": "/static/images/real-reception-lotus.jpg",
    }
    for hid, img_path in hall_imgs.items():
        cur.execute("UPDATE halls SET image = ? WHERE id = ?", (img_path, hid))

    pkg_imgs = {
        "royal-wedding": "/static/images/real-wedding-mandap.jpg",
        "grand-reception": "/static/images/real-reception-lotus.jpg",
        "engagement-bliss": "/static/images/real-engagement-peetam.jpg",
        "milestone-birthday": "/static/images/real-birthday-elephant.jpg",
        "naming-ceremony": "/static/images/real-naming-haldi.jpg",
        "corporate-summit": "/static/images/real-birthday-stage.jpg",
        "custom-celebration": "/static/images/real-puja-ganesha.jpg",
    }
    for pid, img_path in pkg_imgs.items():
        cur.execute("UPDATE packages SET image = ? WHERE id = ?", (img_path, pid))

    conn.commit()
    conn.close()
