/** Languages of the report helper and its drafts. */
export type Lang = "ar" | "en";
/** Languages of everything else. */
export type UiLang = Lang | "fr";

export interface Env {
  DB: D1Database;
  BOT_TOKEN?: string;
  WEBHOOK_SECRET?: string;
  OWNER_ID?: string;
  EXPECTED_BOT_USERNAME?: string;
  /** TikTok data provider. Without it lookups answer "not enabled". */
  SCRAPECREATORS_KEY?: string;
  /** "1" talks to Telegram's separate test servers, for payment testing with a test bot. */
  TELEGRAM_TEST?: string;
  /** Public Telegram username for payment problems. Sales stay off without it. */
  SUPPORT_USERNAME?: string;
  /** Optional override, e.g. https://vito-shield.example.workers.dev */
  PUBLIC_ORIGIN?: string;
}

export type ContentType = "live" | "video" | "account" | "comment" | "dm" | "livecomment";
export type Category =
  | "harass" | "threat" | "imperson" | "scam" | "hate" | "privacy"
  | "child" | "violence" | "spam" | "ip" | "other";
export type Role = "affected" | "witness" | "rep";
export type Step =
  | "type" | "sub" | "cat" | "urgent" | "role"
  | "target" | "desc" | "when" | "review" | "edit" | "done";

export type Service = "scan" | "region" | "advanced" | "engagement" | "score" | "compare" | "value" | "bundle" | "growth" | "watch"
  | "download" | "music" | "search" | "followers" | "following";

/** Lives encrypted in D1 for at most 15 minutes after the last interaction. */
export interface Session {
  sid: string;
  /** Service waiting for a username, with the first one of a comparison. */
  ask?: { svc: Service; first?: string };
  step: Step;
  type?: ContentType;
  /** True when the user came through the combined "comment or message" entry. */
  sub?: boolean;
  cat?: Category;
  /** Category whose safety screen was acknowledged. */
  ack?: Category;
  role?: Role;
  target?: string;
  /** Short links hide what they point to, so the type could not be checked. */
  shortLink?: boolean;
  desc?: string;
  when?: string;
  /** Set while one field is being changed from the review screen. */
  editing?: boolean;
}

export interface Button {
  text: string;
  callback_data?: string;
  url?: string;
  copy_text?: { text: string };
  style?: "primary" | "success" | "danger";
}
export type Keyboard = Button[][];

/** Files Telegram loads by address. When it cannot, the fallback is sent instead. */
export interface Media { kind: "video" | "audio" | "photos"; urls: string[]; fallback: { text: string; keyboard: Keyboard } }

export interface OutMessage {
  media?: Media;
  /** Sent as a photo with the text below it. */
  photo?: string;
  text: string;
  keyboard?: Keyboard;
  /** Replace the message whose button was pressed instead of sending a new one. */
  edit?: boolean;
}
