import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ""),
    target = "http://127.0.0.1:" + (process.env.PORT || env.PORT || 4311);
  return {
    root: "frontend",
    envDir: process.cwd(),
    build: {
      outDir: "../dist",
      emptyOutDir: true,
      rollupOptions: {
        output: {
          manualChunks: {
            calendar: [
              "@fullcalendar/core",
              "@fullcalendar/daygrid",
              "@fullcalendar/timegrid",
              "@fullcalendar/multimonth",
              "@fullcalendar/interaction",
              "@fullcalendar/react",
            ],
            motion: ["motion/react"],
            dates: ["date-fns-tz", "vietnamese-lunar"],
            forms: ["zod", "react-hook-form"],
          },
        },
      },
    },
    plugins: [react(), tailwind()],
    server: {
      watch: {
        ignored: [
          "**/.data/**",
          "**/build/**",
          "**/test-results/**",
          "**/dist/**",
        ],
      },
      strictPort: true,
      proxy: { "/api": target, "/socket.io": { target, ws: true } },
    },
  };
});
