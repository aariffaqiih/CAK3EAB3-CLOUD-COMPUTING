#!/usr/bin/env python3
"""
RoomSync - Campus Room & Lab Booking System (12-Factor App Edition)
Course: CAK3EAB3 Komputasi Awan dan Terdistribusi - Universitas Telkom Purwokerto
Twelve-Factor Principles Applied:
  1. Codebase: Single repository tracked in Git (multiple environments via config)
  2. Dependencies: Explicitly declared in backend/requirements.txt & frontend/package.json
  3. Config: Loaded strictly from environment variables / .env via backend/config.py
"""

import json
import mimetypes
import re
import socket
import threading
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

try:
    from backend.config import load_config
except ImportError:
    from config import load_config

CFG = load_config()
BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "frontend"

LOCK = threading.Lock()

# ==============================================================================
# IN-MEMORY JSON / PYTHON DICTIONARY DATA STORE (NO EXTERNAL DATABASE)
# ==============================================================================
DEFAULT_SEED = {
    "users": {
        "USR-001": {
            "id": "USR-001",
            "name": "'Aarif Rahmaan Jalaluddin Faqiih",
            "email": "aarif.faqiih@student.telkomuniversity.ac.id",
            "role": "admin",
            "department": "NIM 103112430182 - Informatics (IF)",
        },
        "USR-002": {
            "id": "USR-002",
            "name": "Atha Muyassar",
            "email": "atha.muyassar@student.telkomuniversity.ac.id",
            "role": "student",
            "department": "NIM 103112430185 - Informatics (IF)",
        },
        "USR-003": {
            "id": "USR-003",
            "name": "Maleachi Ranu Edison",
            "email": "maleachi.edison@telkomuniversity.ac.id",
            "role": "lecturer",
            "department": "NIM 103112430176 - Informatics (IF)",
        },
        "USR-004": {
            "id": "USR-004",
            "name": "Zulfan Hanif Ihsani",
            "email": "zulfan.ihsani@student.telkomuniversity.ac.id",
            "role": "student",
            "department": "NIM 103112430221 - Informatics (IF)",
        },
    },
    "rooms": {
        "RM-204": {
            "id": "RM-204",
            "name": "Lab Cloud A-204",
            "building": "TULT Fl. 2",
            "capacity": 40,
            "facilities": ["40 Workstations", "Projector", "Gigabit LAN"],
            "status": "active",
        },
        "RM-101": {
            "id": "RM-101",
            "name": "Seminar Hall B-101",
            "building": "GKU Fl. 1",
            "capacity": 80,
            "facilities": ["Audio System", "Wireless Mic", "Dual Screen"],
            "status": "active",
        },
        "RM-305": {
            "id": "RM-305",
            "name": "NetLab C-305",
            "building": "TULT Fl. 3",
            "capacity": 30,
            "facilities": ["Cisco Rack", "Projector", "Whiteboard"],
            "status": "active",
        },
        "RM-402": {
            "id": "RM-402",
            "name": "AI & Data Lab D-402",
            "building": "TULT Fl. 4",
            "capacity": 35,
            "facilities": ["GPU Nodes", "Smart TV", "AC"],
            "status": "active",
        },
        "RM-110": {
            "id": "RM-110",
            "name": "Discussion Pod E-110",
            "building": "CAC Fl. 1",
            "capacity": 12,
            "facilities": ["Whiteboard", "HDMI Display"],
            "status": "maintenance",
        },
    },
    "bookings": {
        "BK-101": {
            "id": "BK-101",
            "user_id": "USR-001",
            "room_id": "RM-204",
            "date": "2026-11-25",
            "start_time": "10:00",
            "end_time": "12:00",
            "attendees": 32,
            "purpose": "Cloud Computing Practicum - Group 4",
            "status": "confirmed",
        },
        "BK-102": {
            "id": "BK-102",
            "user_id": "USR-002",
            "room_id": "RM-305",
            "date": "2026-11-25",
            "start_time": "10:00",
            "end_time": "12:00",
            "attendees": 24,
            "purpose": "Twelve-Factor SaaS Lab",
            "status": "confirmed",
        },
        "BK-103": {
            "id": "BK-103",
            "user_id": "USR-003",
            "room_id": "RM-101",
            "date": "2026-11-26",
            "start_time": "13:00",
            "end_time": "15:00",
            "attendees": 65,
            "purpose": "SaaS Multi-Tenancy Architecture Lecture",
            "status": "pending",
        },
    },
}

DATA_STORE = (
    json.loads(json.dumps(DEFAULT_SEED))
    if CFG.seed_demo_data
    else {"users": {}, "rooms": {}, "bookings": {}}
)

COUNTERS = {"user": 5, "room": 500, "booking": 104}


def next_id(kind: str, prefix: str) -> str:
    val = COUNTERS[kind]
    COUNTERS[kind] += 1
    return f"{prefix}-{val:03d}"


def time_overlaps(s1: str, e1: str, s2: str, e2: str) -> bool:
    return s1 < e2 and s2 < e1


def has_conflict(room_id: str, date: str, start_time: str, end_time: str, exclude_booking_id: str = None):
    for bid, b in DATA_STORE["bookings"].items():
        if exclude_booking_id and bid == exclude_booking_id:
            continue
        if b["status"] == "rejected":
            continue
        if b["room_id"] == room_id and b["date"] == date:
            if time_overlaps(start_time, end_time, b["start_time"], b["end_time"]):
                return b
    return None


def enrich_booking(b: dict) -> dict:
    user = DATA_STORE["users"].get(b["user_id"], {})
    room = DATA_STORE["rooms"].get(b["room_id"], {})
    return {
        **b,
        "user_name": user.get("name", "Unknown User"),
        "user_role": user.get("role", "unknown"),
        "room_name": room.get("name", "Unknown Room"),
        "room_building": room.get("building", "-"),
        "room_capacity": room.get("capacity", 0),
    }


class RoomSyncHandler(BaseHTTPRequestHandler):
    server_version = "RoomSyncSaaS/1.3"

    def log_message(self, format, *args):
        if CFG.log_level == "DEBUG" or (args and str(args[1]).startswith(("4", "5"))):
            print(f"[{CFG.app_name}:{CFG.app_env}] {self.address_string()} - {format % args}")

    def send_json(self, status: int, payload):
        body = json.dumps(payload, indent=2).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", CFG.cors_allow_origin)
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(body)

    def read_json_body(self):
        length = int(self.headers.get("Content-Length", 0))
        if length <= 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8")
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            return None

    def serve_static(self, path: str):
        rel = "index.html" if path in ("", "/") else path.lstrip("/")
        safe_path = (FRONTEND_DIR / rel).resolve()
        if not str(safe_path).startswith(str(FRONTEND_DIR.resolve())) or not safe_path.is_file():
            safe_path = FRONTEND_DIR / "index.html"
        data = safe_path.read_bytes()
        ctype, _ = mimetypes.guess_type(str(safe_path))
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", f"{ctype or 'application/octet-stream'}; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        self.send_response(HTTPStatus.NO_CONTENT)
        self.send_header("Access-Control-Allow-Origin", CFG.cors_allow_origin)
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    # ==========================================================================
    # GET ROUTES
    # ==========================================================================
    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path.rstrip("/") or "/"
        qs = parse_qs(parsed.query)

        if not path.startswith("/api"):
            return self.serve_static(path)

        with LOCK:
            if path == "/api/config":
                return self.send_json(200, CFG.to_public_dict())

            if path == "/api/health":
                return self.send_json(200, {
                    "status": "healthy",
                    "app": f"{CFG.app_name} - Campus Room & Lab Booking System",
                    "app_env": CFG.app_env,
                    "config_source": CFG.config_source,
                    "host": socket.gethostname(),
                    "dependencies_manifest": "backend/requirements.txt",
                    "persistence": "in-memory JSON/dict (no database)",
                    "counts": {k: len(v) for k, v in DATA_STORE.items()},
                })

            # Multi-Entity Dashboard Summary (Users + Rooms + Bookings)
            if path == "/api/dashboard":
                rooms = list(DATA_STORE["rooms"].values())
                bookings = list(DATA_STORE["bookings"].values())
                active_rooms = [r for r in rooms if r["status"] == "active"]
                confirmed = [b for b in bookings if b["status"] == "confirmed"]
                pending = [b for b in bookings if b["status"] == "pending"]
                util = {}
                for r in rooms:
                    cnt = sum(1 for b in bookings if b["room_id"] == r["id"] and b["status"] != "rejected")
                    util[r["id"]] = {"room_id": r["id"], "room_name": r["name"], "booking_count": cnt}
                return self.send_json(200, {
                    "host": socket.gethostname(),
                    "app_env": CFG.app_env,
                    "config_source": CFG.config_source,
                    "total_users": len(DATA_STORE["users"]),
                    "total_rooms": len(rooms),
                    "active_rooms": len(active_rooms),
                    "total_bookings": len(bookings),
                    "confirmed_bookings": len(confirmed),
                    "pending_bookings": len(pending),
                    "room_utilization": list(util.values()),
                })

            # Multi-Entity Available Rooms Filter (Rooms + Bookings)
            if path == "/api/rooms/available":
                date = (qs.get("date") or [""])[0].strip()
                start_time = (qs.get("start_time") or [""])[0].strip()
                end_time = (qs.get("end_time") or [""])[0].strip()
                min_cap = int((qs.get("min_capacity") or ["0"])[0] or 0)
                q = (qs.get("q") or [""])[0].strip().lower()

                result = []
                for r in DATA_STORE["rooms"].values():
                    if q and q not in r["name"].lower() and q not in r["building"].lower():
                        continue
                    if r["capacity"] < min_cap:
                        continue
                    conflict = None
                    if date and start_time and end_time:
                        conflict = has_conflict(r["id"], date, start_time, end_time)
                    avail = (r["status"] == "active") and (conflict is None)
                    result.append({
                        **r,
                        "available_for_slot": avail,
                        "conflict_booking_id": conflict["id"] if conflict else None,
                    })
                return self.send_json(200, {"rooms": result, "entities_used": ["Rooms", "Bookings"]})

            # CRUD READ: Users
            if path == "/api/users":
                return self.send_json(200, {"users": list(DATA_STORE["users"].values())})
            m = re.fullmatch(r"/api/users/([^/]+)", path)
            if m:
                u = DATA_STORE["users"].get(m.group(1))
                return self.send_json(200, u) if u else self.send_json(404, {"error": "User not found"})

            # CRUD READ: Rooms
            if path == "/api/rooms":
                return self.send_json(200, {"rooms": list(DATA_STORE["rooms"].values())})
            m = re.fullmatch(r"/api/rooms/([^/]+)", path)
            if m:
                r = DATA_STORE["rooms"].get(m.group(1))
                return self.send_json(200, r) if r else self.send_json(404, {"error": "Room not found"})

            # CRUD READ: Bookings (Joined with Users & Rooms)
            if path == "/api/bookings":
                user_filter = (qs.get("user_id") or [""])[0].strip()
                items = [
                    enrich_booking(b)
                    for b in DATA_STORE["bookings"].values()
                    if not user_filter or b["user_id"] == user_filter
                ]
                return self.send_json(200, {"bookings": items, "entities_used": ["Users", "Rooms", "Bookings"]})
            m = re.fullmatch(r"/api/bookings/([^/]+)", path)
            if m:
                b = DATA_STORE["bookings"].get(m.group(1))
                return self.send_json(200, enrich_booking(b)) if b else self.send_json(404, {"error": "Booking not found"})

        return self.send_json(404, {"error": f"Endpoint {path} not found"})

    # ==========================================================================
    # POST ROUTES (CREATE)
    # ==========================================================================
    def do_POST(self):
        path = urlparse(self.path).path.rstrip("/")
        body = self.read_json_body()
        if body is None:
            return self.send_json(400, {"error": "Invalid JSON body"})

        with LOCK:
            if path == "/api/users":
                name = str(body.get("name", "")).strip()
                email = str(body.get("email", "")).strip()
                role = str(body.get("role", "student")).strip().lower()
                dept = str(body.get("department", "Informatics (IF)")).strip()
                if not name or not email:
                    return self.send_json(400, {"error": "Fields 'name' and 'email' are required"})
                if role not in ("student", "lecturer", "admin"):
                    return self.send_json(400, {"error": "Role must be student, lecturer, or admin"})
                uid = next_id("user", "USR")
                user = {"id": uid, "name": name, "email": email, "role": role, "department": dept}
                DATA_STORE["users"][uid] = user
                return self.send_json(201, user)

            if path == "/api/rooms":
                name = str(body.get("name", "")).strip()
                building = str(body.get("building", "")).strip()
                try:
                    capacity = int(body.get("capacity", 0))
                except (TypeError, ValueError):
                    capacity = 0
                facilities = body.get("facilities", [])
                if isinstance(facilities, str):
                    facilities = [f.strip() for f in facilities.split(",") if f.strip()]
                status = str(body.get("status", "active")).strip().lower()
                if not name or not building or capacity <= 0:
                    return self.send_json(400, {"error": "Valid 'name', 'building', and positive 'capacity' are required"})
                rid = next_id("room", "RM")
                room = {
                    "id": rid,
                    "name": name,
                    "building": building,
                    "capacity": capacity,
                    "facilities": facilities,
                    "status": status if status in ("active", "maintenance") else "active",
                }
                DATA_STORE["rooms"][rid] = room
                return self.send_json(201, room)

            if path == "/api/bookings":
                user_id = str(body.get("user_id", "")).strip()
                room_id = str(body.get("room_id", "")).strip()
                date = str(body.get("date", "")).strip()
                start_time = str(body.get("start_time", "")).strip()
                end_time = str(body.get("end_time", "")).strip()
                purpose = str(body.get("purpose", "")).strip()
                try:
                    attendees = int(body.get("attendees", 1))
                except (TypeError, ValueError):
                    attendees = 1

                if user_id not in DATA_STORE["users"]:
                    return self.send_json(400, {"error": f"User '{user_id}' does not exist in Users store"})
                if room_id not in DATA_STORE["rooms"]:
                    return self.send_json(400, {"error": f"Room '{room_id}' does not exist in Rooms store"})
                room = DATA_STORE["rooms"][room_id]
                if room["status"] != "active":
                    return self.send_json(409, {"error": f"Room '{room['name']}' is currently under maintenance"})
                if not date or not start_time or not end_time or start_time >= end_time:
                    return self.send_json(400, {"error": "Valid date and time range (start_time < end_time) required"})
                if attendees > room["capacity"]:
                    return self.send_json(400, {"error": f"Attendees ({attendees}) exceed room capacity ({room['capacity']})"})
                if not purpose:
                    return self.send_json(400, {"error": "Booking purpose is required"})

                conflict = has_conflict(room_id, date, start_time, end_time)
                if conflict:
                    return self.send_json(409, {
                        "error": f"Schedule conflict with {conflict['id']} ({conflict['start_time']}-{conflict['end_time']})"
                    })

                bid = next_id("booking", "BK")
                user = DATA_STORE["users"][user_id]
                initial_status = "confirmed" if user["role"] in CFG.auto_approve_roles else "pending"
                booking = {
                    "id": bid,
                    "user_id": user_id,
                    "room_id": room_id,
                    "date": date,
                    "start_time": start_time,
                    "end_time": end_time,
                    "attendees": attendees,
                    "purpose": purpose,
                    "status": initial_status,
                }
                DATA_STORE["bookings"][bid] = booking
                return self.send_json(201, enrich_booking(booking))

        return self.send_json(404, {"error": f"Endpoint {path} not found"})

    # ==========================================================================
    # PUT / PATCH ROUTES (UPDATE)
    # ==========================================================================
    def do_PUT(self):
        self._handle_update()

    def do_PATCH(self):
        self._handle_update()

    def _handle_update(self):
        path = urlparse(self.path).path.rstrip("/")
        body = self.read_json_body()
        if body is None:
            return self.send_json(400, {"error": "Invalid JSON body"})

        with LOCK:
            m = re.fullmatch(r"/api/users/([^/]+)", path)
            if m:
                uid = m.group(1)
                u = DATA_STORE["users"].get(uid)
                if not u:
                    return self.send_json(404, {"error": "User not found"})
                for field in ("name", "email", "role", "department"):
                    if field in body and str(body[field]).strip():
                        u[field] = str(body[field]).strip()
                return self.send_json(200, u)

            m = re.fullmatch(r"/api/rooms/([^/]+)", path)
            if m:
                rid = m.group(1)
                r = DATA_STORE["rooms"].get(rid)
                if not r:
                    return self.send_json(404, {"error": "Room not found"})
                for field in ("name", "building", "status"):
                    if field in body and str(body[field]).strip():
                        r[field] = str(body[field]).strip()
                if "capacity" in body:
                    r["capacity"] = int(body["capacity"])
                if "facilities" in body:
                    fac = body["facilities"]
                    r["facilities"] = [f.strip() for f in fac.split(",") if f.strip()] if isinstance(fac, str) else fac
                return self.send_json(200, r)

            m = re.fullmatch(r"/api/bookings/([^/]+)/status", path)
            if m:
                bid = m.group(1)
                b = DATA_STORE["bookings"].get(bid)
                if not b:
                    return self.send_json(404, {"error": "Booking not found"})
                new_status = str(body.get("status", "")).strip().lower()
                if new_status not in ("confirmed", "pending", "rejected"):
                    return self.send_json(400, {"error": "Status must be confirmed, pending, or rejected"})
                if new_status == "confirmed":
                    conflict = has_conflict(b["room_id"], b["date"], b["start_time"], b["end_time"], exclude_booking_id=bid)
                    if conflict:
                        return self.send_json(409, {"error": f"Cannot approve: conflicts with {conflict['id']}"})
                b["status"] = new_status
                return self.send_json(200, enrich_booking(b))

            m = re.fullmatch(r"/api/bookings/([^/]+)", path)
            if m:
                bid = m.group(1)
                b = DATA_STORE["bookings"].get(bid)
                if not b:
                    return self.send_json(404, {"error": "Booking not found"})
                room_id = str(body.get("room_id", b["room_id"])).strip()
                date = str(body.get("date", b["date"])).strip()
                start_time = str(body.get("start_time", b["start_time"])).strip()
                end_time = str(body.get("end_time", b["end_time"])).strip()
                purpose = str(body.get("purpose", b["purpose"])).strip()
                attendees = int(body.get("attendees", b["attendees"]))
                if room_id not in DATA_STORE["rooms"]:
                    return self.send_json(400, {"error": "Target room not found"})
                if start_time >= end_time:
                    return self.send_json(400, {"error": "start_time must be earlier than end_time"})
                if attendees > DATA_STORE["rooms"][room_id]["capacity"]:
                    return self.send_json(400, {"error": "Attendees exceed room capacity"})
                conflict = has_conflict(room_id, date, start_time, end_time, exclude_booking_id=bid)
                if conflict:
                    return self.send_json(409, {"error": f"Schedule conflict with {conflict['id']}"})
                b.update({
                    "room_id": room_id,
                    "date": date,
                    "start_time": start_time,
                    "end_time": end_time,
                    "purpose": purpose,
                    "attendees": attendees,
                })
                if "status" in body and body["status"] in ("confirmed", "pending", "rejected"):
                    b["status"] = body["status"]
                return self.send_json(200, enrich_booking(b))

        return self.send_json(404, {"error": f"Endpoint {path} not found"})

    # ==========================================================================
    # DELETE ROUTES
    # ==========================================================================
    def do_DELETE(self):
        path = urlparse(self.path).path.rstrip("/")
        with LOCK:
            m = re.fullmatch(r"/api/users/([^/]+)", path)
            if m:
                uid = m.group(1)
                if uid not in DATA_STORE["users"]:
                    return self.send_json(404, {"error": "User not found"})
                removed = DATA_STORE["users"].pop(uid)
                return self.send_json(200, {"deleted": removed})

            m = re.fullmatch(r"/api/rooms/([^/]+)", path)
            if m:
                rid = m.group(1)
                if rid not in DATA_STORE["rooms"]:
                    return self.send_json(404, {"error": "Room not found"})
                removed = DATA_STORE["rooms"].pop(rid)
                return self.send_json(200, {"deleted": removed})

            m = re.fullmatch(r"/api/bookings/([^/]+)", path)
            if m:
                bid = m.group(1)
                if bid not in DATA_STORE["bookings"]:
                    return self.send_json(404, {"error": "Booking not found"})
                removed = DATA_STORE["bookings"].pop(bid)
                return self.send_json(200, {"deleted": removed})

        return self.send_json(404, {"error": f"Endpoint {path} not found"})


def main():
    server = ThreadingHTTPServer((CFG.host, CFG.port), RoomSyncHandler)
    print(
        f"{CFG.app_name} [{CFG.app_env}] running on http://{CFG.host}:{CFG.port} "
        f"(config={CFG.config_source}, campus={CFG.campus_name})"
    )
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
