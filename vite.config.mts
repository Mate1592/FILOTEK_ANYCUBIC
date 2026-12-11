import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
const appVersion = process.env.FILOTECA_VERSION?.trim() || pkg.version;
const isExperimentalChannel =
  appVersion.toLowerCase().includes('experimental') &&
  process.env.FILOTECA_CHANNEL?.toLowerCase() !== 'preview';

/** En desarrollo, el preámbulo de HMR usa scripts inline: quitamos la CSP solo en `serve`. */
const devCsp = (): Plugin => ({
  name: 'filoteca-dev-csp',
  apply: 'serve',
  transformIndexHtml: (html) => html.replace(/<meta\s+http-equiv="Content-Security-Policy"[\s\S]*?\/>/, ''),
});

/** Solo el canal experimental agrega hosts externos para Oportunidades y el título Experimental. */
const experimentalHtml = (): Plugin => ({
  name: 'filoteca-experimental-html',
  transformIndexHtml: (html) => {
    if (!isExperimentalChannel) return html;
    return html
      .replace(
        "img-src 'self' data: blob: filoteca-media:;",
        "img-src 'self' data: blob: filoteca-media: https://http2.mlstatic.com https://makerworld.bblmw.com https://cdn.thingiverse.com https://thingiverse-production-new.s3.amazonaws.com;",
      )
      .replace('<title>Filoteca</title>', '<title>Filoteca Experimental</title>');
  },
});

export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  plugins: [react(), tailwindcss(), devCsp(), experimentalHtml()],
  server: { port: 5199, strictPort: true },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'chrome120',
    chunkSizeWarningLimit: 1500,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three', test: /[\\/]node_modules[\\/]three[\\/]/ },
            { name: 'motion', test: /[\\/]node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/ },
            { name: 'd3', test: /[\\/]node_modules[\\/]d3-/ },
            { name: 'react-vendor', test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
          ],
        },
      },
    },
  },
});
