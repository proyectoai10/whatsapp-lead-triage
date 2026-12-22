import test from 'node:test';
import assert from 'node:assert/strict';
import { runNode } from '../scripts/run-node.js';
import { event } from '../scripts/sample-messages.js';

const ai = (over) => ({ choices: [{ message: { content: JSON.stringify({ intent: 'order', summary: 's', name: null, company: null, email: null, ...over }) } }] });
const check = (text, reply, over = {}) =>
  runNode('check-answer.js', reply, { nodes: { 'Skip duplicates': { id: '1', phone: '+598', profileName: 'Ana', type: 'text', text, ...over } } });

test('reads a text message', () => {
  assert.deepEqual(runNode('read-messages.js', { body: event('m1', ' hola ') }), [
    { id: 'm1', phone: '+59800000001', profileName: 'Ana Demo', type: 'text', text: 'hola' },
  ]);
});

test('delivery receipts and odd calls produce nothing', () => {
  const receipt = { entry: [{ changes: [{ value: { statuses: [{ id: 'm1', status: 'read' }] } }] }] };
  for (const body of [receipt, {}, { entry: [{}] }]) assert.deepEqual(runNode('read-messages.js', { body }), []);
});

test('several messages in one call are all read', () => {
  const e = event('m1', 'uno');
  e.entry.push(event('m2', 'dos').entry[0]);
  assert.deepEqual(runNode('read-messages.js', { body: e }).map((m) => m.id), ['m1', 'm2']);
});

test('a repeated message is dropped, even inside the same call', () => {
  const store = {};
  const run = (...ids) => runNode('skip-duplicates.js', null, { store, items: ids.map((id) => ({ id })) }).length;
  assert.equal(run('a', 'a', 'b'), 2);
  assert.equal(run('a', 'c'), 1);
});

test('the AI never receives the phone or the profile name', () => {
  const sent = JSON.stringify(runNode('build-ai-request.js', { text: 'hola', phone: '+59899', profileName: 'Secreta' }));
  assert.ok(sent.includes('hola') && !sent.includes('59899') && !sent.includes('Secreta'));
});

test('a clear order does not need a person', () => {
  const r = check('Soy Ana, quiero arroz', ai({ name: 'Ana' }));
  assert.equal(r.needsPerson, false);
  assert.equal(r.intent, 'order');
});

test('copied values may differ in accents and case, not in content', () => {
  assert.equal(check('soy del almacen norte', ai({ company: 'Almacén Norte' })).company, 'Almacén Norte');
  const r = check('quiero arroz', ai({ email: 'ana@example.com' }));
  assert.equal(r.email, '');
  assert.deepEqual(r.reasons, ['the AI invented the email']);
});

test('no answer, broken JSON or an unknown category go to a person', () => {
  for (const reply of [{}, { error: 'x' }, { choices: [{ message: { content: 'sure!' } }] }, { choices: [{ message: { content: 'null' } }] }, ai({ intent: 'refund' })]) {
    const r = check('hola', reply);
    assert.equal(r.needsPerson, true);
    assert.equal(r.intent, 'other');
    assert.equal(r.text, 'hola');
  }
});

test('complaint words win over the AI', () => {
  const r = check('Quiero saber qué hago, me llegó VENCIDO', ai({ intent: 'question' }));
  assert.equal(r.intent, 'complaint');
  assert.equal(r.needsPerson, true);
});

test('a voice note goes to a person without asking the AI', () => {
  const r = check('', {}, { type: 'audio' });
  assert.deepEqual(r.reasons, ['not a text message (audio)']);
});

test('the deal keeps the original text and points to the contact', () => {
  const lead = check('quiero arroz', ai({}));
  for (const input of [{ results: [{ id: '7' }] }, { id: '7' }]) {
    const { deal } = runNode('prepare-deal.js', input, { nodes: { 'Check the answer': lead } });
    assert.equal(deal.associations[0].to.id, '7');
    assert.match(deal.properties.description, /Message: quiero arroz/);
  }
  assert.throws(() => runNode('prepare-deal.js', { results: [] }, { nodes: { 'Check the answer': lead } }), /contact id/);
});

test('alerts hide emails and phone numbers', () => {
  const [a] = runNode('build-alert.js', { workflow: { name: 'T' }, execution: { error: { message: 'ana@example.com +598 99 000 111' } } });
  assert.equal(a.message, '[email] [number]');
});
