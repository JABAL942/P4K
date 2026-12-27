import type { ContentType } from "./types";

export const LIMITS = { descMin: 15, descMax: 1000, whenMax: 80, inputMax: 4096, target: 300 } as const;

/** Removes control characters and bidi overrides that could disguise text. */
export function cleanText(input: string): string {
  return input
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, (c) => (c === "\t" ? " " : ""))
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Counts user-visible code points, not UTF-16 units. */
export const len = (s: string): number => [...s].length;

export type TargetError = "invalid" | "notTiktok" | "multiple" | "needVideo" | "needAccount" | "needLive" | "badUsername";
export type TargetResult = { ok: true; value: string; shortLink: boolean } | { ok: false; error: TargetError };
const fail = (error: TargetError): TargetResult => ({ ok: false, error });

const USERNAME = /^(?!.*\.$)[A-Za-z0-9_.]{2,24}$/;
const HOSTS = new Set(["tiktok.com", "www.tiktok.com", "m.tiktok.com"]);
const SHORT_HOSTS = new Set(["vm.tiktok.com", "vt.tiktok.com"]);

type Parsed =
  | { kind: "video" | "account" | "live" | "short"; value: string }
  | { kind: "error"; error: TargetError };

/** Checks only the text of the link. Nothing is ever fetched. */
function parseUrl(raw: string): Parsed {
  let u: URL;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return { kind: "error", error: "invalid" };
  }
  if ((u.protocol !== "https:" && u.protocol !== "http:") || u.username || u.password || u.port) {
    return { kind: "error", error: "invalid" };
  }
  const host = u.hostname.toLowerCase();
  const path = u.pathname.replace(/\/+$/, "");
  if (SHORT_HOSTS.has(host)) {
    return /^\/[A-Za-z0-9]{5,20}$/.test(path)
      ? { kind: "short", value: `https://${host}${path}/` }
      : { kind: "error", error: "invalid" };
  }
  if (!HOSTS.has(host)) return { kind: "error", error: "notTiktok" };
  // Query strings carry sharing and tracking identifiers, so they are dropped.
  let m: RegExpMatchArray | null;
  if ((m = path.match(/^\/t\/([A-Za-z0-9]{5,20})$/))) return { kind: "short", value: `https://www.tiktok.com/t/${m[1]}/` };
  if ((m = path.match(/^\/@([^/]+)(?:\/(video|photo|live)(?:\/(\d{8,25}))?)?$/))) {
    const [, name, section, id] = m;
    if (!USERNAME.test(name!)) return { kind: "error", error: "badUsername" };
    const base = `https://www.tiktok.com/@${name}`;
    if (!section) return { kind: "account", value: base };
    if (section === "live") return { kind: "live", value: `${base}/live` };
    return id ? { kind: "video", value: `${base}/${section}/${id}` } : { kind: "error", error: "invalid" };
  }
  if ((m = path.match(/^\/v\/(\d{8,25})\.html$/))) return { kind: "video", value: `https://m.tiktok.com/v/${m[1]}.html` };
  if ((m = path.match(/^\/share\/(video|live)\/(\d{8,25})$/))) {
    return { kind: m[1] as "video" | "live", value: `https://m.tiktok.com/share/${m[1]}/${m[2]}` };
  }
  return { kind: "error", error: "invalid" };
}

export function parseTarget(input: string, type: ContentType): TargetResult {
  const text = cleanText(input);
  // TikTok's share sheet can add words around the link.
  const tokens = text.split(/\s+/).map((t) => t.replace(/^[("'«<]+|[)"'»>,،؛;!؟]+$/g, ""));
  // "ahmad.ali" is a username, while "example.com" is a website.
  const dotted = tokens.length === 1 && USERNAME.test(text) && !/\.(com|net|org|info|link|site|app|io|me|co|ru|xyz)$/i.test(text);
  const links = dotted ? [] : [...new Set(tokens.filter((t) => /^[a-z][a-z0-9+.-]*:\/\//i.test(t) || /^[^\s/@]+\.[a-z]{2,}(\/|$)/i.test(t)))];
  if (links.length > 1) return fail("multiple");

  let p: Parsed;
  if (links.length === 1) {
    if (links[0]!.length > 2000) return fail("invalid");
    p = parseUrl(links[0]!);
  } else {
    if (tokens.length !== 1) return fail("invalid");
    const name = text.replace(/^@/, "");
    if (!USERNAME.test(name)) return fail(text.startsWith("@") ? "badUsername" : "invalid");
    p = { kind: "account", value: `@${name}` };
  }
  if (p.kind === "error") return fail(p.error);
  if (p.value.length > LIMITS.target) return fail("invalid");
  if (p.kind === "short") return { ok: true, value: p.value, shortLink: true };

  const ok = { ok: true, value: p.value, shortLink: false } as const;
  switch (type) {
    case "video":
    case "comment":
      return p.kind === "video" ? ok : fail("needVideo");
    case "live":
    case "livecomment":
      return p.kind === "live" || p.kind === "account" ? ok : fail("needLive");
    case "account":
    case "dm":
      return p.kind === "account" ? ok : fail("needAccount");
  }
}

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
// International or 0-prefixed numbers, or any bare run of 9+ digits. Dates do not match.
const PHONE = /(?<![\w/.])(?:(?:\+|00)[\d٠-٩](?:[\s().-]?[\d٠-٩]){7,14}|0[\d٠-٩](?:[\s().-]?[\d٠-٩]){7,11}|[\d٠-٩]{9,19})[\d٠-٩]*(?![\w/])/g;

export function redactPersonal(text: string, mark: string): string {
  return text.replace(EMAIL, mark).replace(PHONE, mark);
}
export const hasPersonal = (text: string): boolean => redactPersonal(text, "\u0000") !== text;
