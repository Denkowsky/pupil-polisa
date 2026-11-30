/// <reference types="astro/client" />

interface ImportMetaEnv {
  /** Token Cloudflare Web Analytics (Analytics & Logs → Web Analytics). Pusty = skrypt nie jest ładowany. */
  readonly PUBLIC_CF_ANALYTICS_TOKEN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
