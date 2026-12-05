
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  integrations: [react()],
  vite: {
    resolve: {
      dedupe: ["firebase", "@firebase/app", "@firebase/auth"],
    },
    plugins: [tailwindcss()],
  },
});
