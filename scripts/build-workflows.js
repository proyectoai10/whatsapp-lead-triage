// Assembles the importable n8n workflows from the code in src/nodes.
// The code lives in normal files so it can be reviewed and tested; the JSON is
// a build output. Run: npm run build
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const code = (file) => readFileSync(join(root, 'src/nodes', file), 'utf8').trimEnd();
const AI = 'http://127.0.0.1:3400/v1/chat/completions';
const CRM = 'http://127.0.0.1:3400/crm/objects/2026-09';

let n = 0;
const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
const node = (name, type, typeVersion, x, y, parameters, extra = {}) => ({
  parameters, id: id(), name, type: `n8n-nodes-base.${type}`, typeVersion, position: [x, y], ...extra,
});
const codeNode = (name, x, y, file, each = false) =>
  node(name, 'code', 2, x, y, { ...(each && { mode: 'runOnceForEachItem' }), jsCode: code(file) });
const ifTrue = (name, x, y, expression) =>
  node(name, 'if', 2.2, x, y, {
    conditions: {
      options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 },
      conditions: [{ id: id(), leftValue: expression, rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }],
      combinator: 'and',
    },
    options: {},
  });
const post = (name, x, y, url, body, { auth = true, ...extra } = {}) =>
  node(name, 'httpRequest', 4.2, x, y, {
    method: 'POST',
    url,
    ...(auth && { authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth' }),
    sendBody: true,
    specifyBody: 'json',
    jsonBody: `={{ JSON.stringify(${body}) }}`,
    options: { timeout: 20000 },
  }, extra);
const note = (name, x, y, width, height, content) => node(name, 'stickyNote', 1, x, y, { content, width, height });
const to = (name) => ({ node: name, type: 'main', index: 0 });
const retry = { retryOnFail: true, maxTries: 3, waitBetweenTries: 2000 };

const triage = {
  id: 'demoLeadTriage01',
  name: 'Demo - WhatsApp lead triage',
  nodes: [
    note('Read me', -40, -260, 760, 220, [
      '## WhatsApp lead triage',
      'The AI suggests, the rules decide, and a person sees everything that is not clear.',
      '',
      'Before activating: create a **Header Auth** credential for the webhook, one for the AI and one for the CRM. Choose the model in "Build AI request" and set the real addresses. Until then it talks to the stand-in services (`npm run services`).',
    ].join('\n')),
    node('WhatsApp webhook', 'webhook', 2, 0, 200, {
      httpMethod: 'POST', path: 'demo/whatsapp', authentication: 'headerAuth', responseMode: 'onReceived', options: {},
    }, { webhookId: 'demo-whatsapp' }),
    codeNode('Read messages', 220, 200, 'read-messages.js'),
    codeNode('Skip duplicates', 440, 200, 'skip-duplicates.js'),
    ifTrue('Is it text?', 660, 200, "={{ $json.type === 'text' && $json.text !== '' }}"),
    codeNode('Build AI request', 900, 80, 'build-ai-request.js', true),
    // If the AI is down the message still reaches the CRM, marked for review.
    post('Ask the AI', 1120, 80, AI, '$json.aiRequest', { retryOnFail: true, maxTries: 2, waitBetweenTries: 2000, onError: 'continueRegularOutput' }),
    codeNode('Check the answer', 1360, 200, 'check-answer.js', true),
    post('Find contact', 1580, 200, `${CRM}/contacts/search`,
      "{ filterGroups: [{ filters: [{ propertyName: 'phone', operator: 'EQ', value: $json.phone }] }], properties: ['phone'], limit: 1 }", retry),
    ifTrue('Known contact?', 1800, 200, '={{ $json.results.length > 0 }}'),
    post('Create contact', 2040, 320, `${CRM}/contacts`,
      "{ properties: { firstname: $('Check the answer').item.json.name, phone: $('Check the answer').item.json.phone, email: $('Check the answer').item.json.email, company: $('Check the answer').item.json.company } }"),
    codeNode('Prepare deal', 2280, 200, 'prepare-deal.js', true),
    // No automatic retry: if the first answer was lost, a retry would make a second deal.
    post('Create deal', 2500, 200, `${CRM}/deals`, '$json.deal'),
    ifTrue('Needs a person?', 2720, 200, "={{ $('Prepare deal').item.json.lead.needsPerson }}"),
    post('Tell the team', 2960, 120, 'http://127.0.0.1:3400/team',
      "{ title: 'WhatsApp message to review', deal: $('Create deal').item.json.id, intent: $('Prepare deal').item.json.lead.intent, reasons: $('Prepare deal').item.json.lead.reasons }", { auth: false, ...retry }),
  ],
  connections: {
    'WhatsApp webhook': { main: [[to('Read messages')]] },
    'Read messages': { main: [[to('Skip duplicates')]] },
    'Skip duplicates': { main: [[to('Is it text?')]] },
    'Is it text?': { main: [[to('Build AI request')], [to('Check the answer')]] },
    'Build AI request': { main: [[to('Ask the AI')]] },
    'Ask the AI': { main: [[to('Check the answer')]] },
    'Check the answer': { main: [[to('Find contact')]] },
    'Find contact': { main: [[to('Known contact?')]] },
    'Known contact?': { main: [[to('Prepare deal')], [to('Create contact')]] },
    'Create contact': { main: [[to('Prepare deal')]] },
    'Prepare deal': { main: [[to('Create deal')]] },
    'Create deal': { main: [[to('Needs a person?')]] },
    'Needs a person?': { main: [[to('Tell the team')], []] },
  },
  active: false,
  settings: { executionOrder: 'v1' },
  pinData: {},
};

const alerts = {
  id: 'demoTriageAlert1',
  name: 'Demo - Triage error alerts',
  nodes: [
    note('Read me', -40, -200, 620, 180, [
      '## Error alerts',
      'Set this workflow as the **Error workflow** in the settings of the triage workflow.',
      '',
      'Set your own address in "Notify": Slack, Discord, or any webhook.',
    ].join('\n')),
    node('On any error', 'errorTrigger', 1, 0, 100, {}),
    codeNode('Build alert', 240, 100, 'build-alert.js'),
    post('Notify', 480, 100, 'http://127.0.0.1:3401/alerts', '$json', { auth: false }),
  ],
  connections: { 'On any error': { main: [[to('Build alert')]] }, 'Build alert': { main: [[to('Notify')]] } },
  active: false,
  settings: { executionOrder: 'v1' },
  pinData: {},
};

mkdirSync(join(root, 'workflows'), { recursive: true });
for (const [file, wf] of Object.entries({ 'lead-triage.json': triage, 'error-alerts.json': alerts })) {
  writeFileSync(join(root, 'workflows', file), JSON.stringify(wf, null, 2) + '\n');
  console.log(`workflows/${file}  ${wf.nodes.length} nodes`);
}
