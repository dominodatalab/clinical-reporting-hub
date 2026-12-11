/// <reference types="vite/client" />

// Runtime globals attached by third-party CDN-style libraries / app code.
declare global {
  interface Window {
    /** Set of assignee ids we've already warned about (dedupes console noise). */
    _assigneeWarnedIds?: Record<string, boolean>;
    /** Set by src/index.tsx once React mounts; read by the index.html loading harness. */
    __APP_LOADED__?: boolean;
    /** Handle for the index.html load-timeout fallback; cleared on successful boot. */
    __APP_LOAD_TIMEOUT__?: ReturnType<typeof setTimeout>;
  }
}

export {};
