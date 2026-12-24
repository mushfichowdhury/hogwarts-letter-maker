import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative paths, so the site works from a subfolder such as GitHub Pages uses.
export default defineConfig({ base: './', plugins: [react()] });
