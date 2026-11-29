import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/** Mientras la app está abierta en tu ordenador, lleva los resultados al servidor del juego. */
function sincronizar(): Plugin {
  return {
    name: 'botin-sincronizar',
    apply: 'serve',
    async configureServer(server) {
      if (process.env.VITEST) return;
      // @ts-expect-error módulo en JavaScript, sin tipos
      const { watch, readEnv } = await import('./scripts/sincronizar.mjs');
      const env = readEnv();
      if (!env.BOTIN_ADMIN_KEY) return;
      const stop = watch(env, (text: string) => server.config.logger.info(`[resultados] ${text}`));
      server.httpServer?.once('close', stop);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), sincronizar()],
  base: './',
});
