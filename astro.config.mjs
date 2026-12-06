// @ts-check
import { defineConfig } from 'astro/config';

// La web reenvía las peticiones y el WebSocket al agente local cuando se accede desde otra máquina.
const agentProxy = {
  '/salud': { target: 'http://127.0.0.1:8787', changeOrigin: true },
  '/v1': { target: 'http://127.0.0.1:8787', changeOrigin: true, ws: true },
};

export default defineConfig({
  output: 'static',
  vite: {
    server: { allowedHosts: ['.ts.net'], proxy: agentProxy, watch: { ignored: ['**/backend/agente-ia/target/**'] } },
    preview: { allowedHosts: ['.ts.net'], proxy: agentProxy },
  },
  // Rutas anteriores del prototipo
  redirects: {
    '/registro-paciente': '/paciente/registro',
    '/usuarios-registrados': '/profesional',
  },
});
