import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  optimizeDeps: {
    exclude: ['pdfjs-dist', '@wasm-zoo/qpdf'],
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-pdf-lib',
              test: /node_modules[\\/]pdf-lib/,
              priority: 30,
            },
            {
              name: 'vendor-pdfjs',
              test: /node_modules[\\/]pdfjs-dist/,
              priority: 30,
            },
            {
              name: 'vendor-jszip',
              test: /node_modules[\\/]jszip/,
              priority: 25,
            },
            {
              name: 'vendor-react',
              test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 20,
            },
            {
              name: 'vendor-icons',
              test: /node_modules[\\/]lucide-react/,
              priority: 15,
            },
          ],
        },
      },
    },
  },
});
