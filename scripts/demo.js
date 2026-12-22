// The whole path without n8n: same node code, stand-in services, invented messages.
// Run: npm run demo
import { createServices } from './services.js';
import { runPipeline } from './pipeline.js';
import { samples } from './sample-messages.js';

const { server, state } = createServices();
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const store = {};

for (const [title, event] of samples) {
  const [result] = await runPipeline(event, { base, store });
  console.log(`\n${title}`);
  if (!result) { console.log('  skipped: this message was already handled'); continue; }
  const { lead, deal } = result;
  console.log(`  CRM deal ${deal.id}: ${deal.properties.dealname}`);
  console.log(lead.needsPerson ? `  to a person: ${lead.reasons.join('; ')}` : '  no review needed');
}
console.log(`\n${state.contacts.length} contacts, ${state.deals.length} deals, ${state.team.length} messages for a person`);
server.close();
