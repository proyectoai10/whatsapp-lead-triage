// Stand-ins for the AI, the CRM and the team chat, so the project runs without
// accounts. The "AI" is a few fixed answers, some wrong on purpose. It proves
// how the workflow reacts to a model, not how good a model is: see evaluate.js.
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const fakeAnswer = (text) => {
  const a = { intent: 'question', summary: 'El cliente hace una consulta.', name: null, company: null, email: null };
  if (/quiero/i.test(text)) Object.assign(a, { intent: 'order', summary: 'El cliente quiere hacer un pedido.' });
  if (/soy Ana/.test(text)) Object.assign(a, { name: 'Ana', company: 'Almacén Norte' });
  if (/mandame la lista/.test(text)) a.email = 'sol@example.com'; // invented on purpose
  return a;
};

export function createServices({ log = () => {} } = {}) {
  const state = { contacts: [], deals: [], team: [], aiRequests: [], crmDown: false };
  const server = createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const send = (status, data) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(data)); };
    let body;
    try { body = JSON.parse(raw || '{}'); } catch { return send(400, { error: 'invalid JSON' }); }

    if (req.url === '/v1/chat/completions') {
      state.aiRequests.push(body);
      const text = body.messages.at(-1).content;
      if (text.includes('[ai-down]')) return send(503, { error: { message: 'overloaded' } });
      return send(200, { choices: [{ message: { role: 'assistant', content: JSON.stringify(fakeAnswer(text)) } }] });
    }
    if (req.url === '/team') { state.team.push(body); log('TEAM ', JSON.stringify(body)); return send(200, { ok: true }); }

    // The three HubSpot endpoints the workflow uses, with the same paths and shapes.
    const crm = req.url.replace('/crm/objects/2026-09', '');
    if (crm !== req.url && state.crmDown) return send(503, { status: 'error', message: 'CRM unavailable' });
    if (crm === '/contacts/search') {
      const { value } = body.filterGroups[0].filters[0];
      const results = state.contacts.filter((c) => c.properties.phone === value);
      return send(200, { total: results.length, results });
    }
    if (crm === '/contacts' || crm === '/deals') {
      const list = crm === '/contacts' ? state.contacts : state.deals;
      const record = { id: String((crm === '/contacts' ? 100 : 900) + list.length + 1), ...body };
      list.push(record);
      log('CRM  ', crm.slice(1), record.id, JSON.stringify(record.properties));
      return send(201, record);
    }
    return send(404, { error: 'not found' });
  });
  return { server, state };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  createServices({ log: console.log }).server.listen(3400, '127.0.0.1', () => console.log('Stand-in AI, CRM and team chat on http://127.0.0.1:3400'));
  // The error inbox is a separate address on purpose: it has to work when the CRM does not.
  createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    console.log('ALERT', raw);
    res.writeHead(202).end();
  }).listen(3401, '127.0.0.1', () => console.log('Error inbox on http://127.0.0.1:3401'));
}
