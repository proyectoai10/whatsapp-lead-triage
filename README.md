# WhatsApp lead triage

A WhatsApp message comes in. **An AI model sorts it, plain rules check the answer, a CRM stores it, and a person sees everything that is not clear.**

Two importable n8n workflows, stand-in services and 16 tests. It runs on your computer with invented messages, no accounts needed.

```mermaid
flowchart LR
  W[WhatsApp webhook] --> D{Already handled?}
  D -- yes --> X[Stop]
  D -- no --> T{Text?}
  T -- yes --> A[Ask the AI]
  T -- no --> C
  A --> C[Check the answer]
  C --> F[Find or create contact]
  F --> N[Create deal]
  N --> P{Needs a person?}
  P -- yes --> M[Tell the team]
```

## Try it

Node.js 20 or newer. Nothing to install.

```bash
npm run demo   # seven events: clear, repeated, wrong on purpose, and the AI down
npm test       # 16 tests
```

Part of what the demo prints:

```text
A complaint the AI reads as a question
  CRM deal 903: [REVIEW] complaint - Leo Demo
  to a person: the text has words of a complaint; complaints always go to a person

The AI invents an email
  CRM deal 904: [REVIEW] question - Sol Demo
  to a person: the AI invented the email
```

The "AI" in the demo gives fixed answers, some wrong on purpose. It shows how the workflow reacts to a model, not how good a model is.

## Run it inside n8n

1. Start the stand-in services: `npm run services`. If n8n runs in Docker or on another machine, change the `127.0.0.1` addresses in the workflow.
2. Import `workflows/error-alerts.json` and `workflows/lead-triage.json`.
3. Create a **Header Auth** credential for the webhook (any header name and a secret). Select it in **WhatsApp webhook**.
4. Create Header Auth credentials for the AI and the CRM. For real services both use the header `Authorization` with `Bearer your-key`. The stand-ins accept anything. Select them in **Ask the AI**, **Find contact**, **Create contact** and **Create deal**.
5. In the settings of *WhatsApp lead triage*, choose *Triage error alerts* as the **Error workflow**. Activate both.

To use real services, change the addresses in those nodes and the model name in **Build AI request**. The AI address has to accept the OpenAI *chat completions* format with a JSON schema. The CRM calls follow HubSpot's `2026-09` API.

## Measure a model before trusting it

`scripts/labelled-messages.js` has 30 invented messages with the category a person would choose.

```bash
AI_URL=https://your-provider/v1/chat/completions AI_KEY=... AI_MODEL=... npm run evaluate
```

It reports how many are right, how many complaints were missed and, above all, **how many are wrong without anybody noticing**. No result is published here, because it has not been run against a real model yet.

## Decisions, and why

- **The model is not asked how sure it is.** It can be sure and wrong. The rules check things that can be seen in the text.
- **Copied data has to be in the message.** If the model returns an email the customer never wrote, it is thrown away and a person looks.
- **Complaints always go to a person,** and words like "vencido" (expired) win over the model.
- **The model gets the text and nothing else.** The phone and the profile name are not sent. What customers write about themselves is.
- **If the AI is down, the message still reaches the CRM,** marked for review. A late answer is better than a lost customer.
- **If the CRM is down, the run fails out loud.** The error workflow sends an alert, and the failed run can be retried from n8n.
- **The original message is saved next to the summary,** so nobody has to trust the AI.
- **It never answers the customer.** That is a separate decision, with a higher cost when it goes wrong.

## Tested in n8n

Both workflows were imported and run in n8n 2.39.10 against the stand-in services: the seven events of the demo, two messages in one call, a delivery receipt, a wrong key, and a message sent while the CRM was down, which raised the alert and created nothing.

## Known limits

- **Not tested with a real HubSpot account, a real model or a real WhatsApp number.** The CRM paths and fields come from HubSpot's documentation.
- Meta signs its webhooks (`X-Hub-Signature-256`) and checks the address with a `GET` request. This demo uses a secret header, so it needs a gateway in front or those two steps added.
- The list of handled messages uses n8n's static data. Two identical events in the same instant can both pass. With more volume, the id belongs in a database with a unique index.
- If the CRM saves a deal and the reply is lost, retrying by hand can create a second one. Look in the CRM first.
- A wrong category without complaint words goes through unnoticed. That is what the evaluation is for.
- A contact found by phone keeps its data. It is not updated.

## Where this comes from

I maintain a WhatsApp ordering system for a food manufacturer in Uruguay. There, an AI agent mixed up its menus and was replaced by a guided flow. This demo is about the other case: where AI does help, and what has to be around it. It was written from scratch and contains no client code, names or data.

**Built with AI.** The code was written by an AI assistant (Claude) under my direction.

Mateo Perdomo · [Portfolio](https://proyectoai10.github.io) · proyectoai10@gmail.com

## License

[MIT](LICENSE)
