import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" works for GitHub Pages sub-paths and inside the iOS app bundle.
export default defineConfig({ plugins: [react()], base: "./" });
