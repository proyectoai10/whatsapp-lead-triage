// Code node: "Build alert"
// Turns n8n's error payload into a message a person can act on.
const { execution = {}, workflow = {} } = $json;
const error = execution.error || {};

// Never forward raw payloads: they can hold customer data or credentials.
const clean = String(error.message || 'Unknown error')
  .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]')
  .replace(/\+?\d[\d\s-]{7,}\d/g, '[number]')
  .slice(0, 300);

return [
  {
    json: {
      title: `Workflow failed: ${workflow.name || 'unnamed'}`,
      node: execution.lastNodeExecuted || 'unknown node',
      message: clean,
      link: execution.url || null,
      retryOf: execution.retryOf || null,
    },
  },
];
