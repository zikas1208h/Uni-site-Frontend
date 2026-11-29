import { defineConfig, transformWithOxc } from 'vite';
import react from '@vitejs/plugin-react';

// Enable JSX inside existing CRA-style `.js` files cleanly under Vite 8 + Oxc
const jsxInJsPlugin = () => ({
  name: 'treat-js-files-as-jsx',
  enforce: 'pre',
  async transform(code, id) {
    if (!/\/src\/.*\.js$/.test(id.replace(/\\/g, '/'))) return null;
    return transformWithOxc(code, id, {
      lang: 'jsx',
      jsx: { runtime: 'automatic' },
    });
  },
});

export default defineConfig({
  plugins: [jsxInJsPlugin(), react()],
  envPrefix: ['VITE_', 'REACT_APP_'],
  define: {
    'process.env.REACT_APP_API_URL': JSON.stringify(
      process.env.VITE_API_URL || process.env.REACT_APP_API_URL || 'http://localhost:5000'
    ),
  },
  optimizeDeps: {
    rolldownOptions: {
      moduleTypes: {
        '.js': 'jsx',
      },
    },
  },
  server: {
    port: 3000,
    host: true,
    strictPort: false,
  },
  build: {
    outDir: 'build',
    sourcemap: false,
    chunkSizeWarningLimit: 1050,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/setupTests.js',
    css: true,
    exclude: ['**/node_modules/**', '**/build/**', '**/dist/**', '**/e2e/**'],
  },
});
