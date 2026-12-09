/// <reference types="vite/client" />

interface ImportMetaEnv {
  // Public repository linked from the landing page; links are hidden when empty (TASK-751).
  readonly VITE_REPOSITORY_URL?: string;
  // Source code corresponding to the deployed version (TASK-777).
  readonly VITE_SOURCE_CODE_URL?: string;
  // Public site address; vite.config.ts builds the absolute og:url/og:image from it (TASK-752).
  readonly VITE_PUBLIC_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
