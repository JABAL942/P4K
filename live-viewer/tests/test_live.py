"""Runs the real server and ffmpeg against a fake TikTok. No network needed."""
import asyncio
import hashlib
import hmac
import json
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock
from urllib.parse import urlencode

from aiohttp import web
from aiohttp.test_utils import TestClient, TestServer

sys.path.insert(0, str(Path(__file__).parents[1]))
import live_feed
import server
import tiktok_live
from tiktok_live import LiveError, TikTok, clean_username, parse_room


def room(status=2, url="https://pull-flv-x.tiktokcdn-us.com/a.flv", stream=True):
    data = {k: {"main": {"flv": url, "sdk_params": '{"resolution":"720x1280"}'}} for k in ("hd", "ao")}
    live = {"status": status, "liveRoomStats": {"userCount": 7}}
    if stream:
        live["streamData"] = {"pull_data": {"stream_data": json.dumps({"data": data}),
                                            "options": {"qualities": [{"name": "720p", "sdk_key": "hd", "level": 3}]}}}
    return {"data": {"user": {"uniqueId": "me", "status": status}, "liveRoom": live}}


class Parsing(unittest.TestCase):
    def test_usernames(self):
        for text in ("@JJaball", "jjaball", "https://www.tiktok.com/@jjaball/live?x=1"):
            self.assertEqual(clean_username(text), "jjaball")
        for text in ("", None, "a b", "../etc", "x..y", "https://evil.com/@a"):
            with self.assertRaises(LiveError):
                clean_username(text)

    def test_states(self):
        self.assertEqual([s["id"] for s in parse_room(room())["streams"]], ["hd"])
        self.assertEqual(parse_room(room(stream=False))["state"], "restricted")
        self.assertEqual(parse_room(room(3))["state"], "paused")
        self.assertEqual(parse_room(room(4)), {**parse_room(room(4)), "state": "offline", "streams": []})
        with self.assertRaises(LiveError):
            parse_room({"data": {}})

    def test_only_tiktok_addresses(self):
        for url in ("http://127.0.0.1/a.flv", "file:///etc/passwd", "https://tiktokcdn.com.evil.com/a"):
            self.assertEqual(parse_room(room(url=url))["state"], "restricted")

    def test_telegram_signature(self):
        def sign(age=0):
            f = {"auth_date": str(int(time.time()) - age), "user": '{"id":5}'}
            secret = hmac.new(b"WebAppData", b"T", hashlib.sha256).digest()
            text = "\n".join(f"{k}={f[k]}" for k in sorted(f))
            return urlencode({**f, "hash": hmac.new(secret, text.encode(), hashlib.sha256).hexdigest()})
        self.assertEqual(server.telegram_user(sign(), "T"), 5)
        self.assertIsNone(server.telegram_user(sign(), "other"))
        self.assertIsNone(server.telegram_user(sign(90000), "T"))
        self.assertIsNone(server.telegram_user("", "T"))

    def test_refuses_to_run_open(self):
        with self.assertRaises(SystemExit):
            server.allow_from_env({"BOT_TOKEN": "T"})


class Messages(unittest.IsolatedAsyncioTestCase):
    async def test_comments_and_gift_streaks(self):
        from types import SimpleNamespace as N
        with mock.patch.object(live_feed, "AVAILABLE", False):
            feed = live_feed.Feed("me", 1)
        who = N(nickname="سارة", display_id="sara")
        feed.on_comment(N(user=who, content="مرحبا", common=N(msg_id=1)))
        feed.on_comment(N(user=who, content="مرحبا", common=N(msg_id=1)))  # replayed
        rose = N(name="Rose", diamond_count=1)
        feed.on_gift(N(user=who, gift=rose, streaking=True, repeat_count=3, common=N(msg_id=2)))
        for _ in range(2):
            feed.on_gift(N(user=who, gift=rose, streaking=False, repeat_count=5, common=N(msg_id=3)))
        got = feed.after(0)
        self.assertEqual([(i["kind"], i["text"]) for i in got["items"]], [("comment", "مرحبا"), ("gift", "Rose")])
        self.assertEqual((got["items"][1]["count"], got["diamonds"]), (5, 5))
        self.assertEqual(len(feed.after(1)["items"]), 1)


class Serving(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.reply, self.calls = (200, room()), 0
        fake = web.Application()

        async def api(_):
            self.calls += 1
            status, body = self.reply
            return web.Response(status=status, text=body if isinstance(body, str) else json.dumps(body))

        fake.router.add_get("/room", api)
        fake.router.add_static("/", self.tmp.name)
        self.fake = TestServer(fake)
        await self.fake.start_server()
        self.addAsyncCleanup(self.fake.close)
        app = web.Application()
        self.live = server.setup(app, lambda r: r.headers.get("X-Who"), tiktok=TikTok(str(self.fake.make_url("/room"))))
        self.client = TestClient(TestServer(app), headers={"X-Who": "a"})
        await self.client.start_server()
        self.addAsyncCleanup(self.client.close)

    async def test_plays_switches_and_stops(self):
        subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=s=160x284:r=10:d=30", "-f", "lavfi",
                        "-i", "sine=d=30", "-c:v", "libx264", "-g", "10", "-c:a", "aac", "-pix_fmt", "yuv420p",
                        self.tmp.name + "/a.flv"], check=True)
        url = str(self.fake.make_url("/a.flv"))
        with mock.patch.object(tiktok_live, "_cdn_url", lambda v: url if v else ""):
            first = await (await self.client.post("/live/api/start", json={"user": "me"})).json()
            self.assertNotIn("url", first["streams"][0])
            path = f"/live/hls/{first['key']}/"
            text = await (await self.client.get(path + "v.m3u8")).text()
            segment = await self.client.get(path + [x for x in text.splitlines() if x.endswith(".ts")][0])
            self.assertEqual((await segment.read())[0], 0x47)
            self.assertEqual((await self.client.get(path + "..%2Fx")).status, 404)
            feed = await self.client.get("/live/api/feed?key=" + first["key"])
            self.assertEqual((await feed.json())["items"], [])
            other = await self.client.get("/live/api/feed?key=" + first["key"], headers={"X-Who": "b"})
            self.assertEqual(other.status, 404)
            second = await (await self.client.post("/live/api/start", json={"user": "me", "quality": "hd"})).json()
        self.assertEqual(list(self.live.players), [second["key"]])
        self.assertEqual((await self.client.get(path + "v.m3u8")).status, 404)
        folder = self.live.players[second["key"]].dir
        await self.client.post("/live/api/stop", json={"key": second["key"]}, headers={"X-Who": "b"})
        self.assertTrue(self.live.players)
        await self.client.post("/live/api/stop", json={"key": second["key"]})
        self.assertFalse(self.live.players or folder.exists())

    async def test_refusal_starts_a_cooldown(self):
        for reply in ((403, "no"), (200, "<html>verify</html>")):
            self.calls, self.reply, self.live.tiktok.blocked_until = 0, reply, 0
            for _ in range(3):
                res = await self.client.get("/live/api/info?user=me")
                self.assertEqual((await res.json())["error"], "blocked")
            self.assertEqual(self.calls, 1)

    async def test_strangers_and_shared_answers(self):
        res = await self.client.get("/live/api/info?user=me", headers={"X-Who": "b"})
        self.assertEqual(res.status, 200)
        await asyncio.gather(*(self.client.get("/live/api/info?user=me") for _ in range(5)))
        self.assertEqual(self.calls, 1)
        self.live.allow = lambda r: None
        self.assertEqual((await self.client.get("/live/api/info?user=me")).status, 401)

    async def test_dead_stream_is_cleaned_up(self):
        with mock.patch.object(tiktok_live, "_cdn_url", lambda v: str(self.fake.make_url("/none.flv")) if v else ""):
            res = await self.client.post("/live/api/start", json={"user": "me"})
        self.assertEqual((await res.json())["error"], "no_video")
        self.assertFalse(self.live.players)


if __name__ == "__main__":
    unittest.main()
