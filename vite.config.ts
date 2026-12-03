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
    proxy: {
      // The browser calls /admin/v1/... on 3002; Vite forwards it to the local gateway,
      // which checks the role's permissions and passes it on to the admin service.
      '/admin/v1': {
        target: 'http://localhost:8095',
        changeOrigin: true,
      },
    },
  },
});
