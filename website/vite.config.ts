import { defineConfig } from "vite";

export default defineConfig({
  root: "website",
  base: "/",
  build: {
    outDir: "../dist-website",
    emptyOutDir: true,
  },
  server: {
    port: 5174,
    proxy: {
      "/playground": {
        target: "http://127.0.0.1:5173",
        changeOrigin: true,
        rewrite: (value) => value.replace(/^\/playground/, ""),
      },
    },
  },
});
