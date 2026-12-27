const enc = new TextEncoder();
const dec = new TextDecoder();

async function sha256(text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(text)));
}

/** Compares digests, so neither length nor content leaks through timing. */
export async function secureEqual(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([sha256(a), sha256(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i]! ^ y[i]!;
  return diff === 0;
}

function toB64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}
function fromB64(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
}

export function randomId(): string {
  return [...crypto.getRandomValues(new Uint8Array(5))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Keys are derived from the Worker's secrets and never stored. The database
 * therefore holds no Telegram ID and no readable text, including in D1's
 * automatic point-in-time backups.
 */
export class Vault {
  private constructor(private mac: CryptoKey, private aes: CryptoKey) {}

  static async create(botToken: string, webhookSecret: string): Promise<Vault> {
    const base = await crypto.subtle.importKey("raw", enc.encode(`${botToken}\n${webhookSecret}`), "HKDF", false, ["deriveBits"]);
    const derive = (info: string) =>
      crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: enc.encode("vito-shield/v1"), info: enc.encode(info) }, base, 256);
    const [m, a] = await Promise.all([derive("user-id"), derive("session")]);
    return new Vault(
      await crypto.subtle.importKey("raw", m, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]),
      await crypto.subtle.importKey("raw", a, "AES-GCM", false, ["encrypt", "decrypt"]),
    );
  }

  async tag(value: string): Promise<string> {
    const sig = new Uint8Array(await crypto.subtle.sign("HMAC", this.mac, enc.encode(value)));
    return toB64(sig.slice(0, 18)).replace(/\+/g, "-").replace(/\//g, "_");
  }

  /** The owner tag is authenticated, so a row cannot be swapped between users. */
  async seal(data: unknown, owner: string): Promise<string> {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(
      await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(owner) }, this.aes, enc.encode(JSON.stringify(data))),
    );
    const out = new Uint8Array(12 + ct.length);
    out.set(iv);
    out.set(ct, 12);
    return toB64(out);
  }

  async open<T>(sealed: string, owner: string): Promise<T | null> {
    try {
      const raw = fromB64(sealed);
      const pt = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: raw.slice(0, 12), additionalData: enc.encode(owner) }, this.aes, raw.slice(12),
      );
      return JSON.parse(dec.decode(pt)) as T;
    } catch {
      return null; // Rotated secret or damaged row: treat it as no session.
    }
  }
}
