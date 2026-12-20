import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';

// Compilación de la versión PC (Electron): misma app, otra entrada (desktop.html) y paleta naranja.
export default defineConfig({
  plugins: [react()],
  base: './',
  css: {
    postcss: { plugins: [tailwindcss('./tailwind.desktop.config.cjs'), autoprefixer()] },
  },
  build: {
    outDir: 'dist-desktop',
    emptyOutDir: true,
    rollupOptions: { input: 'desktop.html' },
  },
});
