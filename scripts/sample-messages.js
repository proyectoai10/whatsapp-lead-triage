// Invented messages. No real customers.
export const event = (id, text, { from = '59800000001', name = 'Ana Demo', type = 'text' } = {}) => ({
  object: 'whatsapp_business_account',
  entry: [{ id: '0', changes: [{ field: 'messages', value: {
    messaging_product: 'whatsapp',
    contacts: [{ profile: { name }, wa_id: from }],
    messages: [{ from, id, timestamp: '1798000000', type, ...(type === 'text' ? { text: { body: text } } : { [type]: { id: 'media-1' } }) }],
  } }] }],
});

export const samples = [
  ['An order', event('wamid.1', 'Hola, soy Ana del Almacén Norte. Quiero 5 kg de arroz para mañana')],
  ['The same event again', event('wamid.1', 'Hola, soy Ana del Almacén Norte. Quiero 5 kg de arroz para mañana')],
  ['A question from the same person', event('wamid.2', '¿Hacen envíos los sábados?')],
  ['A complaint the AI reads as a question', event('wamid.3', '¿Qué hago con el yogur? Me llegó vencido', { from: '59800000002', name: 'Leo Demo' })],
  ['The AI invents an email', event('wamid.4', 'Necesito precio de harina, mandame la lista', { from: '59800000003', name: 'Sol Demo' })],
  ['A voice note', event('wamid.5', '', { from: '59800000004', name: 'Paz Demo', type: 'audio' })],
  ['The AI is down', event('wamid.6', 'Precio del aceite? [ai-down]', { from: '59800000005', name: 'Teo Demo' })],
];
