import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import * as esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        async closeBundle(error?: Error): Promise<void> {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }

          // Also generate classic IIFE bundle + CSS for raw GitHub Pages root & file:// opening
          const distAssetsDir = path.resolve(distDir, 'assets');
          const publicStandalone = path.resolve(__dirname, 'public/standalone');
          const distStandalone = path.resolve(distDir, 'standalone');
          fs.mkdirSync(publicStandalone, {recursive: true});
          fs.mkdirSync(distStandalone, {recursive: true});

          if (fs.existsSync(distAssetsDir)) {
            const cssFile = fs.readdirSync(distAssetsDir).find((f) => f.endsWith('.css'));
            if (cssFile) {
              const cssSrc = path.join(distAssetsDir, cssFile);
              fs.copyFileSync(cssSrc, path.join(publicStandalone, 'klar.css'));
              fs.copyFileSync(cssSrc, path.join(distStandalone, 'klar.css'));
            }
          }

          const outJs = path.join(publicStandalone, 'klar.js');
          await esbuild.build({
            entryPoints: [path.resolve(__dirname, 'src/main.tsx')],
            bundle: true,
            minify: true,
            format: 'iife',
            target: ['es2020'],
            define: {
              'process.env.NODE_ENV': '"production"',
              'import.meta.env': '{}',
            },
            plugins: [
              {
                name: 'ignore-css-for-iife',
                setup(build) {
                  build.onResolve({filter: /\.css$/}, () => ({
                    path: 'ignored-css',
                    namespace: 'ignored-css',
                  }));
                  build.onLoad({filter: /.*/, namespace: 'ignored-css'}, () => ({
                    contents: '',
                    loader: 'js',
                  }));
                },
              },
            ],
            outfile: outJs,
          });
          fs.copyFileSync(outJs, path.join(distStandalone, 'klar.js'));
        },
      },
    ],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'motion/react'],
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
