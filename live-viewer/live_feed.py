"""Comments and gifts of one public LIVE, read as a signed-out visitor.

Optional: needs the TikTokLive package. It asks Euler Stream, a third party, to
sign the connection, so that service sees the public room number and our address.
"""
import asyncio
import logging
import time
from collections import deque
from urllib.request import getproxies

try:
    import httpx
    from TikTokLive import TikTokLiveClient
    from TikTokLive.client.errors import SignatureRateLimitError
    from TikTokLive.events import CommentEvent, GiftEvent
except ImportError:
    TikTokLiveClient = None

AVAILABLE = TikTokLiveClient is not None
RETRIES = (5, 20, 60, 120)  # seconds between attempts
log = logging.getLogger("jabal-live")


class Feed:
    KEEP = 300  # how many recent items a page can still ask for

    def __init__(self, user, room_id):
        self.user, self.room_id = user, room_id
        self.items, self.count, self.diamonds = deque(maxlen=self.KEEP), 0, 0
        self.state, self.seen = "connecting", deque(maxlen=1000)
        self.task = asyncio.create_task(self._run()) if AVAILABLE else None
        if not AVAILABLE:
            self.state = "unavailable"

    def add(self, kind, user, message_id, **data):
        if message_id and message_id in self.seen:  # a reconnect replays recent messages
            return
        self.seen.append(message_id)
        self.count += 1
        name = getattr(user, "nickname", "") or getattr(user, "display_id", "") or "؟"
        self.items.append({"n": self.count, "kind": kind, "name": name[:60],
                           "user": (getattr(user, "display_id", "") or "")[:30], "time": int(time.time()), **data})

    def on_comment(self, event):
        if event.content:
            self.add("comment", event.user, _message_id(event), text=event.content[:500])

    def on_gift(self, event):
        # A streak sends an event per tap; only its last one carries the total.
        if event.gift is None or event.streaking:
            return
        count = max(event.repeat_count or 1, 1)
        diamonds = count * (event.gift.diamond_count or 0)
        before = self.count
        self.add("gift", event.user, _message_id(event), text=(event.gift.name or "هدية")[:60],
                 count=count, diamonds=diamonds)
        if self.count > before:
            self.diamonds += diamonds

    def after(self, number):
        return {"state": self.state, "last": self.count, "diamonds": self.diamonds,
                "items": [i for i in self.items if i["n"] > number]}

    async def _run(self):
        attempt = 0
        while True:
            began, wait = time.monotonic(), 0
            proxy = getproxies().get("https")
            client = TikTokLiveClient(self.user, ws_proxy=httpx.Proxy(proxy) if proxy else None)
            client.ignore_broken_payload = True
            client.add_listener(CommentEvent, self.on_comment)
            client.add_listener(GiftEvent, self.on_gift)
            try:
                # The room is known already, so TikTok is not asked about it again.
                task = await asyncio.wait_for(client.start(room_id=self.room_id, fetch_live_check=False), 25)
                self.state = "live"
                await task
            except SignatureRateLimitError as exc:
                log.warning("feed: rate limited")
                self.state, wait = "limited", _retry_after(exc)
            except Exception as exc:  # the library raises many kinds; the video must go on
                log.warning("feed: %s", type(exc).__name__)
            finally:
                await _close(client)
            attempt = 0 if time.monotonic() - began > 120 else attempt
            if attempt >= len(RETRIES):
                self.state = "failed"
                return
            if self.state == "live":
                self.state = "connecting"
            await asyncio.sleep(max(wait, RETRIES[attempt]))
            attempt += 1

    async def stop(self):
        if self.task:
            self.task.cancel()
            await asyncio.gather(self.task, return_exceptions=True)


def _message_id(event):
    return getattr(event.common, "msg_id", 0) if event.common else 0


def _retry_after(exc):
    try:
        return min(max(int(exc.retry_after), 30), 3600)
    except (TypeError, ValueError):
        return 300


async def _close(client):
    # client.close() cannot be used inside a running event loop.
    for step in (client.disconnect, client.web.close):
        try:
            await asyncio.wait_for(step(), 5)
        except Exception as exc:
            log.debug("feed close: %s", type(exc).__name__)
