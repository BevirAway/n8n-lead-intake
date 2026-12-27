// Stand-in for a CRM, a text message provider and a chat, so the flow can be tested without real accounts.
// Three phone numbers misbehave on purpose:
//   …0111  the CRM fails twice, then saves
//   …0122  the CRM never saves
//   …0133  the CRM search is broken
import http from 'node:http';

const leads = [], notes = [], texts = [], alerts = [], failed = [], tries = {};
const count = key => (tries[key] = (tries[key] || 0) + 1);

http.createServer(async (req, res) => {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  const body = raw ? JSON.parse(raw) : {};
  const url = new URL(req.url, 'http://x');
  const send = (code, data) => {
    res.writeHead(code, { 'content-type': 'application/json' });
    res.end(JSON.stringify(data));
  };
  const at = `${req.method} ${url.pathname}`;

  if (at === 'GET /crm/leads') {
    const phone = url.searchParams.get('phone');
    if (phone.endsWith('0133')) { count('search'); return send(500, { error: 'search is down' }); }
    return send(200, { leads: leads.filter(l => l.phone === phone) });
  }
  if (at === 'POST /crm/leads') {
    const n = count('save ' + body.phone);
    if (body.phone.endsWith('0122') || (body.phone.endsWith('0111') && n < 3)) return send(503, { error: 'try later' });
    const same = leads.find(l => l.key === req.headers['idempotency-key']);
    if (same) return send(200, same);
    const lead = { id: 'L' + (leads.length + 1), key: req.headers['idempotency-key'], ...body };
    leads.push(lead);
    return send(201, lead);
  }
  const note = url.pathname.match(/^\/crm\/leads\/(\w+)\/notes$/);
  if (note) { notes.push({ lead: note[1], ...body }); return send(201, { ok: true }); }
  if (at === 'POST /sms') { texts.push(body); return send(201, { ok: true }); }
  if (at === 'POST /alerts') { alerts.push(body); return send(201, { ok: true }); }
  if (at === 'POST /failed-leads') { failed.push(body); return send(201, { ok: true }); }
  if (at === 'GET /state') return send(200, { leads, notes, texts, alerts, failed, tries });
  send(404, { error: 'not found' });
}).listen(4010, () => console.log('mock services on 4010'));
