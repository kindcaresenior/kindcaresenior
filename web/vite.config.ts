import { defineConfig } from "vitest/config";
import { loadEnv, type Plugin } from "vite";
import vue from "@vitejs/plugin-vue";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";

// Open Graph needs absolute URLs for og:url and og:image, and the domain changes
// per environment (TASK-752). Without VITE_PUBLIC_URL the two tags are left out
// instead of shipping a relative or placeholder value.
function socialMetaTags(publicUrl: string | undefined): Plugin {
  const base = publicUrl?.trim().replace(/\/+$/, "") ?? "";
  return {
    name: "kindcaresenior-social-meta",
    transformIndexHtml() {
      if (!base) return [];
      return [
        { tag: "meta", attrs: { property: "og:url", content: `${base}/` }, injectTo: "head" },
        {
          tag: "meta",
          attrs: { property: "og:image", content: `${base}/android-chrome-512x512.png` },
          injectTo: "head",
        },
      ];
    },
  };
}

export default defineConfig(({ mode }) => {
  // loadEnv also reads VITE_* already in process.env (set by deploy/web/deploy.sh).
  const env = loadEnv(mode, fileURLToPath(new URL(".", import.meta.url)), "VITE_");

  return {
    plugins: [vue(), tailwindcss(), socialMetaTags(env.VITE_PUBLIC_URL)],

    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },

    test: {
      environment: "jsdom",
      include: ["src/**/*.{test,spec}.{ts,tsx}"],
      setupFiles: ["./src/test/setup.ts"],
      // Unmocked calls must never reach a real API running on this machine: its
      // 401 would sign out the test user.
      env: { VITE_API_URL: "http://localhost:1/api" },
    },
  };
});
