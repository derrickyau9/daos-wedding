import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {assetsInlineLimit:0, target:'es2020', chunkSizeWarningLimit:850},
});
