// Lance le vrai jeu dans Chrome, avec le serveur de dev de Vite. L'horloge du navigateur est coupée :
// ce sont les tests qui font avancer le jeu, image par image et sans affichage (voir `frames` dans harness.js).
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

export async function openBrowser() {
  const server = await createServer({ logLevel: 'error', server: { port: 0, host: '127.0.0.1', watch: null, hmr: false } });
  await server.listen();
  const url = `http://127.0.0.1:${server.httpServer.address().port}/`;
  const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
  return {
    /** Nouvelle page isolée, arrêtée sur le menu. `setup` s'exécute dans la page avant le jeu. */
    async newPage(setup) {
      const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
      page.errors = [];
      page.on('pageerror', e => page.errors.push(e.message));
      if (setup) await page.addInitScript(setup);
      await page.goto(url);
      await page.waitForFunction(() => globalThis.__game?.scene.isActive('Menu'));
      await page.evaluate(async () => { globalThis.T = await import('/tests/harness.js'); });
      return page;
    },
    async close() { await browser.close(); await server.close(); },
  };
}
