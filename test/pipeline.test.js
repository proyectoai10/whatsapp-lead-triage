import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServices } from '../scripts/services.js';
import { runPipeline } from '../scripts/pipeline.js';
import { samples, event } from '../scripts/sample-messages.js';

async function start(t) {
  const { server, state } = createServices();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  return { state, options: { base: `http://127.0.0.1:${server.address().port}`, store: {} } };
}

test('seven events give six deals, five contacts and four reviews', async (t) => {
  const { state, options } = await start(t);
  for (const [, e] of samples) await runPipeline(e, options);
  assert.equal(state.deals.length, 6);
  assert.equal(state.contacts.length, 5);
  assert.equal(state.team.length, 4);
  assert.equal(state.aiRequests.length, 5); // not for the repeat, not for the voice note
});

test('if the AI is down the message still reaches the CRM', async (t) => {
  const { state, options } = await start(t);
  await runPipeline(event('m1', 'Precio? [ai-down]'), options);
  assert.match(state.deals[0].properties.dealname, /^\[REVIEW\]/);
});

test('if the CRM is down it fails out loud', async (t) => {
  const { state, options } = await start(t);
  state.crmDown = true;
  await assert.rejects(runPipeline(event('m1', 'hola'), options), /CRM answered 503/);
});

test('the workflow file carries the tested code and valid connections', () => {
  const wf = JSON.parse(readFileSync(new URL('../workflows/lead-triage.json', import.meta.url), 'utf8'));
  const names = new Set(wf.nodes.map((n) => n.name));
  for (const [from, { main }] of Object.entries(wf.connections)) {
    assert.ok(names.has(from));
    for (const c of main.flat()) assert.ok(names.has(c.node));
  }
  const source = readFileSync(new URL('../src/nodes/check-answer.js', import.meta.url), 'utf8').trimEnd().replaceAll('\r\n', '\n');
  assert.equal(wf.nodes.find((n) => n.name === 'Check the answer').parameters.jsCode, source);
});
