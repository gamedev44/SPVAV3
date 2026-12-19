# SPVA peer bridge

Phone messaging to this PC over PeerJS WebRTC. The free cloud broker at 0.peerjs.com needs no API key. Signaling only. Text and photo files travel on the data channel. The phone page reads the stable peer ID from `peer.json`.

## Phone

1. Keep this PC awake with `python peer-bridge/bridge.py` running. That process holds peer ID `spva-8181492c3c4f`.
2. Open `https://gamedev44.github.io/SPVAV3/` on the phone and leave the tab open like an SMS thread.
3. Wait for **Live channel open**. The page reconnects on its own after sleep or a network change.
4. Type or speak to send text. Enter action code `2552` before Photo or any action request.
5. Agent image replies appear as download links. Incoming phone photos are saved under `peer-bridge/inbox-images`.

## This PC

```text
python peer-bridge/bridge.py
```

Inbox text and image paths land in `peer-bridge/inbox.jsonl` and `peer-bridge/inbox-images`. Post replies to `http://127.0.0.1:8791/api/reply`. Channel state is at `http://127.0.0.1:8791/api/channel`.
