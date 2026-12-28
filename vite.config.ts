import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
    tailwindcss(),
    // src/server.ts wraps the default server entry so a crash still shows an error page.
    tanstackStart({ server: { entry: "server" } }),
    // Nitro picks the Vercel output by itself when it builds on Vercel.
    nitro(),
    viteReact(),
  ],
});
