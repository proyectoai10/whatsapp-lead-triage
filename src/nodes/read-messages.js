// Code node: "Read messages" (runs once for all items)
// WhatsApp groups events: one call can hold several messages, or none at all
// (delivery receipts use the same address). This returns one item per message.
const body = $json.body ?? $json;
const text = (v) => String(v ?? '').trim();
const out = [];

for (const entry of body.entry || []) {
  for (const change of entry.changes || []) {
    const { messages = [], contacts = [] } = change.value || {};
    for (const m of messages) {
      const from = text(m.from);
      if (!text(m.id) || !from) continue;
      const contact = contacts.find((c) => text(c.wa_id) === from);
      out.push({
        json: {
          id: text(m.id),
          phone: '+' + from.replace(/\D/g, ''),
          profileName: text(contact?.profile?.name),
          type: text(m.type),
          text: m.type === 'text' ? text(m.text?.body).slice(0, 2000) : '',
        },
        pairedItem: 0,
      });
    }
  }
}

return out;
