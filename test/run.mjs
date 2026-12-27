// Sends sample leads to the running workflow and checks what reached the CRM, the phones and the office.
import { appendFileSync } from 'node:fs';

const HOOK = process.env.HOOK || 'http://localhost:5678/webhook/lead';
const state = async () => (await fetch('http://localhost:4010/state')).json();
const wait = ms => new Promise(r => setTimeout(r, ms));
const rows = [];

async function lead(title, body, check) {
  const before = await state();
  const t = Date.now();
  const res = await fetch(HOOK, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const answer = await res.json().catch(() => ({}));
  const seconds = ((Date.now() - t) / 1000).toFixed(1);
  await wait(1500);
  const after = await state();
  const added = k => after[k].slice(before[k].length);
  const wrong = Object.entries(check({ code: res.status, answer, added, after })).filter(([, ok]) => !ok).map(([what]) => what);
  rows.push({ title, code: res.status, answer: answer.status || '-', seconds, wrong });
  console.log(wrong.length ? 'FAIL' : 'ok  ', title, res.status, JSON.stringify(answer), wrong.join('; '));
}

const base = { name: 'Dana Reed', email: 'Dana@Example.com ', zip: '30305', message: 'Need a new water heater', consent: true };

await lead('A normal quote request', { ...base, phone: '(404) 555-0142' }, r => ({
  'answers saved': r.code === 200 && r.answer.status === 'saved' && r.answer.route === 'quote',
  'one clean record': r.added('leads').length === 1 && r.added('leads')[0].phone === '+14045550142' && r.added('leads')[0].email === 'dana@example.com',
  'office told': r.added('alerts').some(a => a.to === 'office'),
  'customer texted': r.added('texts').length === 1 && r.added('texts')[0].to === '+14045550142',
}));
await lead('Same person, phone typed another way', { ...base, phone: '+1 404.555.0142', message: 'Any news?' }, r => ({
  'answers duplicate': r.code === 200 && r.answer.status === 'duplicate',
  'no second record': r.added('leads').length === 0,
  'note added': r.added('notes').length === 1,
  'nobody texted twice': r.added('texts').length === 0,
}));
await lead('Burst pipe at night', { ...base, name: 'Omar Diaz', phone: '4045550150', message: 'Burst pipe, water everywhere' }, r => ({
  'goes to emergency': r.answer.route === 'emergency',
  'on-call phone texted': r.added('texts').some(t => t.to === '+14045550100'),
  'customer texted': r.added('texts').some(t => t.to === '+14045550150'),
}));
await lead('No consent to texts', { ...base, name: 'Ann Cole', phone: '4045550151', consent: 'no' }, r => ({
  'saved': r.answer.status === 'saved',
  'no text sent': r.added('texts').length === 0,
}));
await lead('Outside the service area', { ...base, name: 'Lee Park', phone: '4045550152', zip: '98101' }, r => ({
  'marked out of area': r.answer.route === 'out_of_area',
  'office not bothered': r.added('alerts').length === 0,
}));
await lead('Phone too short, no name', { phone: '12345', zip: '30305' }, r => ({
  'rejected with reasons': r.code === 422 && r.answer.errors?.length === 2,
  'nothing saved': r.added('leads').length === 0,
}));
await lead('CRM fails twice, then works', { ...base, name: 'Mia Fox', phone: '4045550111' }, r => ({
  'saved on the third try': r.answer.status === 'saved' && r.after.tries['save +14045550111'] === 3,
  'one record': r.added('leads').length === 1,
}));
await lead('CRM is down', { ...base, name: 'Ben Hall', phone: '4045550122' }, r => ({
  'answers put aside': r.code === 202 && r.answer.status === 'put_aside',
  'lead kept': r.added('failed').length === 1 && r.added('failed')[0].phone === '+14045550122',
  'office warned': r.added('alerts').some(a => /CRM is down/.test(a.text)),
}));
await lead('A step nobody planned for breaks', { ...base, name: 'Kim Yu', phone: '4045550133' }, r => ({
  'developer gets the step name': r.added('alerts').some(a => a.to === 'developer' && /Find in CRM/.test(a.text)),
}));

const bad = rows.filter(r => r.wrong.length).length;
const table = ['| Lead | Answer | Time | Result |', '|---|---|---|---|',
  ...rows.map(r => `| ${r.title} | ${r.code} ${r.answer} | ${r.seconds} s | ${r.wrong.length ? 'FAIL: ' + r.wrong.join('; ') : 'pass'} |`)].join('\n');
console.log('\n' + table);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, table + '\n');
process.exit(bad ? 1 : 0);
