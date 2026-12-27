export type Lang = "ar" | "en";

export interface Env {
  DB: D1Database;
  BOT_TOKEN?: string;
  WEBHOOK_SECRET?: string;
  OWNER_ID?: string;
  EXPECTED_BOT_USERNAME?: string;
  /** TikTok data provider. Without it lookups answer "not enabled". */
  SCRAPECREATORS_KEY?: string;
  /** Free lookups per person, in total. */
  FREE_LOOKUPS?: string;
  /** Free video analyses per person, in total. */
  FREE_ANALYSES?: string;
  /** Lookups per paid 30 days, price in Stars, and the approximate dollar price shown. */
  SUB_LOOKUPS?: string;
  SUB_STARS?: string;
  SUB_USD?: string;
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

/** Lives encrypted in D1 for at most 15 minutes after the last interaction. */
export interface Session {
  sid: string;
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

export interface OutMessage {
  /** Sent as a photo with the text below it. */
  photo?: string;
  text: string;
  keyboard?: Keyboard;
  /** Replace the message whose button was pressed instead of sending a new one. */
  edit?: boolean;
}
