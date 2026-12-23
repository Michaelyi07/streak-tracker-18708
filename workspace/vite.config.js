const { defineConfig } = require('vite');
const react = require('@vitejs/plugin-react');

module.exports = {
  plugins: [react()],
  build: { outDir: 'dist' },
  server: {
    proxy: {
      '/api': 'http://[::1]:3000',
      '/health': 'http://[::1]:3000',
    },
  },
};
