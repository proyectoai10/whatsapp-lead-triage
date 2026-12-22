// Code node: "Skip duplicates" (runs once for all items)
// WhatsApp sends the same event again if it is not answered in time. Without
// this, one question becomes two deals in the CRM.
const WINDOW_MS = 48 * 60 * 60 * 1000;
const store = $getWorkflowStaticData('global');
store.seen = store.seen || {};

const now = Date.now();
for (const [id, at] of Object.entries(store.seen)) {
  if (now - at > WINDOW_MS) delete store.seen[id];
}

const fresh = [];
$input.all().forEach((item, index) => {
  if (store.seen[item.json.id]) return;
  store.seen[item.json.id] = now;
  fresh.push({ json: item.json, pairedItem: index });
});

return fresh;
