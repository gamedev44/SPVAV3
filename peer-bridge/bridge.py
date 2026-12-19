#!/usr/bin/env python3
import json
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
LOCK = threading.Lock()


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
        self.end_headers()
        self.wfile.write(raw)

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
        if parsed.path == "/api/inbox":
            self._json(200, read_jsonl(INBOX))
            return
        if parsed.path == "/api/replies":
            after = int(parse_qs(parsed.query).get("after", ["0"])[0])
            rows = [r for r in read_jsonl(OUTBOX) if int(r.get("id", 0)) > after]
            self._json(200, rows)
            return
        if parsed.path in ("/", "/index.html"):
            self.path = "/index.html"
        super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        body = self._read_json()
        text = str(body.get("text", "")).strip()
        if parsed.path == "/api/inbox":
            if not text:
                self._json(400, {"error": "empty"})
                return
            append_jsonl(INBOX, {"ts": body.get("ts") or int(time.time() * 1000), "text": text})
            self._json(200, {"ok": True})
            return
        if parsed.path == "/api/reply":
            if not text:
                self._json(400, {"error": "empty"})
                return
            rows = read_jsonl(OUTBOX)
            item = {"id": (rows[-1]["id"] + 1) if rows else 1, "ts": int(time.time() * 1000), "text": text}
            append_jsonl(OUTBOX, item)
            self._json(200, item)
            return
        self._json(404, {"error": "not found"})


if __name__ == "__main__":
    peer_id()
    httpd = ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"bridge http://{HOST}:{PORT}/receiver.html peer={peer_id()}", flush=True)
    httpd.serve_forever()
