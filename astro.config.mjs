// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  vite: { server: { watch: { ignored: ['**/backend/agente-ia/target/**'] } } },
  // Rutas anteriores del prototipo
  redirects: {
    '/registro-paciente': '/paciente/registro',
    '/usuarios-registrados': '/profesional',
  },
});
