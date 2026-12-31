"""Reads the public LIVE state of one TikTok account, as a signed-out visitor."""
import asyncio
import json
import re
import time
from urllib.parse import urlsplit

import aiohttp

ROOM_URL = "https://www.tiktok.com/api-live/user/room/"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/143.0 Safari/537.36",
    "Referer": "https://www.tiktok.com/",
}
STATES = {2: "live", 3: "paused", 4: "offline"}
CDN = re.compile(r"(^|\.)tiktokcdn(-[a-z]+)?\.com$")
USER = re.compile(r"(?:(?:https?://)?(?:www\.|m\.)?tiktok\.com/)?@?([a-z0-9_.]{2,24})(?:[/?#].*)?")


class LiveError(Exception):
    """An expected failure. `code` is stable; the page turns it into Arabic text."""

    def __init__(self, code, retry=0):
        super().__init__(code)
        self.code, self.retry = code, retry


def clean_username(text):
    match = USER.fullmatch(str(text or "").strip().lower())
    if not match or match[1].endswith(".") or ".." in match[1]:
        raise LiveError("bad_username")
    return match[1]


def _cdn_url(value):
    if not isinstance(value, str):
        return ""
    parts = urlsplit(value)
    ok = parts.scheme in ("http", "https") and CDN.search(parts.hostname or "")
    return value if ok else ""


def _streams(room):
    pull = (room.get("streamData") or {}).get("pull_data") or {}
    try:
        data = json.loads(pull.get("stream_data") or "{}").get("data") or {}
    except ValueError:
        return []
    named = {q.get("sdk_key"): q for q in (pull.get("options") or {}).get("qualities") or []}
    found = []
    for key, item in data.items():
        main = (item or {}).get("main") or {}
        url = _cdn_url(main.get("flv")) or _cdn_url(main.get("hls"))
        if key == "ao" or not url:  # "ao" is the audio-only copy
            continue
        try:
            size = json.loads(main.get("sdk_params") or "{}").get("resolution") or ""
        except ValueError:
            size = ""
        info = named.get(key) or {}
        label = "الأصلية" if key == "origin" else info.get("name") or key
        found.append({"id": key, "label": label, "size": size, "level": info.get("level") or 0, "url": url})
    return sorted(found, key=lambda s: -s["level"])


def parse_room(body):
    data = body.get("data") or {}
    user, room = data.get("user") or {}, data.get("liveRoom") or {}
    if not user.get("uniqueId"):
        raise LiveError("not_found")
    streams = _streams(room)
    state = STATES.get(room.get("status") or user.get("status"), "offline")
    if state == "live" and not streams:
        state = "restricted"  # on air, but TikTok gives visitors no video
    return {
        "user": user["uniqueId"],
        "room": str(user.get("roomId") or ""),
        "name": user.get("nickname") or user["uniqueId"],
        "avatar": user.get("avatarThumb") or "",
        "bio": user.get("signature") or "",
        "verified": bool(user.get("verified")),
        "followers": (data.get("stats") or {}).get("followerCount") or 0,
        "state": state,
        "title": room.get("title") or "",
        "started": room.get("startTime") or 0,
        "viewers": (room.get("liveRoomStats") or {}).get("userCount") or 0,
        "streams": streams if state == "live" else [],
    }


class TikTok:
    CACHE = 12  # seconds one answer is shared between everyone watching
    COOLDOWN = 600  # seconds of silence after TikTok refuses us

    def __init__(self, url=ROOM_URL):
        self.url, self.cache, self.locks = url, {}, {}
        self.blocked_until = 0
        self.http = None

    async def close(self):
        if self.http:
            await self.http.close()

    async def room(self, user):
        async with self.locks.setdefault(user, asyncio.Lock()):
            now = time.monotonic()
            self.cache = {k: v for k, v in self.cache.items() if now - v[0] < self.CACHE}
            if user in self.cache:
                return self.cache[user][1]
            if now < self.blocked_until:
                raise LiveError("blocked", int(self.blocked_until - now) + 1)
            room = parse_room(await self._fetch(user))
            self.cache[user] = (time.monotonic(), room)
            return room

    async def _fetch(self, user):
        if not self.http:
            self.http = aiohttp.ClientSession(
                headers=HEADERS, trust_env=True, timeout=aiohttp.ClientTimeout(total=15))
        params = {"aid": "1988", "sourceType": "54", "uniqueId": user}
        try:
            async with self.http.get(self.url, params=params) as res:
                status, text = res.status, await res.text()
        except (aiohttp.ClientError, asyncio.TimeoutError) as exc:
            raise LiveError("unreachable") from exc
        if status >= 500:
            raise LiveError("unreachable")
        try:
            body = json.loads(text)
        except ValueError:
            body = None
        # A refusal is either a 4xx or a verification page in place of JSON.
        if status >= 400 or not isinstance(body, dict):
            self.blocked_until = time.monotonic() + self.COOLDOWN
            raise LiveError("blocked", self.COOLDOWN)
        return body
