# Lead intake in n8n

A demo workflow for a local service company. It takes a lead from a web form, cleans it, looks for a duplicate, tells the right person and saves it in the CRM.

![Test the workflow](https://github.com/BevirAway/n8n-lead-intake/actions/workflows/test.yml/badge.svg)

A real run: a burst pipe goes to the on-call phone, then to the CRM, and the customer gets a text.

![Run of the workflow](docs/emergency-run.png)

## What it does with a lead

- Writes the phone in one format, so `(404) 555-0142` and `404.555.0142` are the same person.
- Adds a note to the existing record when the same phone writes again.
- Texts the on-call phone about a burst pipe, sends a quote request to the office and leaves both alone when the ZIP code is outside the area.
- Sends the customer a text only if they agreed to texts.

## What happens when something breaks

- Each request is tried three times.
- If the CRM is still down, the lead is put aside and the office gets a warning with the name and phone.
- The save request carries an idempotency key, so a repeated try does not create a second record.
- If a step crashes, the second workflow sends the developer the name of the step and a link to the run.

## Files

- `workflows/lead-intake.json` and `workflows/failed-runs.json`: import both into n8n. Change the addresses and phone numbers in the **Settings** step.
- `mock/server.mjs`: stands in for the CRM, the text messages and the chat, and fails on purpose for three phone numbers.
- `test/run.mjs`: sends nine sample leads and checks what arrived.

All names and numbers here are made up.
