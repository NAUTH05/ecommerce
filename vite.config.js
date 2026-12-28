import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  server: {
    fs: {
      deny: [
        ".env",
        ".env.*",
        "**/*.json",
        "**/*.{key,pem}",
        "**/.git/**",
        "**/server/**",
        "**/scripts/**",
        "**/tests/**",
      ],
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/node_modules/@firebase/")) return "auth";
        },
      },
    },
  },
});
