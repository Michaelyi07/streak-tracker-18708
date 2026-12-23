const { defineConfig } = require('vite');
const react = require('@vitejs/plugin-react');

module.exports = {
  plugins: [react()],
  build: { outDir: 'dist' },
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:3000',
      '/health': 'http://127.0.0.1:3000',
    },
  },
};
