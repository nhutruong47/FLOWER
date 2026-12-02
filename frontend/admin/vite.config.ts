import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@flowerchain/shared": path.resolve(__dirname, "../packages/shared/src/index.ts"),
    },
  },
  server: {
    port: 5174,
    proxy: {
      // Backend address for the dev server. run-local.bat overrides it because port 8080 can be taken (TASK-023).
      "/api": process.env.FLOWERCHAIN_API_PROXY_TARGET ?? "http://localhost:8080",
    },
  },
});
