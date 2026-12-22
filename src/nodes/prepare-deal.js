// Code node: "Prepare deal" (runs once for each item)
// It can arrive from the search (contact found) or from the creation of a new one.
const lead = $('Check the answer').item.json;
const contactId = $json.results?.[0]?.id ?? $json.id;
if (!contactId) throw new Error('The CRM did not return a contact id');

return {
  json: {
    lead,
    deal: {
      properties: {
        dealname: `${lead.needsPerson ? '[REVIEW] ' : ''}${lead.intent} - ${lead.name}`,
        pipeline: 'default',
        dealstage: 'appointmentscheduled',
        // The original text goes with the summary, so nobody has to trust the AI.
        description: [
          lead.summary && `Summary (AI): ${lead.summary}`,
          `Message: ${lead.text || '(no text)'}`,
          lead.reasons.length && `Review because: ${lead.reasons.join('; ')}`,
          `WhatsApp id: ${lead.id}`,
        ].filter(Boolean).join('\n'),
      },
      associations: [
        { to: { id: contactId }, types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 3 }] },
      ],
    },
  },
};
