// Affiche l'entonnoir des joueurs : `npm run stats` (30 derniers jours) ou `npm run stats -- 7`.
// Prérequis : az login. La variable STATS_STORAGE, si elle existe, remplace la lecture de la clé via az.
import { execSync } from 'node:child_process';
import { openTable } from './src/counters.js';
import { stepLabel, stepRank } from './src/steps.js';

const days = Number(process.argv[2] ?? 30);
if (!Number.isInteger(days) || days < 1) {
  console.error('Usage : npm run stats -- <nombre de jours>');
  process.exit(1);
}
const connection = process.env.STATS_STORAGE
  ?? execSync('az storage account show-connection-string -g rg-clochepied -n stclochepied --query connectionString -o tsv', { encoding: 'utf8' }).trim();
const from = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);

const totals = new Map();
for await (const row of openTable(connection).listEntities({ queryOptions: { filter: `PartitionKey ge '${from}'` } }))
  totals.set(row.rowKey, (totals.get(row.rowKey) ?? 0) + row.count);

const start = totals.get('start') ?? 0;
console.log(`Sessions depuis le ${from} (${days} j, UTC)\n`);
if (!totals.size) console.log('Aucune donnée.');
for (const [step, n] of [...totals].sort(([a], [b]) => stepRank(a) - stepRank(b))) {
  const rate = start ? n / start : 0;
  console.log(`${stepLabel(step).padEnd(16)} ${String(n).padStart(6)} ${`${Math.round(rate * 100)} %`.padStart(6)}  ${'█'.repeat(Math.round(Math.min(rate, 1) * 30))}`);
}
