# SPVA peer bridge

Phone messaging to this PC over PeerJS. No Tailscale and no app install.

## Phone

1. Keep this PC awake, with `python peer-bridge/bridge.py` running and `receiver.html` open on this machine.
2. On the phone, open the GitHub Pages URL in any mobile browser:

   `https://gamedev44.github.io/SPVAV3/peer-bridge/index.html`

3. The page auto-connects to peer ID `spva-8181492c3c4f`.
4. Type a message and tap Send, or tap Speak and talk.
5. Messages land in `peer-bridge/inbox.jsonl` and at `http://127.0.0.1:8791/api/inbox`.
6. A reply posted to `http://127.0.0.1:8791/api/reply` appears on the phone.

Open `index.html` on the phone. Do not open `receiver.html` on the phone. That page must stay on this PC, because only one device can own the peer ID.

## This PC

```text
python peer-bridge/bridge.py
```

Then open `http://127.0.0.1:8791/receiver.html`.
