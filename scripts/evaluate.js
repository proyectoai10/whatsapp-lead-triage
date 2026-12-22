// Measures a real model against labelled messages, using the same request and the
// same rules as the workflow. Run it when you change the model or the instructions.
//   AI_URL=https://.../v1/chat/completions AI_KEY=... AI_MODEL=... npm run evaluate
import { runNode } from './run-node.js';
import { labelled } from './labelled-messages.js';

const { AI_URL, AI_KEY, AI_MODEL } = process.env;
if (!AI_URL || !AI_MODEL) {
  console.error('Set AI_URL and AI_MODEL (and AI_KEY if the service needs one). Nothing was measured.');
  process.exit(1);
}

const rows = [];
for (const [text, expected] of labelled) {
  const message = { id: 'x', phone: '+59800000000', profileName: '', type: 'text', text };
  const { aiRequest } = runNode('build-ai-request.js', message);
  let reply = {};
  try {
    const res = await fetch(AI_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(AI_KEY && { authorization: `Bearer ${AI_KEY}` }) },
      body: JSON.stringify({ ...aiRequest, model: AI_MODEL }),
      signal: AbortSignal.timeout(20000),
    });
    reply = await res.json();
    if (!res.ok) console.error(`HTTP ${res.status}: ${reply.error?.message || 'error'}`);
  } catch (error) { console.error(error.message); }
  rows.push({ text, expected, ...runNode('check-answer.js', reply, { nodes: { 'Skip duplicates': message } }) });
}

const count = (f) => rows.filter(f).length;
const wrong = rows.filter((r) => r.intent !== r.expected);
console.log(`Model: ${AI_MODEL}. Messages: ${rows.length}`);
console.log(`Right category: ${rows.length - wrong.length}`);
console.log(`Wrong and nobody would notice: ${wrong.filter((r) => !r.needsPerson).length}`);
console.log(`Complaints missed: ${count((r) => r.expected === 'complaint' && r.intent !== 'complaint')} of ${count((r) => r.expected === 'complaint')}`);
console.log(`Sent to a person: ${count((r) => r.needsPerson)}`);
console.log(`Invented data stopped: ${count((r) => r.reasons.some((x) => x.includes('invented')))}`);
for (const r of wrong) console.log(`  expected ${r.expected}, got ${r.intent}${r.needsPerson ? ' (to a person)' : ''}: ${r.text}`);
