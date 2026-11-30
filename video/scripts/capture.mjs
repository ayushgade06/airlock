// Capture REAL footage of the live Airlock app (synthetic samples only).
//   node scripts/capture.mjs            (uses the repo's Playwright + local Chrome, like the E2E suite)
// Writes public/shots/<name>.png (1440×900 CSS px @2x = 2880×1800), capture/<name>.txt (page text, for
// fact-checking narration) and capture/rects.json (CSS-px rects of the things the film highlights).
// Also replays the real AI Logic request WITHOUT its App Check header to prove enforcement (capture/appcheck.txt).
import {chromium} from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const URL = process.env.BASE_URL ?? 'https://airlock-clinic-7f3k.web.app';
const root = path.resolve(import.meta.dirname, '..');
for (const d of ['public/shots', 'capture']) fs.mkdirSync(path.join(root, d), {recursive: true});

const browser = await chromium.launch({channel: 'chrome'});
const ctx = await browser.newContext({viewport: {width: 1440, height: 900}, deviceScaleFactor: 2, colorScheme: 'light', reducedMotion: 'reduce'});
const page = await ctx.newPage();
const rects = {};
const aiReqs = [];
page.on('request', (r) => r.url().includes('firebasevertexai') && aiReqs.push({url: r.url(), headers: r.headers(), body: r.postData() ?? ''}));

const settle = (ms = 500) => page.waitForTimeout(ms);
const shot = async (name) => {
	await settle(450);
	await page.screenshot({path: path.join(root, `public/shots/${name}.png`)});
	fs.writeFileSync(path.join(root, `capture/${name}.txt`), await page.evaluate(() => document.body.innerText));
	console.log('shot', name);
};
const box = async (shotName, key, locator) => {
	const b = await locator.first().boundingBox({timeout: 5000}).catch(() => (console.log('WARN no rect', shotName, key), null));
	(rects[shotName] ??= {})[key] = b ? [b.x, b.y, b.width, b.height].map((v) => Math.round(v)) : null;
};
// Rect of a literal text run inside a container (Range rect: exact glyph box).
const textBox = async (shotName, key, text, container = 'body', nth = 0) => {
	const r = await page.evaluate(
		({text, container, nth}) => {
			const el = document.querySelector(container);
			if (!el) return null;
			const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
			let seen = 0;
			for (let n = w.nextNode(); n; n = w.nextNode()) {
				const i = n.data.indexOf(text);
				if (i < 0) continue;
				if (seen++ < nth) continue;
				const g = document.createRange();
				g.setStart(n, i);
				g.setEnd(n, i + text.length);
				const b = g.getBoundingClientRect();
				return [b.x, b.y, b.width, b.height].map(Math.round);
			}
			return null;
		},
		{text, container, nth},
	);
	(rects[shotName] ??= {})[key] = r;
};
const select = (word) =>
	page.evaluate((w) => {
		const box = document.querySelector('[aria-label="Detected identifiers"]');
		const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
		for (let n = walker.nextNode(); n; n = walker.nextNode()) {
			const i = n.data.indexOf(w);
			if (i >= 0) {
				const r = document.createRange();
				r.setStart(n, i);
				r.setEnd(n, i + w.length);
				getSelection().removeAllRanges();
				getSelection().addRange(r);
				return true;
			}
		}
		return false;
	}, word);

// ── How it works (hook + under the hood) ────────────────────────────────────
await page.goto(URL + '/how', {waitUntil: 'load'});
await page.getByText('App Check verified').waitFor({timeout: 30000});
await shot('how');
await box('how', 'title', page.getByText('The on-device model is the bouncer, not the backup.'));
await box('how', 'airlock', page.getByText('The airlock', {exact: true}).locator('xpath=..'));
await box('how', 'table', page.locator('table'));
await page.locator('table').first().evaluate((el) => el.scrollIntoView({block: 'center'}));
await shot('how-table');
await box('how-table', 'table', page.locator('table'));
for (const [k, t] of [['rowDetect', 'Detect identifiers'], ['rowHeavy', 'Heavy task (referral, SOAP)'], ['rowLight', 'Light task (summary, med list)']])
	await box('how-table', k, page.locator('tr', {hasText: t}));

// ── Workspace: knee referral, Lite shield ───────────────────────────────────
await page.goto(URL + '/', {waitUntil: 'load'});
await page.getByText('App Check verified').waitFor({timeout: 30000});
const dismiss = page.getByRole('button', {name: 'Dismiss onboarding'});
if (await dismiss.isVisible().catch(() => false)) await dismiss.click();
await page.getByRole('button', {name: 'Knee: ortho referral'}).click();
await page.getByText(/identifier\(s\) highlighted by patterns/).waitFor();
await shot('ws1-highlights');
await box('ws1-highlights', 'sample', page.getByRole('button', {name: 'Knee: ortho referral'}));
await box('ws1-highlights', 'note', page.getByLabel('Clinical note'));
await box('ws1-highlights', 'count', page.getByText(/identifier\(s\) highlighted by patterns/));
await box('ws1-highlights', 'scan', page.getByRole('button', {name: 'Scan for identifiers'}));
await box('ws1-highlights', 'route', page.getByText('Cloud, redacted'));

await page.getByRole('button', {name: 'Scan for identifiers'}).click();
await page.getByText('What leaves this device').waitFor();
await shot('ws2-review');
await box('ws2-review', 'reviewRow', page.getByLabel('Pipeline stages').locator('li', {hasText: 'Review'}));
const ED = '[aria-label="Detected identifiers"]';
await box('ws2-review', 'editor', page.locator(ED));
await box('ws2-review', 'lite', page.getByText('Lite shield', {exact: false}));
await box('ws2-review', 'outbound', page.getByText('What leaves this device').locator('xpath=ancestor::details'));
await box('ws2-review', 'pill', page.getByText(/^\d+ identifiers$/));
await textBox('ws2-review', 'rahul', 'Rahul Deshpande', ED);
await textBox('ws2-review', 'phone', '+91 98201 44321', ED);
await textBox('ws2-review', 'kothrud', 'Kothrud', ED);

// Redact a place the patterns missed, by selection
await page.locator('#manual-type').selectOption('PLACE');
await select('Kothrud');
await shot('ws3-select');
await textBox('ws3-select', 'kothrud', 'Kothrud', ED);
await box('ws3-select', 'redactBtn', page.getByRole('button', {name: 'Redact selection'}));
await box('ws3-select', 'type', page.locator('#manual-type'));
await textBox('ws3-select', 'swiftbite', 'Swiftbite', ED);
await page.getByRole('button', {name: 'Redact selection'}).click();
await settle(300);
// the employer is identifying too, and patterns miss it: redact it the same way
await page.locator('#manual-type').selectOption('ORG');
await select('Swiftbite');
await page.getByRole('button', {name: 'Redact selection'}).click();
await settle(400);
await page.evaluate(() => getSelection().removeAllRanges());
await shot('ws3b-redacted');
await textBox('ws3b-redacted', 'kothrud', 'Kothrud', ED);
await textBox('ws3b-redacted', 'swiftbite', 'Swiftbite', ED);
await box('ws3b-redacted', 'chip', page.locator('[aria-label="Detected identifiers"]').locator('xpath=..').getByText('Kothrud', {exact: true}).last());
await page.getByRole('checkbox', {name: /I reviewed the highlighted text/}).check();
await page.getByText('What leaves this device').locator('xpath=ancestor::details').evaluate((el) => el.scrollIntoView({block: 'center'}));
await shot('ws4-outbound');
await textBox('ws4-outbound', 'kothrud', 'Kothrud', ED);
await box('ws4-outbound', 'outbound', page.getByText('What leaves this device').locator('xpath=ancestor::details'));
await box('ws4-outbound', 'pill', page.getByText(/^\d+ identifiers$/));
await box('ws4-outbound', 'check', page.getByRole('checkbox', {name: /I reviewed/}).locator('xpath=ancestor::label'));
await box('ws4-outbound', 'send', page.getByRole('button', {name: 'Send redacted text to Gemini'}));
await box('ws4-outbound', 'pre', page.getByText('What leaves this device').locator('xpath=ancestor::details').locator('pre'));

await page.getByRole('button', {name: 'Send redacted text to Gemini'}).click();
await settle(250);
await page.screenshot({path: path.join(root, 'public/shots/ws5-cloud.png')});
fs.writeFileSync(path.join(root, 'capture/ws5-cloud.txt'), await page.evaluate(() => document.body.innerText));
await box('ws5-cloud', 'stages', page.getByLabel('Pipeline stages'));
await box('ws5-cloud', 'generateRow', page.getByLabel('Pipeline stages').locator('li', {hasText: 'Generate'}));
console.log('shot ws5-cloud');

await page.getByRole('tab', {name: 'Final'}).waitFor({timeout: 90000});
await page.getByText('Ledger receipt + redacted copy saved to Firestore').waitFor({timeout: 30000}).catch(() => console.log('WARN no ledger toast'));
await page.evaluate(() => scrollTo(0, 0));
await shot('ws6-final');
await box('ws6-final', 'stages', page.getByLabel('Pipeline stages'));
await box('ws6-final', 'restored', page.locator('.restored'));
await box('ws6-final', 'generateRow', page.getByLabel('Pipeline stages').locator('li', {hasText: 'Generate'}));
await box('ws6-final', 'restoreRow', page.getByLabel('Pipeline stages').locator('li', {hasText: 'Restore names'}));
await box('ws6-final', 'output', page.locator('div.rise.flex-1'));
await page.getByRole('tab', {name: 'What the cloud saw'}).click();
await shot('ws7-cloudsaw');
await box('ws7-cloudsaw', 'panel', page.locator('div.rise.flex-1'));
await textBox('ws7-cloudsaw', 'person1', '[PERSON_1]', 'div.rise.flex-1');

// ── Egress ledger ──────────────────────────────────────────────────────────
await page.getByRole('link', {name: 'Egress ledger'}).first().click();
await page.locator('li button').first().waitFor({timeout: 20000});
await page.locator('li button').first().click();
await page.locator('li pre').first().waitFor();
await shot('ledger');
await box('ledger', 'receipt', page.locator('li').first());
await box('ledger', 'sentCard', page.getByText('Identifiers sent', {exact: true}).locator('xpath=..'));
await box('ledger', 'pill', page.locator('li button').first().getByText(/identifiers$/));
await box('ledger', 'pre', page.locator('li pre').first());
await box('ledger', 'meta', page.getByText(/Exact payload · inferenceSource/).first());

// ── Offline without Nano: blocked, input kept ──────────────────────────────
await page.getByRole('link', {name: 'Workspace'}).first().click();
await page.getByRole('button', {name: 'Ankle sprain: patient summary'}).click();
await ctx.setOffline(true);
await page.getByText('Unavailable offline').first().waitFor();
await shot('offline');
await box('offline', 'badge', page.getByText('Unavailable offline'));
await box('offline', 'pill', page.getByText('Offline', {exact: true}));
await box('offline', 'reason', page.getByText(/You are offline and the on-device model is not ready/));
await box('offline', 'note', page.getByLabel('Clinical note'));
await box('offline', 'button', page.getByRole('button', {name: /Scan for identifiers|Run on this device/}));
await ctx.setOffline(false);

// ── Eval lab: pattern baseline ─────────────────────────────────────────────
await page.getByRole('link', {name: 'Eval lab'}).first().click();
await page.getByRole('button', {name: 'Run patterns only'}).click();
await page.getByRole('row', {name: /Recall · all identifiers/}).getByText('%').first().waitFor({timeout: 30000});
await page.locator('table').first().evaluate((el) => el.scrollIntoView({block: 'center'}));
await shot('lab');
await box('lab', 'table', page.locator('table'));
await box('lab', 'nanoHead', page.locator('th').last());
await box('lab', 'nanoNote', page.getByText(/Gemini Nano is not ready/));
for (const [k, t] of [['recall', /Recall · all identifiers/], ['precision', /^Precision/], ['people', /Recall · PERSON/], ['leak', /Leak rate/]])
	await box('lab', k, page.getByRole('row', {name: t}));

fs.writeFileSync(path.join(root, 'capture/rects.json'), JSON.stringify(rects, null, 1));

// ── App Check enforcement: replay the real request with its App Check header removed ──
const req = aiReqs[0];
if (req) {
	const headers = Object.fromEntries(Object.entries(req.headers).filter(([k]) => !/appcheck/i.test(k) && !k.startsWith(':')));
	const res = await fetch(req.url, {method: 'POST', headers, body: req.body});
	const body = await res.text();
	const endpoint = req.url.replace(/\?.*$/, '').replace(/projects\/[^/]+/, 'projects/…');
	fs.writeFileSync(
		path.join(root, 'capture/appcheck.txt'),
		`captured ${new Date().toISOString()}\nPOST ${endpoint}\n(X-Firebase-AppCheck header removed)\nHTTP ${res.status}\n${body.slice(0, 400)}\n`,
	);
	console.log('appcheck replay', res.status);
	// The real outbound bodies, for the "nothing identifying on the wire" check.
	fs.writeFileSync(path.join(root, 'capture/wire.txt'), aiReqs.map((r) => r.body).join('\n---\n'));
}
await browser.close();
