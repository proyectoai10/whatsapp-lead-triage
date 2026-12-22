// The same path as the workflow, in the same order, for the demo and the tests.
import { runNode } from './run-node.js';

export async function runPipeline(event, { base, store }) {
  const post = async (path, body) => {
    const res = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return { ok: res.ok, status: res.status, json: await res.json() };
  };
  const crm = async (path, body) => {
    const r = await post('/crm/objects/2026-09' + path, body);
    if (!r.ok) throw new Error(`CRM answered ${r.status}`);
    return r.json;
  };

  const messages = runNode('skip-duplicates.js', null, { store, items: runNode('read-messages.js', { body: event }) });
  const done = [];
  for (const message of messages) {
    let reply = message;
    if (message.type === 'text' && message.text) {
      reply = (await post('/v1/chat/completions', runNode('build-ai-request.js', message).aiRequest)).json;
    }
    const lead = runNode('check-answer.js', reply, { nodes: { 'Skip duplicates': message } });
    let contact = await crm('/contacts/search', { filterGroups: [{ filters: [{ propertyName: 'phone', operator: 'EQ', value: lead.phone }] }], properties: ['phone'], limit: 1 });
    if (!contact.results.length) contact = await crm('/contacts', { properties: { firstname: lead.name, phone: lead.phone, email: lead.email, company: lead.company } });
    const { deal } = runNode('prepare-deal.js', contact, { nodes: { 'Check the answer': lead } });
    const saved = await crm('/deals', deal);
    if (lead.needsPerson) await post('/team', { title: 'WhatsApp message to review', deal: saved.id, intent: lead.intent, reasons: lead.reasons });
    done.push({ lead, deal: saved });
  }
  return done;
}
