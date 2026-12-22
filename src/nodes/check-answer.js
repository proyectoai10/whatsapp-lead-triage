// Code node: "Check the answer" (runs once for each item)
// The model suggests, these rules decide. It is not asked how sure it is: a
// model can be sure and wrong. Every reason below can be checked in the text.
const message = $('Skip duplicates').item.json;
const reasons = [];
const plain = (v) =>
  String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const said = plain(message.text);

let answer = null;
if (message.type !== 'text' || !message.text) {
  reasons.push(`not a text message (${message.type || 'unknown'})`);
} else {
  try {
    answer = JSON.parse($json.choices[0].message.content);
  } catch {
    reasons.push('the AI did not give a usable answer');
  }
}

const INTENTS = ['order', 'question', 'complaint', 'other'];
let intent = 'other';
if (answer && INTENTS.includes(answer.intent)) intent = answer.intent;
else if (answer) reasons.push('the AI gave an unknown category');

// Whatever the model copied has to be in the message. If not, it was invented.
const copied = {};
for (const field of ['name', 'company', 'email']) {
  const value = answer?.[field];
  if (value === null || value === undefined || value === '') continue;
  if (typeof value === 'string' && said.includes(plain(value))) copied[field] = value.trim();
  else reasons.push(`the AI invented the ${field}`);
}

// Food complaints cannot wait for a model to get it right.
if (/\b(reclamo|queja|denuncia|abogado|vencid[oa]s?|podrid[oa]s?|mal estado|intoxic\w*|devolucion|reembolso)\b/.test(said)) {
  if (intent !== 'complaint') reasons.push('the text has words of a complaint');
  intent = 'complaint';
}
if (intent === 'complaint') reasons.push('complaints always go to a person');
if (intent === 'other' && !reasons.length) reasons.push('the AI could not place it');

return {
  json: {
    id: message.id,
    phone: message.phone,
    name: copied.name || message.profileName || message.phone,
    company: copied.company || '',
    email: copied.email || '',
    intent,
    summary: typeof answer?.summary === 'string' ? answer.summary.slice(0, 300) : '',
    text: message.text,
    needsPerson: reasons.length > 0,
    reasons,
  },
};
