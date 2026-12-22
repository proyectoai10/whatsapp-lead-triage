// Runs the exact code of an n8n Code node outside n8n, with the few n8n globals
// it uses replaced by plain objects. Tests, demo and evaluation share this.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const dir = join(dirname(fileURLToPath(import.meta.url)), '../src/nodes');

export function runNode(file, json, { store = {}, nodes = {}, items = [] } = {}) {
  const fn = new Function('$json', '$input', '$getWorkflowStaticData', '$', readFileSync(join(dir, file), 'utf8'));
  const $ = (name) => ({ item: { json: nodes[name] } });
  const result = fn(json, { all: () => items.map((j) => ({ json: j })) }, () => store, $);
  return Array.isArray(result) ? result.map((i) => i.json) : result.json;
}
