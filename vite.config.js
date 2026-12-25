import {defineConfig} from 'vite';
export default defineConfig({
  base:'./',
  build:{target:'es2020',chunkSizeWarningLimit:2000,
    rolldownOptions:{input:['index.html','original.html','residence.html','variants.html']}
  }
});

