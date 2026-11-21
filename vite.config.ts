import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

// Strict CSP, injected into the built index.html only (Vite dev needs inline styles and HMR sockets).
// The build also writes it to dist/_headers as a real header, with frame-ancestors 'none' (not allowed in <meta>).
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self' https://chidigitalexperience.org",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

const csp = (): Plugin => ({
  name: 'csp-meta',
  apply: 'build',
  transformIndexHtml: (html) => html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
  // The same policy as a real header for static hosts that read _headers (Cloudflare Pages, Netlify), plus what <meta> cannot do.
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: '_headers', source: [
      '/*',
      `  Content-Security-Policy: ${CSP}; frame-ancestors 'none'`,
      '  X-Content-Type-Options: nosniff',
      '  Referrer-Policy: no-referrer',
      '  Permissions-Policy: camera=(self), microphone=(), geolocation=(), interest-cohort=()',
      '',
      '/sw.js',
      '  Cache-Control: no-cache',
      '',
    ].join('\n') });
  },
});

export default defineConfig({
  plugins: [tailwindcss(), svelte(), csp()],
  resolve: { alias: { $lib: fileURLToPath(new URL('./src/lib', import.meta.url)) } },
  build: { target: 'es2022', cssCodeSplit: false },
  server: { port: 5173 },
});
