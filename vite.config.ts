import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 3002,
    // Stop with an error if 3002 is taken, instead of quietly moving to another port:
    // Keycloak only accepts logins that return to 3002.
    strictPort: true,
  },
});
