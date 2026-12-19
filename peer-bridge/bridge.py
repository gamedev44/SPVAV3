#!/usr/bin/env python3
import base64
import json
import mimetypes
import os
import threading
import time
import uuid
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

ROOT = os.path.dirname(os.path.abspath(__file__))
HOST = "127.0.0.1"
PORT = 8791
PEER_FILE = os.path.join(ROOT, "peer-id.txt")
INBOX = os.path.join(ROOT, "inbox.jsonl")
OUTBOX = os.path.join(ROOT, "outbox.jsonl")
PAIR_FILE = os.path.join(ROOT, "pair-code.txt")
PAIR_JSON = os.path.join(ROOT, "pair.json")
ROOT_PAIR_JSON = os.path.join(os.path.dirname(ROOT), "pair.json")
ROOT_PEER_JSON = os.path.join(os.path.dirname(ROOT), "peer.json")
IMAGE_DIR = os.path.join(ROOT, "inbox-images")
OUT_IMAGE_DIR = os.path.join(ROOT, "outbox-images")
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
ACTION_CODE = "2552"
LOCK = threading.Lock()
CHANNEL = {"open": False, "peer": "", "ts": 0}
PEER_HOST = {"thread": None, "stop": threading.Event(), "alive": False}
MAX_IMAGE_BYTES = 2_000_000
IMAGE_MIME = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
}


def load_image(body):
    raw_b64 = str(body.get("image", "")).strip()
    path = str(body.get("path", "")).strip()
    mime = str(body.get("mime", "")).strip()
    data = b""
    if raw_b64:
        if raw_b64.startswith("data:") and "," in raw_b64:
            header, raw_b64 = raw_b64.split(",", 1)
            if not mime and ";" in header:
                mime = header[5:].split(";", 1)[0]
        data = base64.b64decode(raw_b64, validate=False)
    elif path:
        if not os.path.isfile(path):
            raise ValueError("image path not found")
        ext = os.path.splitext(path)[1].lower()
        mime = mime or IMAGE_MIME.get(ext) or mimetypes.guess_type(path)[0] or ""
        with open(path, "rb") as f:
            data = f.read()
    else:
        return None
    if not data:
        raise ValueError("empty image")
    if len(data) > MAX_IMAGE_BYTES:
        raise ValueError("image too large")
    if mime not in IMAGE_MIME.values():
        raise ValueError("unsupported image type")
    return {"image": base64.b64encode(data).decode("ascii"), "mime": mime}


def pair_code():
    if os.path.exists(PAIR_FILE):
        value = open(PAIR_FILE, encoding="utf-8").read().strip().upper()
        if len(value) == 6 and all(ch in CODE_ALPHABET for ch in value):
            return value
    value = "".join(CODE_ALPHABET[b % len(CODE_ALPHABET)] for b in os.urandom(6))
    with open(PAIR_FILE, "w", encoding="utf-8") as f:
        f.write(value + "\n")
    return value


def write_pair():
    payload = {"code": pair_code(), "id": peer_id()}
    raw = json.dumps(payload)
    for path in (PAIR_JSON, ROOT_PAIR_JSON):
        with open(path, "w", encoding="utf-8") as f:
            f.write(raw + "\n")
    with open(ROOT_PEER_JSON, "w", encoding="utf-8") as f:
        f.write(json.dumps({"id": payload["id"]}) + "\n")
    return payload


def save_image(image, folder):
    os.makedirs(folder, exist_ok=True)
    ext = {v: k for k, v in IMAGE_MIME.items()}.get(image["mime"], ".png")
    name = time.strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:8] + ext
    path = os.path.join(folder, name)
    with open(path, "wb") as f:
        f.write(base64.b64decode(image["image"]))
    return path, name


def save_inbox_image(image):
    path, _name = save_image(image, IMAGE_DIR)
    return path


def peer_id():
    if os.path.exists(PEER_FILE):
        value = open(PEER_FILE, encoding="utf-8").read().strip()
        if value:
            return value
    value = "spva-" + uuid.uuid4().hex[:12]
    with open(PEER_FILE, "w", encoding="utf-8") as f:
        f.write(value + "\n")
    return value


def append_jsonl(path, obj):
    with LOCK:
        with open(path, "a", encoding="utf-8") as f:
            f.write(json.dumps(obj, ensure_ascii=False) + "\n")


def read_jsonl(path):
    if not os.path.exists(path):
        return []
    rows = []
    with LOCK:
        with open(path, encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line:
                    rows.append(json.loads(line))
    return rows


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def log_message(self, fmt, *args):
        return

    def _json(self, code, payload):
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(raw)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Bridge-Auth")
        self.end_headers()

    def _authorized(self, parsed):
        query = parse_qs(parsed.query).get("auth", [""])[0].strip()
        header = (self.headers.get("X-Bridge-Auth") or "").strip()
        return query == ACTION_CODE or header == ACTION_CODE

    def _read_json(self):
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        return json.loads(self.rfile.read(length).decode("utf-8"))

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/peer":
            self._json(200, {"id": peer_id()})
            return
        if parsed.path == "/api/standby":
            live = bool(PEER_HOST["thread"] and PEER_HOST["thread"].is_alive() and not PEER_HOST["stop"].is_set())
            self._json(200, {
                "mode": "live" if live else "idle",
                "id": peer_id(),
                "alive": bool(CHANNEL.get("alive")),
                "open": bool(CHANNEL.get("open")),
            })
            return
        if parsed.path == "/api/channel":
            self._json(200, dict(CHANNEL))
            return
        if parsed.path == "/api/pair":
            wanted = parse_qs(parsed.query).get("code", [""])[0].strip().upper()
            current = write_pair()
            if wanted and wanted != current["code"]:
                self._json(404, {"error": "unknown code"})
                return
            self._json(200, current)
            return
        if parsed.path == "/api/inbox":
            rows = []
            for row in read_jsonl(INBOX):
                item = dict(row)
                if row.get("path"):
                    item["imageUrl"] = "/api/inbox-image/" + os.path.basename(row["path"])
                rows.append(item)
            self._json(200, rows)
            return
        if parsed.path == "/api/replies":
            after = int(parse_qs(parsed.query).get("after", ["0"])[0])
            rows = []
            for row in read_jsonl(OUTBOX):
                if int(row.get("id", 0)) <= after:
                    continue
                item = {"id": row.get("id"), "ts": row.get("ts"), "text": row.get("text", "")}
                if row.get("imageUrl"):
                    item["imageUrl"] = row["imageUrl"]
                    item["mime"] = row.get("mime", "")
                rows.append(item)
            self._json(200, rows)
            return
        if parsed.path.startswith("/api/image/") or parsed.path.startswith("/api/inbox-image/"):
            if not self._authorized(parsed):
                self._json(403, {"error": "auth required"})
                return
            name = os.path.basename(parsed.path)
            folder = OUT_IMAGE_DIR if parsed.path.startswith("/api/image/") else IMAGE_DIR
            path = os.path.join(folder, name)
            if not os.path.isfile(path):
                self._json(404, {"error": "missing image"})
                return
            mime = IMAGE_MIME.get(os.path.splitext(name)[1].lower(), "application/octet-stream")
            with open(path, "rb") as f:
                data = f.read()
            self.send_response(200)
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(data)
            return
        if parsed.path in ("/", "/index.html"):
            self.path = "/index.html"
        super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        body = self._read_json()
        text = str(body.get("text", "")).strip()
        if parsed.path == "/api/inbox":
            try:
                image = load_image(body)
            except Exception as err:
                self._json(400, {"error": str(err)})
                return
            if image and not self._authorized(parsed):
                self._json(403, {"error": "auth required"})
                return
            if not text and not image:
                self._json(400, {"error": "empty"})
                return
            item = {"ts": body.get("ts") or int(time.time() * 1000), "text": text}
            if image:
                item["path"] = save_inbox_image(image)
                item["mime"] = image["mime"]
                item["imageUrl"] = "/api/inbox-image/" + os.path.basename(item["path"])
            append_jsonl(INBOX, item)
            start_peer_host()
            self._json(200, {"ok": True, "ts": item["ts"], "path": item.get("path"), "imageUrl": item.get("imageUrl")})
            return
        if parsed.path == "/api/wake":
            start_peer_host()
            self._json(200, {"ok": True, "mode": "live", "id": peer_id()})
            return
        if parsed.path == "/api/sleep":
            stop_peer_host()
            self._json(200, {"ok": True, "mode": "idle"})
            return
        if parsed.path == "/api/channel":
            CHANNEL["open"] = bool(body.get("open"))
            CHANNEL["peer"] = str(body.get("peer") or peer_id())
            CHANNEL["status"] = str(body.get("status") or "")
            CHANNEL["alive"] = bool(body.get("alive"))
            CHANNEL["ts"] = int(time.time() * 1000)
            self._json(200, dict(CHANNEL))
            return
        if parsed.path == "/api/action":
            if not self._authorized(parsed):
                self._json(403, {"error": "auth required"})
                return
            self._json(200, {"ok": True, "action": text or body.get("action", "")})
            return
        if parsed.path == "/api/reply":
            try:
                image = load_image(body)
            except Exception as err:
                self._json(400, {"error": str(err)})
                return
            if not text and not image:
                self._json(400, {"error": "empty"})
                return
            rows = read_jsonl(OUTBOX)
            item = {"id": (rows[-1]["id"] + 1) if rows else 1, "ts": int(time.time() * 1000), "text": text}
            if image:
                path, name = save_image(image, OUT_IMAGE_DIR)
                item["imageUrl"] = "/api/image/" + name
                item["mime"] = image["mime"]
                item["path"] = path
                item["name"] = name
            append_jsonl(OUTBOX, item)
            start_peer_host()
            public = {k: item[k] for k in ("id", "ts", "text", "mime", "imageUrl", "path", "name") if k in item}
            public["hasImage"] = bool(image)
            self._json(200, public)
            return
        self._json(404, {"error": "not found"})


def start_peer_host():
    if PEER_HOST["thread"] and PEER_HOST["thread"].is_alive() and not PEER_HOST["stop"].is_set():
        return
    PEER_HOST["stop"].clear()
    thread = threading.Thread(target=host_peer, daemon=True)
    PEER_HOST["thread"] = thread
    thread.start()


def stop_peer_host():
    PEER_HOST["stop"].set()
    CHANNEL["open"] = False
    CHANNEL["alive"] = False


def host_peer():
    try:
        from playwright.sync_api import sync_playwright
    except Exception as err:
        print("open receiver.html manually:", err, flush=True)
        return
    url = f"http://{HOST}:{PORT}/receiver.html?v={int(time.time())}"
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        for _ in range(40):
            try:
                page.goto(url, wait_until="domcontentloaded", timeout=5000)
                break
            except Exception:
                time.sleep(0.25)
        print("peer host ready", flush=True)
        PEER_HOST["alive"] = True
        idle_since = time.time()
        saw_open = False
        while not PEER_HOST["stop"].is_set():
            time.sleep(0.5)
            if CHANNEL.get("open"):
                saw_open = True
                idle_since = time.time()
            elif saw_open and time.time() - idle_since > 4:
                break
            elif not saw_open and time.time() - idle_since > 45:
                break
        try:
            browser.close()
        except Exception:
            pass
    PEER_HOST["alive"] = False
    CHANNEL["open"] = False
    CHANNEL["alive"] = False
    print("peer host idle", flush=True)


if __name__ == "__main__":
    pair = write_pair()
    httpd = ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"bridge http://{HOST}:{PORT}/index.html peer={pair['id']} standby", flush=True)
    httpd.serve_forever()
