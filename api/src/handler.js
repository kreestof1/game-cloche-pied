import { increment, openTable } from './counters.js';
import { isStep } from './steps.js';

const ORIGIN = 'https://clochepied.jalex.fr';   // les préversions des PR et les autres sites ne comptent pas
let table;

/** POST /api/step, corps = nom de l'étape. N'enregistre rien d'autre que le total du jour (UTC). */
export async function handleStep(request, context) {
  if (request.headers.get('origin') !== ORIGIN) return { status: 403 };
  const step = await request.text();
  if (!isStep(step)) return { status: 400 };
  const connection = process.env.STATS_STORAGE;
  if (!connection) return { status: 503 };        // stockage pas encore configuré (deploy/azure-stats.ps1)
  try {
    table ??= openTable(connection);
    await increment(table, new Date().toISOString().slice(0, 10), step);
    return { status: 204 };
  } catch (e) {
    context.error('Mesure non enregistrée :', e.message);
    return { status: 503 };
  }
}
