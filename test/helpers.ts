import { createExecutionContext, env as testEnv, waitOnExecutionContext } from "cloudflare:test";
import { vi } from "vitest";
import worker from "../src/index";
import type { Button, Env } from "../src/types";

export const env = testEnv as unknown as Env & { BOT_TOKEN: string; WEBHOOK_SECRET: string };
export const ORIGIN = "https://vito-shield.demo.workers.dev";
export const OWNER = 9000;

export interface Call { method: string; body: any }
export type Responder = (method: string, body: any, n: number) => Response | Error | undefined;

/** Stands in for api.telegram.org and fails on any other host. */
export class FakeTelegram {
  calls: Call[] = [];
  username = "VitoShieldSupportBot";
  webhook: any = { url: "", pending_update_count: 0 };
  responder: Responder = () => undefined;
  /** Requests to the TikTok data provider. */
  lookups: string[] = [];
  provider: (path: string, handle: string) => Response = () => Response.json({ success: false }, { status: 500 });

  /** TikTok's own account page. Refuses by default, so that the paid source is used. */
  page: (handle: string) => Response = () => new Response("", { status: 403 });
  pages: string[] = [];

  constructor() {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input: any, init: any) => {
      const url = new URL(String(input));
      if (url.host === "api.scrapecreators.com") {
        const handle = (url.searchParams.get("handle") ?? url.searchParams.get("url") ?? url.searchParams.get("query"))!;
        this.lookups.push(`${url.pathname.split("/tiktok/")[1]}:${handle}`);
        return this.provider(url.pathname.split("/tiktok/")[1]!, handle);
      }
      if (url.host === "www.tiktok.com") {
        const handle = url.pathname.slice(2);
        this.pages.push(handle);
        return this.page(handle);
      }
      if (url.host !== "api.telegram.org") throw new Error(`unexpected request to ${url.host}`);
      const method = url.pathname.split("/").pop()!;
      const body: any = init.body instanceof FormData ? { document: await init.body.get("document").text() } : JSON.parse(init.body);
      if (["sendPhoto", "sendVideo", "sendAudio"].includes(method)) body.text = body.caption;
      // Direction marks are checked separately; without them expectations stay readable.
      if (body.text) [body.raw, body.text] = [body.text, body.text.replace(/[\u2066\u2069\u200E]/g, "")];
      this.calls.push({ method, body });
      const custom = this.responder(method, body, this.calls.filter((c) => c.method === method).length);
      if (custom instanceof Error) throw custom;
      if (custom) return custom;
      if (method === "setWebhook") this.webhook = { ...this.webhook, url: body.url };
      const result = method === "getMe" ? { username: this.username } : method === "getWebhookInfo" ? this.webhook : method === "createInvoiceLink" ? "https://t.me/$demo" : true;
      return Response.json({ ok: true, result });
    });
  }
  get messages(): Call[] {
    return this.calls.filter((c) => ["sendPhoto", "sendVideo", "sendAudio"].includes(c.method) || c.method === "sendMessage" || c.method === "editMessageText");
  }
  get last(): any {
    return this.messages.at(-1)?.body;
  }
}

let updateId = 1000;
export const nextId = () => ++updateId;

export async function post(update: unknown, headers: Record<string, string> = { "x-telegram-bot-api-secret-token": env.WEBHOOK_SECRET }, e: Env = env) {
  const ctx = createExecutionContext();
  const res = await worker.fetch(
    new Request(`${ORIGIN}/webhook`, { method: "POST", headers, body: typeof update === "string" ? update : JSON.stringify(update) }) as any, e, ctx,
  );
  await waitOnExecutionContext(ctx);
  return res;
}
export async function get(path: string, headers: Record<string, string> = {}, e: Env = env) {
  const ctx = createExecutionContext();
  const res = await worker.fetch(new Request(ORIGIN + path, { headers }) as any, e, ctx);
  await waitOnExecutionContext(ctx);
  return res;
}
export const cron = (at: number, e: Env = env) => worker.scheduled({ scheduledTime: at, cron: "* * * * *", noRetry() {} } as any, e);

export const textUpdate = (user: number, text: string, id = nextId()) => ({
  update_id: id,
  message: { message_id: id, from: { id: user, is_bot: false, first_name: "سالم" }, chat: { id: user, type: "private" }, text },
});
export const tapUpdate = (user: number, data: string, id = nextId()) => ({
  update_id: id,
  callback_query: { id: String(id), from: { id: user, is_bot: false, first_name: "سالم" }, message: { message_id: 5, chat: { id: user, type: "private" } }, data },
});

/** Drives the bot the way a person does: by reading and pressing its buttons. */
export class Person {
  constructor(private tg: FakeTelegram, readonly id: number) {}
  say(text: string) { return post(textUpdate(this.id, text)); }
  tapData(data: string) { return post(tapUpdate(this.id, data)); }
  get screen(): any { return this.tg.messages.filter((c) => c.body.chat_id === this.id).at(-1)?.body; }
  get buttons(): Button[] { return (this.screen?.reply_markup?.inline_keyboard ?? []).flat(); }
  button(label: string): Button {
    const b = this.buttons.find((x) => x.text.includes(label));
    if (!b) throw new Error(`no button "${label}" in: ${this.buttons.map((x) => x.text).join(" | ")}`);
    return b;
  }
  tap(label: string) { return this.tapData(this.button(label).callback_data!); }
}

/** Changes the owner's settings the way /set does. */
export const configure = async (changes: Record<string, string>) => {
  for (const [k, v] of Object.entries(changes)) await post(textUpdate(OWNER, `/set ${k} ${v}`));
};

export async function wipeDb() {
  for (const t of ["users", "prefs", "config", "stats", "lookups", "profiles", "subs", "people", "payments", "watches", "snaps", "daily", "audit"]) await env.DB.prepare(`DROP TABLE IF EXISTS ${t}`).run();
}
