import json
import mimetypes
import os
import random
import string
from datetime import date, datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

from db import get_connection, init_db

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PUBLIC_DIR = os.path.join(BASE_DIR, "public")
STATIC_DIR = os.path.join(PUBLIC_DIR, "static")

CATERING_TIERS = {
    "none": {"label": "Venue & Facilities Only (Self / Outside Catering)", "per_plate": 0},
    "classic-veg": {"label": "Traditional Telugu Veg Feast (Banana Leaf / Buffet)", "per_plate": 480},
    "royal-veg": {"label": "Royal Multi-Cuisine Veg + Live Counters", "per_plate": 720},
    "grand-nonveg": {"label": "Grand Veg & Non-Veg Banquet Spread", "per_plate": 950},
    "executive-buffet": {"label": "Corporate Hi-Tea + Executive Lunch Buffet", "per_plate": 580},
}

MANAGER_PASSCODE = "AConvention@2026"


def slots_overlap(slot_a: str, slot_b: str) -> bool:
    if "Full Day" in slot_a or "Full Day" in slot_b:
        return True
    return slot_a == slot_b


def halls_conflict(hall_a: str, hall_b: str) -> bool:
    if hall_a == "full-buyout" or hall_b == "full-buyout":
        return True
    return hall_a == hall_b


def check_slot_conflict(conn, hall_id: str, event_date: str, time_slot: str):
    rows = conn.execute(
        """
        SELECT booking_ref, hall_id, time_slot, status, customer_name, event_type
        FROM bookings
        WHERE event_date = ? AND status IN ('confirmed', 'pending', 'blocked')
        """,
        (event_date,),
    ).fetchall()

    for r in rows:
        if halls_conflict(hall_id, r["hall_id"]) and slots_overlap(time_slot, r["time_slot"]):
            return dict(r)
    return None


def generate_booking_ref(conn) -> str:
    year = date.today().year
    for _ in range(20):
        digits = "".join(random.choices(string.digits, k=4))
        ref = f"ACV-{year}-{digits}"
        exists = conn.execute("SELECT 1 FROM bookings WHERE booking_ref = ?", (ref,)).fetchone()
        if not exists:
            return ref
    return f"ACV-{year}-{int(datetime.now().timestamp()) % 100000}"


class ConventionHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def _send_json(self, status_code: int, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self):
        length = int(self.headers.get("Content-Length", 0))
        if length <= 0:
            return {}
        raw = self.rfile.read(length)
        return json.loads(raw.decode("utf-8"))

    def _serve_file(self, file_path: str, status_code: int = 200):
        if not os.path.isfile(file_path):
            self._serve_404()
            return
        mime_type, _ = mimetypes.guess_type(file_path)
        if file_path.endswith(".js"):
            mime_type = "application/javascript; charset=utf-8"
        elif file_path.endswith(".css"):
            mime_type = "text/css; charset=utf-8"
        elif file_path.endswith(".html"):
            mime_type = "text/html; charset=utf-8"
        elif file_path.endswith(".svg"):
            mime_type = "image/svg+xml"
        elif not mime_type:
            mime_type = "application/octet-stream"

        with open(file_path, "rb") as f:
            data = f.read()
        self.send_response(status_code)
        self.send_header("Content-Type", mime_type)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _serve_404(self):
        not_found_path = os.path.join(PUBLIC_DIR, "404.html")
        if os.path.isfile(not_found_path):
            return self._serve_file(not_found_path, status_code=404)
        self.send_error(404, "Page not found")

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)

        if path == "/" or path == "/index.html":
            return self._serve_file(os.path.join(PUBLIC_DIR, "index.html"))

        if path.startswith("/static/"):
            rel = path[len("/static/"):].lstrip("/\\")
            safe_path = os.path.normpath(os.path.join(STATIC_DIR, rel))
            if not safe_path.startswith(os.path.normpath(STATIC_DIR)):
                self.send_error(403, "Forbidden")
                return
            return self._serve_file(safe_path)

        if path == "/api/catalog":
            conn = get_connection()
            halls = []
            for r in conn.execute("SELECT * FROM halls ORDER BY full_day_price DESC").fetchall():
                d = dict(r)
                d["amenities"] = json.loads(d.pop("amenities_json"))
                halls.append(d)

            packages = []
            for r in conn.execute("SELECT * FROM packages").fetchall():
                d = dict(r)
                d["highlights"] = json.loads(d.pop("highlights_json"))
                packages.append(d)

            addons = [dict(r) for r in conn.execute("SELECT * FROM addons").fetchall()]
            conn.close()
            return self._send_json(
                200,
                {
                    "venue": {
                        "name": "A Conventions",
                        "address": "S/no 182/1, A CONVENTIONS, Phool Bagh Rd, near Ayyappa Swamy Temple, Vizianagaram, Andhra Pradesh 535002",
                        "short_address": "S/no 182/1, Phool Bagh Rd, near Ayyappa Swamy Temple, Vizianagaram 535002",
                        "phone": "+91 94400 69797",
                        "mobile": "+91 81218 79797",
                        "email": "bookings@aconventionsvzm.in",
                        "hours": "6:00 AM – 11:30 PM Daily",
                    },
                    "halls": halls,
                    "packages": packages,
                    "addons": addons,
                    "catering_tiers": CATERING_TIERS,
                },
            )

        if path == "/api/availability":
            target_date = qs.get("date", [None])[0]
            hall_id = qs.get("hall_id", [None])[0]
            month_prefix = qs.get("month", [None])[0]

            conn = get_connection()
            if month_prefix:
                rows = conn.execute(
                    """
                    SELECT event_date, hall_id, time_slot, status
                    FROM bookings
                    WHERE event_date LIKE ? AND status IN ('confirmed', 'pending', 'blocked')
                    """,
                    (f"{month_prefix}%",),
                ).fetchall()
                conn.close()
                return self._send_json(200, {"month": month_prefix, "slots": [dict(r) for r in rows]})

            if not target_date:
                conn.close()
                return self._send_json(400, {"error": "Provide ?date=YYYY-MM-DD or ?month=YYYY-MM"})

            halls = [dict(r) for r in conn.execute("SELECT id, name, max_guests, full_day_price, half_day_price FROM halls").fetchall()]
            time_slots = [
                "Morning (6 AM - 2 PM)",
                "Evening (4 PM - 11:30 PM)",
                "Full Day (6 AM - 11:30 PM)",
            ]
            availability = []
            for h in halls:
                if hall_id and h["id"] != hall_id:
                    continue
                slot_status = {}
                for ts in time_slots:
                    conflict = check_slot_conflict(conn, h["id"], target_date, ts)
                    slot_status[ts] = {
                        "available": conflict is None,
                        "conflict_status": conflict["status"] if conflict else None,
                    }
                availability.append({
                    "hall_id": h["id"],
                    "hall_name": h["name"],
                    "max_guests": h["max_guests"],
                    "full_day_price": h["full_day_price"],
                    "half_day_price": h["half_day_price"],
                    "slots": slot_status,
                })
            conn.close()
            return self._send_json(200, {"date": target_date, "availability": availability})

        if path == "/api/bookings/lookup":
            ref = (qs.get("ref", [""])[0]).strip().upper()
            phone = (qs.get("phone", [""])[0]).strip()
            if not ref or not phone:
                return self._send_json(400, {"error": "Booking reference and phone number are required."})

            conn = get_connection()
            row = conn.execute(
                """
                SELECT b.*, h.name AS hall_name, p.name AS package_name
                FROM bookings b
                LEFT JOIN halls h ON b.hall_id = h.id
                LEFT JOIN packages p ON b.package_id = p.id
                WHERE UPPER(b.booking_ref) = ? AND b.customer_phone LIKE ?
                """,
                (ref, f"%{phone[-10:]}"),
            ).fetchone()
            conn.close()
            if not row:
                return self._send_json(404, {"error": "No booking found matching that reference and phone number."})
            data = dict(row)
            data["addons"] = json.loads(data.pop("addons_json") or "[]")
            return self._send_json(200, {"booking": data})

        if path == "/api/admin/overview":
            passcode = self.headers.get("X-Manager-Passcode", "")
            if passcode != MANAGER_PASSCODE:
                return self._send_json(401, {"error": "Unauthorized manager passcode."})

            conn = get_connection()
            bookings = []
            for r in conn.execute(
                """
                SELECT b.*, h.name AS hall_name, p.name AS package_name
                FROM bookings b
                LEFT JOIN halls h ON b.hall_id = h.id
                LEFT JOIN packages p ON b.package_id = p.id
                ORDER BY b.event_date ASC, b.id DESC
                """
            ).fetchall():
                d = dict(r)
                d["addons"] = json.loads(d.pop("addons_json") or "[]")
                bookings.append(d)

            inquiries = [
                dict(r)
                for r in conn.execute("SELECT * FROM inquiries ORDER BY id DESC").fetchall()
            ]
            conn.close()

            confirmed_rev = sum(b["estimated_total"] for b in bookings if b["status"] == "confirmed")
            pending_count = sum(1 for b in bookings if b["status"] == "pending")
            confirmed_count = sum(1 for b in bookings if b["status"] == "confirmed")
            return self._send_json(
                200,
                {
                    "stats": {
                        "total_bookings": len(bookings),
                        "confirmed_count": confirmed_count,
                        "pending_count": pending_count,
                        "confirmed_revenue": confirmed_rev,
                        "total_inquiries": len(inquiries),
                    },
                    "bookings": bookings,
                    "inquiries": inquiries,
                },
            )

        if path.startswith("/api/"):
            return self._send_json(404, {"error": "API endpoint not found"})

        self._serve_404()

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path

        try:
            body = self._read_json()
        except Exception:
            return self._send_json(400, {"error": "Invalid JSON payload."})

        if path == "/api/estimate":
            hall_id = body.get("hall_id", "grand-maharaja")
            time_slot = body.get("time_slot", "Full Day (6 AM - 11:30 PM)")
            guest_count = max(20, int(body.get("guest_count", 250)))
            catering_tier = body.get("catering_tier", "classic-veg")
            addon_ids = body.get("addons", [])

            conn = get_connection()
            hall = conn.execute("SELECT * FROM halls WHERE id = ?", (hall_id,)).fetchone()
            if not hall:
                conn.close()
                return self._send_json(404, {"error": "Selected hall not found."})

            hall_cost = hall["full_day_price"] if "Full Day" in time_slot else hall["half_day_price"]
            tier = CATERING_TIERS.get(catering_tier, CATERING_TIERS["none"])
            catering_cost = guest_count * tier["per_plate"]

            addons_cost = 0
            selected_addons = []
            if addon_ids:
                placeholders = ",".join("?" for _ in addon_ids)
                for r in conn.execute(f"SELECT * FROM addons WHERE id IN ({placeholders})", addon_ids).fetchall():
                    addons_cost += r["unit_price"]
                    selected_addons.append(dict(r))
            conn.close()

            subtotal = hall_cost + catering_cost + addons_cost
            gst = round(subtotal * 0.05) if catering_cost > 0 else 0
            total = subtotal + gst
            advance = round(total * 0.25)

            return self._send_json(
                200,
                {
                    "breakdown": {
                        "hall_name": hall["name"],
                        "hall_cost": hall_cost,
                        "catering_label": tier["label"],
                        "per_plate": tier["per_plate"],
                        "guest_count": guest_count,
                        "catering_cost": catering_cost,
                        "addons": selected_addons,
                        "addons_cost": addons_cost,
                        "taxes_and_service": gst,
                        "estimated_total": total,
                        "advance_amount": advance,
                    }
                },
            )

        if path == "/api/bookings":
            required = ["customer_name", "customer_phone", "event_type", "hall_id", "event_date", "time_slot", "guest_count"]
            missing = [f for f in required if not body.get(f)]
            if missing:
                return self._send_json(400, {"error": f"Missing required fields: {', '.join(missing)}"})

            customer_name = str(body["customer_name"]).strip()
            customer_phone = str(body["customer_phone"]).strip()
            customer_email = str(body.get("customer_email", "")).strip()
            event_type = str(body["event_type"]).strip()
            package_id = str(body.get("package_id", "")).strip()
            hall_id = str(body["hall_id"]).strip()
            event_date = str(body["event_date"]).strip()
            time_slot = str(body["time_slot"]).strip()
            guest_count = int(body["guest_count"])
            catering_tier = str(body.get("catering_tier", "none")).strip()
            addon_ids = body.get("addons", [])
            custom_requirements = str(body.get("custom_requirements", "")).strip()
            utm_info = json.dumps(body.get("utm") or {})

            conn = get_connection()
            hall = conn.execute("SELECT * FROM halls WHERE id = ?", (hall_id,)).fetchone()
            if not hall:
                conn.close()
                return self._send_json(400, {"error": "Invalid hall selected."})

            if guest_count > hall["max_guests"]:
                conn.close()
                return self._send_json(
                    400,
                    {
                        "error": f"{hall['name']} supports up to {hall['max_guests']} guests. Please choose a larger hall or Full Estate Buyout."
                    },
                )

            conflict = check_slot_conflict(conn, hall_id, event_date, time_slot)
            if conflict:
                conn.close()
                return self._send_json(
                    409,
                    {
                        "error": f"Sorry! {hall['name']} already has a {conflict['status']} booking ({conflict['time_slot']}) on {event_date}. Please select another slot, date, or hall."
                    },
                )

            hall_cost = hall["full_day_price"] if "Full Day" in time_slot else hall["half_day_price"]
            tier = CATERING_TIERS.get(catering_tier, CATERING_TIERS["none"])
            catering_cost = guest_count * tier["per_plate"]

            addons_cost = 0
            if addon_ids:
                placeholders = ",".join("?" for _ in addon_ids)
                for r in conn.execute(f"SELECT unit_price FROM addons WHERE id IN ({placeholders})", addon_ids).fetchall():
                    addons_cost += r["unit_price"]

            subtotal = hall_cost + catering_cost + addons_cost
            gst = round(subtotal * 0.05) if catering_cost > 0 else 0
            estimated_total = subtotal + gst
            advance_amount = round(estimated_total * 0.25)

            booking_ref = generate_booking_ref(conn)
            conn.execute(
                """
                INSERT INTO bookings (
                    booking_ref, customer_name, customer_phone, customer_email,
                    event_type, package_id, hall_id, event_date, time_slot,
                    guest_count, catering_tier, addons_json, custom_requirements,
                    estimated_total, advance_amount, status, utm_info
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
                """,
                (
                    booking_ref,
                    customer_name,
                    customer_phone,
                    customer_email,
                    event_type,
                    package_id,
                    hall_id,
                    event_date,
                    time_slot,
                    guest_count,
                    catering_tier,
                    json.dumps(addon_ids),
                    custom_requirements,
                    estimated_total,
                    advance_amount,
                    utm_info,
                ),
            )
            conn.commit()
            created = dict(
                conn.execute(
                    """
                    SELECT b.*, h.name AS hall_name
                    FROM bookings b
                    LEFT JOIN halls h ON b.hall_id = h.id
                    WHERE b.booking_ref = ?
                    """,
                    (booking_ref,),
                ).fetchone()
            )
            conn.close()
            created["addons"] = addon_ids
            return self._send_json(201, {"booking": created})

        if path == "/api/bookings/cancel":
            ref = str(body.get("booking_ref", "")).strip().upper()
            phone = str(body.get("customer_phone", "")).strip()
            if not ref or not phone:
                return self._send_json(400, {"error": "Booking reference and phone are required."})
            conn = get_connection()
            row = conn.execute(
                "SELECT id, status FROM bookings WHERE UPPER(booking_ref) = ? AND customer_phone LIKE ?",
                (ref, f"%{phone[-10:]}"),
            ).fetchone()
            if not row:
                conn.close()
                return self._send_json(404, {"error": "Booking not found."})
            conn.execute("UPDATE bookings SET status = 'cancelled' WHERE id = ?", (row["id"],))
            conn.commit()
            conn.close()
            return self._send_json(200, {"message": f"Booking {ref} has been cancelled."})

        if path == "/api/inquiries":
            name = str(body.get("name", "")).strip()
            phone = str(body.get("phone", "")).strip()
            event_type = str(body.get("event_type", "Custom Event")).strip()
            preferred_date = str(body.get("preferred_date", "")).strip()
            guest_count = int(body.get("guest_count") or 0)
            message = str(body.get("message", "")).strip()
            utm_info = json.dumps(body.get("utm") or {})
            if not name or not phone:
                return self._send_json(400, {"error": "Name and phone number are required."})

            conn = get_connection()
            conn.execute(
                """
                INSERT INTO inquiries (name, phone, event_type, preferred_date, guest_count, message, utm_info)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (name, phone, event_type, preferred_date, guest_count, message, utm_info),
            )
            conn.commit()
            conn.close()
            return self._send_json(
                201,
                {"message": "Thank you! Our A Convention event concierge will call you within 30 minutes."},
            )

        if path == "/api/admin/booking-status":
            if self.headers.get("X-Manager-Passcode", "") != MANAGER_PASSCODE:
                return self._send_json(401, {"error": "Unauthorized manager passcode."})
            booking_ref = str(body.get("booking_ref", "")).strip()
            status = str(body.get("status", "")).strip()
            if status not in ("confirmed", "pending", "cancelled", "blocked"):
                return self._send_json(400, {"error": "Invalid status."})
            conn = get_connection()
            conn.execute("UPDATE bookings SET status = ? WHERE booking_ref = ?", (status, booking_ref))
            conn.commit()
            conn.close()
            return self._send_json(200, {"message": f"Booking {booking_ref} updated to {status}."})

        if path == "/api/admin/block-date":
            if self.headers.get("X-Manager-Passcode", "") != MANAGER_PASSCODE:
                return self._send_json(401, {"error": "Unauthorized manager passcode."})
            hall_id = str(body.get("hall_id", "")).strip()
            event_date = str(body.get("event_date", "")).strip()
            time_slot = str(body.get("time_slot", "Full Day (6 AM - 11:30 PM)")).strip()
            note = str(body.get("note", "Walk-in / Offline Block")).strip()
            if not hall_id or not event_date:
                return self._send_json(400, {"error": "Hall and date are required."})

            conn = get_connection()
            conflict = check_slot_conflict(conn, hall_id, event_date, time_slot)
            if conflict:
                conn.close()
                return self._send_json(409, {"error": f"Slot already reserved ({conflict['booking_ref']})."})

            ref = generate_booking_ref(conn)
            conn.execute(
                """
                INSERT INTO bookings (
                    booking_ref, customer_name, customer_phone, event_type,
                    hall_id, event_date, time_slot, guest_count,
                    custom_requirements, estimated_total, advance_amount, status
                ) VALUES (?, ?, 'Office Desk', 'Offline / Reserved', ?, ?, ?, 0, ?, 0, 0, 'blocked')
                """,
                (ref, note, hall_id, event_date, time_slot, note),
            )
            conn.commit()
            conn.close()
            return self._send_json(201, {"message": f"Date blocked ({ref})."})

        self.send_error(404, "Endpoint not found")


def run_server(port: int = 8000):
    init_db()
    server = ThreadingHTTPServer(("127.0.0.1", port), ConventionHandler)
    print(f"A Convention server running at http://127.0.0.1:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    run_server(port)
