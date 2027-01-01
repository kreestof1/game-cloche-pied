import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handleStep } from '../src/handler.js';
import { increment } from '../src/counters.js';
import { isStep, stepRank } from '../src/steps.js';

/** Table en mémoire avec les mêmes conflits (409, 412) que la vraie. */
function fakeTable() {
  const rows = new Map();
  const fail = statusCode => { throw Object.assign(new Error(String(statusCode)), { statusCode }); };
  const wait = () => new Promise(r => setTimeout(r, 1));
  return {
    rows,
    async getEntity(day, step) { await wait(); return { ...(rows.get(`${day}/${step}`) ?? fail(404)) }; },
    async createEntity(e) {
      await wait();
      const k = `${e.partitionKey}/${e.rowKey}`;
      if (rows.has(k)) fail(409);
      rows.set(k, { count: e.count, etag: 1 });
    },
    async updateEntity(e, _mode, { etag }) {
      await wait();
      const row = rows.get(`${e.partitionKey}/${e.rowKey}`);
      if (row.etag !== etag) fail(412);
      Object.assign(row, { count: e.count, etag: etag + 1 });
    },
  };
}

const post = (body, origin = 'https://clochepied.jalex.fr') =>
  handleStep(new Request('http://x/api/step', { method: 'POST', body, headers: { origin } }), { error() {} });

test('seules les étapes prévues sont acceptées', () => {
  for (const s of ['start', 'finish', 'zone2', 'zone6', 'z1-bell1', 'z6-bell5']) assert.ok(isStep(s), s);
  for (const s of ['', 'zone1', 'zone22', 'z0-bell1', 'z1-bell', 'start\n', 'xstart']) assert.ok(!isStep(s), s);
});

test('les étapes sont rangées dans l’ordre du parcours', () => {
  const order = ['start', 'z1-bell1', 'z1-bell3', 'zone2', 'z2-bell1', 'zone6', 'z6-bell5', 'finish'];
  assert.deepEqual([...order].reverse().sort((a, b) => stepRank(a) - stepRank(b)), order);
});

test('les ajouts simultanés ne se perdent pas', async () => {
  const table = fakeTable();
  await Promise.all(Array.from({ length: 5 }, () => increment(table, '2027-01-01', 'start')));
  assert.equal(table.rows.get('2027-01-01/start').count, 5);
});

test('requêtes refusées', async () => {
  delete process.env.STATS_STORAGE;
  assert.equal((await post('start', 'https://example.com')).status, 403);
  assert.equal((await post('autre')).status, 400);
  assert.equal((await post('start')).status, 503);
});
