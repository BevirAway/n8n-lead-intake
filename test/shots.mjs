// Opens the editor and saves pictures of both workflows and of real runs.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const URL = 'http://localhost:5678';
const owner = { email: 'demo@example.com', firstName: 'Demo', lastName: 'Owner', password: 'Demo-' + Math.random().toString(36).slice(2) + 'A1' };
mkdirSync('pictures', { recursive: true });

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 })).newPage();
const setup = await page.request.post(URL + '/rest/owner/setup', { data: owner });
console.log('setup', setup.status());

const shot = async (path, name) => {
  await page.goto(URL + path);
  await page.waitForTimeout(6000);
  await page.keyboard.press('Escape');
  await page.keyboard.press('1');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `pictures/${name}.png` });
  console.log(name, page.url());
};
await shot('/workflow/leadIntakeDemo01', 'lead-intake');
await shot('/workflow/failedRunsDemo01', 'failed-runs');

const list = await (await page.request.get(URL + '/rest/executions?limit=50')).json();
const runs = (list.data.results || list.data).filter(r => r.workflowId === 'leadIntakeDemo01').sort((a, b) => a.id - b.id);
console.log(runs.map(r => r.id + ':' + r.status).join(' '));
for (const [i, name] of [[2, 'run-emergency'], [7, 'run-crm-down'], [8, 'run-crash']])
  if (runs[i]) await shot(`/workflow/leadIntakeDemo01/executions/${runs[i].id}`, name);
await browser.close();
