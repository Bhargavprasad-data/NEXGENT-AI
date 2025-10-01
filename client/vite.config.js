import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:5000",
        changeOrigin: true,
        secure: false,
      },
      "/dev": {
        target: "http://localhost:9000",
        changeOrigin: true,
        secure: false,
      },
      "/validate": {
        target: "http://localhost:7000",
        changeOrigin: true,
        secure: false,
      },
      "/nfr": {
        target: "http://localhost:6888",
        changeOrigin: true,
        secure: false,
      },
      "/home": {
        target: "http://localhost:8000",
        changeOrigin: true,
        secure: false,
      },
    },
  },
})