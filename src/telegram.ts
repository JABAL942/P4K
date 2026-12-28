import type { Keyboard, Media } from "./types";

/**
 * retry:   Telegram definitely did not process the call (429, 5xx, no connection).
 * unknown: timed out, it may have been processed, so it must not be repeated.
 * fatal:   rejected (bad request, blocked by the user, wrong token).
 */
export type ApiResult<T = unknown> =
  | { ok: true; result: T }
  | { ok: false; kind: "retry" | "unknown" | "fatal"; code: number; notModified?: boolean };

export type Sleep = (ms: number) => Promise<void>;

export class Telegram {
  constructor(
    private token: string,
    /** Telegram's separate test servers, where Stars are free. */
    private test = false,
    private sleep: Sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  ) {}

  async call<T = unknown>(method: string, body: object | FormData = {}, timeout = 8000): Promise<ApiResult<T>> {
    let last: ApiResult<T> = { ok: false, kind: "retry", code: 0 };
    for (let attempt = 0; attempt < 3; attempt++) {
      const { res, wait } = await this.once<T>(method, body, timeout);
      last = res;
      if (res.ok || res.kind !== "retry" || wait > 3000) return res;
      if (attempt < 2) await this.sleep(wait || 300 * 3 ** attempt);
    }
    return last;
  }

  // Exceptions are reduced to a code: their messages can contain the request
  // URL, and the URL contains the bot token.
  private async once<T>(method: string, body: object | FormData, timeout: number): Promise<{ res: ApiResult<T>; wait: number }> {
    try {
      const r = await fetch(`https://api.telegram.org/bot${this.token}/${this.test ? "test/" : ""}${method}`, {
        method: "POST",
        ...(body instanceof FormData ? { body } : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(timeout),
      });
      const data = (await r.json().catch(() => null)) as
        | { ok: boolean; result: T; description?: string; parameters?: { retry_after?: number } }
        | null;
      if (r.ok && data?.ok) return { res: { ok: true, result: data.result }, wait: 0 };
      if (r.status === 429 || r.status >= 500) {
        return { res: { ok: false, kind: "retry", code: r.status }, wait: (data?.parameters?.retry_after ?? 0) * 1000 };
      }
      return {
        res: { ok: false, kind: "fatal", code: r.status, notModified: /not modified/i.test(data?.description ?? "") },
        wait: 0,
      };
    } catch (e) {
      const name = (e as { name?: string } | null)?.name;
      const timedOut = name === "TimeoutError" || name === "AbortError";
      return { res: { ok: false, kind: timedOut ? "unknown" : "retry", code: 0 }, wait: 0 };
    }
  }

  send(chatId: number, text: string, keyboard?: Keyboard) {
    return this.call("sendMessage", this.payload(chatId, text, keyboard));
  }

  photo(chatId: number, photo: string, caption: string, keyboard?: Keyboard) {
    return this.call("sendPhoto", { chat_id: chatId, photo, caption, parse_mode: "HTML", ...(keyboard ? { reply_markup: { inline_keyboard: keyboard } } : {}) });
  }

  /** Telegram downloads the files itself, which takes longer than a text. */
  async media(chatId: number, m: Media, caption: string, keyboard: Keyboard = []): Promise<ApiResult> {
    const slow = 30_000;
    const rest = { caption, parse_mode: "HTML", reply_markup: { inline_keyboard: keyboard } };
    if (m.kind === "video") return this.call("sendVideo", { chat_id: chatId, video: m.urls[0], supports_streaming: true, ...rest }, slow);
    if (m.kind === "audio") return this.call("sendAudio", { chat_id: chatId, audio: m.urls[0], ...rest }, slow);
    // Albums hold 2 to 10 pictures and no buttons, so the last picture is sent alone with the text.
    for (let i = 0; i < m.urls.length - 1; i += 10) {
      const part = m.urls.slice(i, Math.min(i + 10, m.urls.length - 1));
      const r = part.length === 1
        ? await this.call("sendPhoto", { chat_id: chatId, photo: part[0] }, slow)
        : await this.call("sendMediaGroup", { chat_id: chatId, media: part.map((media) => ({ type: "photo", media })) }, slow);
      if (!r.ok) return r;
    }
    return this.call("sendPhoto", { chat_id: chatId, photo: m.urls.at(-1), ...rest }, slow);
  }

  document(chatId: number, name: string, content: string, type: string) {
    const form = new FormData();
    form.set("chat_id", String(chatId));
    form.set("document", new File([content], name, { type }));
    return this.call("sendDocument", form);
  }

  async edit(chatId: number, messageId: number, text: string, keyboard?: Keyboard): Promise<ApiResult> {
    const r = await this.call("editMessageText", { ...this.payload(chatId, text, keyboard), message_id: messageId });
    if (r.ok || r.kind !== "fatal") return r;
    if (r.notModified) return { ok: true, result: true };
    return r.code === 400 ? this.send(chatId, text, keyboard) : r; // Too old to edit.
  }

  private payload(chat_id: number, text: string, keyboard?: Keyboard) {
    return {
      chat_id,
      text,
      parse_mode: "HTML",
      // Previews would make Telegram load the reported content.
      link_preview_options: { is_disabled: true },
      ...(keyboard ? { reply_markup: { inline_keyboard: keyboard } } : {}),
    };
  }
}
