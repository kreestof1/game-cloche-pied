import { TableClient } from '@azure/data-tables';

export const TABLE = 'stats';
const MAX_TRIES = 10;

/** Accès à la table des compteurs (http accepté seulement pour l'émulateur local). */
export const openTable = connection =>
  TableClient.fromConnectionString(connection, TABLE, { allowInsecureConnection: connection.includes('127.0.0.1') });

/** Ajoute 1 au compteur d'une étape pour un jour donné (AAAA-MM-JJ). Une ligne par jour et par étape, rien d'autre. */
export async function increment(table, day, step) {
  for (let i = 0; i < MAX_TRIES; i++) {
    try {
      const row = await table.getEntity(day, step).catch(e => { if (e.statusCode === 404) return null; throw e; });
      if (row) await table.updateEntity({ partitionKey: day, rowKey: step, count: row.count + 1 }, 'Replace', { etag: row.etag });
      else await table.createEntity({ partitionKey: day, rowKey: step, count: 1 });
      return;
    } catch (e) {
      if (e.statusCode !== 409 && e.statusCode !== 412) throw e;   // sinon : compteur modifié entre-temps, on relit
      await new Promise(r => setTimeout(r, Math.random() * 40 * (i + 1)));
    }
  }
  throw new Error(`Compteur ${step} : trop d'écritures simultanées`);
}
