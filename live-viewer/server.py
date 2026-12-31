"""JABAL LIVE: watch a public TikTok LIVE by username.

Mount it in an existing aiohttp app with setup(app, allow), or run this file.
"""
import asyncio
import hashlib
import hmac
import json
import logging
import os
import re
import secrets
import shutil
import tempfile
import time
from pathlib import Path
from urllib.parse import parse_qsl

from aiohttp import web

from live_feed import Feed
from tiktok_live import HEADERS, LiveError, TikTok, clean_username

STATIC = Path(__file__).with_name("static")
MAX_PLAYERS = 6
IDLE = 40  # stop a player nobody has read for this many seconds
LONGEST = 4 * 3600
log = logging.getLogger("jabal-live")


class Player:
    """One ffmpeg process that repackages a LIVE as HLS, which iPhones can play."""

    def __init__(self, owner, user, url):
        self.key, self.owner, self.user, self.url = secrets.token_urlsafe(24), owner, user, url
        self.dir = Path(tempfile.mkdtemp(prefix="jabal-live-"))
        self.proc = None
        self.born = self.seen = time.monotonic()
        self.ended = 0

    async def start(self, wait=25):
        self.proc = await asyncio.create_subprocess_exec(
            "ffmpeg", "-nostdin", "-loglevel", "error",
            "-protocol_whitelist", "http,https,tcp,tls,crypto,httpproxy",
            "-rw_timeout", "12000000", "-user_agent", HEADERS["User-Agent"],
            "-referer", HEADERS["Referer"], "-i", self.url,
            "-map", "0:v:0", "-map", "0:a:0?", "-c", "copy",
            "-f", "hls", "-hls_time", "2", "-hls_list_size", "6",
            "-hls_flags", "delete_segments+temp_file", "v.m3u8",
            cwd=self.dir, stderr=asyncio.subprocess.DEVNULL)
        end = time.monotonic() + wait
        while time.monotonic() < end:
            over = self.proc.returncode is not None  # read before looking for the file
            if (self.dir / "v.m3u8").exists():
                self.seen = time.monotonic()
                return
            if over:
                break
            await asyncio.sleep(0.2)
        raise LiveError("no_video")

    def expired(self):
        now = time.monotonic()
        if self.proc.returncode is not None:
            self.ended = self.ended or now
        # After the LIVE ends, the last segments stay up long enough to be watched.
        return (self.ended and now - self.ended > 15) or now - self.seen > IDLE or now - self.born > LONGEST

    async def stop(self):
        if self.proc and self.proc.returncode is None:
            try:
                self.proc.kill()
            except ProcessLookupError:
                pass
            await self.proc.wait()
        shutil.rmtree(self.dir, ignore_errors=True)


class Live:
    def __init__(self, allow, tiktok=None):
        self.allow, self.tiktok = allow, tiktok or TikTok()
        self.players, self.owners, self.feeds = {}, {}, {}

    async def viewer(self, request):
        """Who is asking. `allow` returns a stable id, or None to refuse."""
        who = self.allow(request)
        if asyncio.iscoroutine(who):
            who = await who
        if who is None:
            raise LiveError("not_allowed")
        return str(who)

    async def drop(self, key):
        player = self.players.pop(key, None)
        if player:
            await player.stop()

    async def info(self, request):
        await self.viewer(request)
        room = await self.tiktok.room(clean_username(request.query.get("user")))
        return web.json_response(public(room))

    async def start(self, request):
        owner = await self.viewer(request)
        body = await read_json(request)
        # One player each: starting another replaces it, e.g. for a new quality.
        async with self.owners.setdefault(owner, asyncio.Lock()):
            room = await self.tiktok.room(clean_username(body.get("user")))
            if room["state"] != "live":
                return web.json_response(public(room))
            for old in [k for k, p in self.players.items() if p.owner == owner]:
                await self.drop(old)
            if len(self.players) >= MAX_PLAYERS:
                raise LiveError("busy")
            stream = next((s for s in room["streams"] if s["id"] == body.get("quality")), room["streams"][0])
            player = Player(owner, room["user"], stream["url"])
            self.players[player.key] = player
            if room["user"] not in self.feeds and room["room"].isdigit():
                self.feeds[room["user"]] = Feed(room["user"], int(room["room"]))
            try:
                await player.start()
            except BaseException:
                await self.drop(player.key)
                raise
            return web.json_response({**public(room), "key": player.key, "quality": stream["id"]})

    async def stop(self, request):
        owner = await self.viewer(request)
        key = str((await read_json(request)).get("key"))
        if key in self.players and self.players[key].owner == owner:
            await self.drop(key)
        return web.json_response({})

    async def feed(self, request):
        """Comments and gifts newer than `after`, for a player this viewer opened."""
        owner = await self.viewer(request)
        player = self.players.get(request.query.get("key"))
        if not player or player.owner != owner:
            raise web.HTTPNotFound()
        after = request.query.get("after", "0")
        feed = self.feeds.get(player.user)
        if not feed:
            return web.json_response({"state": "unavailable", "last": 0, "diamonds": 0, "items": []})
        return web.json_response(feed.after(int(after) if after.isdecimal() else 0))

    async def media(self, request):
        # The unguessable key is the permission: a <video> cannot send headers.
        player, name = self.players.get(request.match_info["key"]), request.match_info["name"]
        if not player or not re.fullmatch(r"v(\.m3u8|\d+\.ts)", name) or not (player.dir / name).is_file():
            raise web.HTTPNotFound()
        player.seen = time.monotonic()
        kind = "application/vnd.apple.mpegurl" if name.endswith("m3u8") else "video/mp2t"
        return web.FileResponse(player.dir / name, headers={"Content-Type": kind, "Cache-Control": "private, no-store"})

    async def lifetime(self, app):
        async def sweep():
            while True:
                await asyncio.sleep(5)
                for key in [k for k, p in self.players.items() if p.proc and p.expired()]:
                    await self.drop(key)
                watched = {p.user for p in self.players.values()}
                for user in [u for u in self.feeds if u not in watched]:
                    await self.feeds.pop(user).stop()

        task = asyncio.create_task(sweep())
        yield
        task.cancel()
        for key in list(self.players):
            await self.drop(key)
        for feed in self.feeds.values():
            await feed.stop()
        await self.tiktok.close()


def public(room):
    """The room without its CDN addresses."""
    return {**room, "streams": [{k: s[k] for k in ("id", "label", "size")} for s in room["streams"]]}


async def read_json(request):
    try:
        body = await request.json()
    except ValueError:
        body = None
    return body if isinstance(body, dict) else {}


def answer(handler):
    async def run(request):
        try:
            return await handler(request)
        except LiveError as exc:
            log.warning("%s: %s", request.path, exc.code)
            status = {"not_allowed": 401, "bad_username": 400, "not_found": 404}.get(exc.code, 503)
            return web.json_response({"error": exc.code, "retry": exc.retry}, status=status)
    return run


def setup(app, allow, prefix="/live", tiktok=None):
    live = Live(allow, tiktok)

    async def page(_):
        return web.FileResponse(STATIC / "index.html", headers={
            "Cache-Control": "no-cache", "Referrer-Policy": "no-referrer",
            "Content-Security-Policy": "default-src 'self'; script-src 'self' https://telegram.org; "
            "style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; media-src 'self' blob:; "
            "worker-src 'self' blob:; base-uri 'none'; form-action 'none'"})

    async def to_page(_):
        raise web.HTTPFound(prefix + "/")

    app.router.add_get(prefix, to_page)
    app.router.add_get(prefix + "/", page)
    app.router.add_get(prefix + "/api/info", answer(live.info))
    app.router.add_post(prefix + "/api/start", answer(live.start))
    app.router.add_post(prefix + "/api/stop", answer(live.stop))
    app.router.add_get(prefix + "/api/feed", answer(live.feed))
    app.router.add_get(prefix + "/hls/{key}/{name}", live.media)
    app.router.add_static(prefix + "/static", STATIC)
    app.cleanup_ctx.append(live.lifetime)
    return live


def telegram_user(init_data, token, max_age=86400):
    """The Telegram user id in a signed initData string, or None."""
    fields = dict(parse_qsl(init_data, keep_blank_values=True))
    given = fields.pop("hash", "")
    text = "\n".join(f"{k}={fields[k]}" for k in sorted(fields))
    secret = hmac.new(b"WebAppData", token.encode(), hashlib.sha256).digest()
    real = hmac.new(secret, text.encode(), hashlib.sha256).hexdigest()
    try:
        if hmac.compare_digest(given.encode(), real.encode()) and time.time() - int(fields["auth_date"]) < max_age:
            return int(json.loads(fields["user"])["id"])
    except (KeyError, ValueError, TypeError):
        pass
    return None


def allow_from_env(env):
    token, key = env.get("BOT_TOKEN", ""), env.get("ACCESS_KEY", "")
    ids = {int(x) for x in re.findall(r"\d+", env.get("ALLOWED_IDS", ""))}
    if not (token and ids) and len(key) < 16:
        raise SystemExit("Set BOT_TOKEN and ALLOWED_IDS, or an ACCESS_KEY of 16 characters or more")

    def allow(request):
        if key and len(key) >= 16 and hmac.compare_digest(request.headers.get("X-Access-Key", "").encode(), key.encode()):
            return "key"
        user = telegram_user(request.headers.get("X-Telegram-Init-Data", ""), token) if token else None
        return user if user in ids else None

    return allow


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    logging.getLogger("httpx").setLevel(logging.WARNING)  # it logs every address
    application = web.Application()
    setup(application, allow_from_env(os.environ))
    web.run_app(application, host=os.environ.get("HOST", "127.0.0.1"),
                port=int(os.environ.get("PORT", "18770")), access_log=None)
