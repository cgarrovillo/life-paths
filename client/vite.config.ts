import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:3001",
        changeOrigin: true,
        configure: (proxy) => {
          proxy.on("proxyReq", (_proxyReq, req) => {
            console.log(`[proxy] ${req.method} ${req.url} → http://localhost:3001${req.url}`);
          });
          proxy.on("error", (err, _req, _res) => {
            console.error("[proxy] error:", err.message);
          });
        },
      },
    },
  },
});
