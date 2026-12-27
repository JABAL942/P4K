import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      // Fictional values. No test reaches the real Telegram or TikTok.
      miniflare: { bindings: { BOT_TOKEN: "1112223334:TEST-TOKEN_aaaaaaaaaaaaaaaaaaaaaaaa", WEBHOOK_SECRET: "test-secret-0123456789", OWNER_ID: "9000", SCRAPECREATORS_KEY: "test-key" } },
    }),
  ],
  test: { include: ["test/**/*.test.ts"] },
});
