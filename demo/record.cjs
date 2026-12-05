// Records the live site in one take; each scene runs its actions while its narration plays,
// and writes public/scenes.json (start/end of each scene in the recording) for Remotion.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const U = process.env.SITE || 'https://my-chi-week.my-chi-week.workers.dev';
const P = path.join(__dirname, 'public');
const N = JSON.parse(fs.readFileSync(path.join(P, 'narration.json'), 'utf8')).filter((s) => s.audio);
const VP = { width: 1600, height: 900 };
const AREAS = ['Human-AI Interaction', 'Accessibility and Inclusive Design', 'Data Visualization and Visual Analytics'];

// Visible cursor + click ripple, injected into the demo browser only.
const CURSOR = `addEventListener('DOMContentLoaded',()=>{const c=document.createElement('div');c.style.cssText='position:fixed;z-index:2147483647;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(29,43,79,.35);border:2px solid #1d2b4f;pointer-events:none;transition:transform .12s;left:-50px;top:-50px';document.documentElement.appendChild(c);
addEventListener('mousemove',e=>{c.style.left=e.clientX+'px';c.style.top=e.clientY+'px'},true);
addEventListener('mousedown',()=>{c.style.transform='scale(.7)'},true);addEventListener('mouseup',()=>{c.style.transform='scale(1)'},true);});`;

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({ viewport: VP, recordVideo: { dir: path.join(__dirname, 'out/raw'), size: VP } });
  await ctx.addInitScript(CURSOR);
  const p = await ctx.newPage();
  const t0 = Date.now(); const now = () => (Date.now() - t0) / 1000;
  let mx = VP.width / 2, my = VP.height / 2;
  const move = async (loc) => { await loc.scrollIntoViewIfNeeded(); const r = await loc.boundingBox(); const x = r.x + r.width / 2, y = r.y + r.height / 2;
    await p.mouse.move(x, y, { steps: Math.max(12, Math.round(Math.hypot(x - mx, y - my) / 18)) }); mx = x; my = y; await p.waitForTimeout(250); };
  const click = async (loc) => { await move(loc); await p.mouse.down(); await p.waitForTimeout(90); await p.mouse.up(); await p.waitForTimeout(500); };
  const scroll = async (dy, steps = 30) => { for (let i = 0; i < steps; i++) { await p.mouse.wheel(0, dy / steps); await p.waitForTimeout(35); } await p.waitForTimeout(400); };
  const nav = (l) => p.getByRole('navigation', { name: 'Main' }).first().getByRole('button', { name: l, exact: true });
  const daySec = () => p.locator('section[aria-labelledby^=day-b]').filter({ hasText: 'Suggested for you' });

  // Fill the rest of the week in a second tab (not in the recording) while the talk page is on screen.
  const fillWeek = async () => {
    const q = await ctx.newPage(); await q.goto(U + '/?tab=deck'); await q.getByText('Suggested for you').first().waitFor();
    const days = await q.locator('.seg-fill button').count();
    for (let d = 0; d < days; d++) { await q.locator('.seg-fill button').nth(d).click(); await q.waitForTimeout(300);
      const s = q.locator('section[aria-labelledby^=day-b]'); const k = await s.count();
      for (let i = 0; i < k; i++) { const a = s.nth(i).getByRole('button', { name: /^Add/ }).first(); if (await a.count()) await a.click().catch(() => {}); } }
    await q.goto(U + '/?tab=week'); await q.locator('.mcw-picked').first().waitFor();
    for (const i of [0, 2, 3, 5, 9, 12]) { await q.locator('.mcw-picked').nth(i).click(); await q.getByLabel('I attended').first().check().catch(() => {}); await q.keyboard.press('Escape'); await q.waitForTimeout(300); }
    await q.close();
  };
  let filling;

  const acts = {
    motivation: async () => { await p.waitForTimeout(2500); await move(p.locator('.mcw-empty').nth(4)); await p.waitForTimeout(3000); await scroll(500, 60); await p.waitForTimeout(2500); await scroll(-500, 60); },
    'discover-by-research-area': async () => { await click(p.locator('.mcw-empty').nth(2)); await p.getByText('What are you into?').waitFor(); await p.waitForTimeout(2000);
      for (const a of AREAS) { await click(p.getByRole('button', { name: a })); await p.waitForTimeout(1200); }
      const kw = p.getByPlaceholder(/bias, eye tracking/); await click(kw); await kw.pressSequentially('older adults, trust', { delay: 70 }); await p.waitForTimeout(1500);
      await move(p.getByRole('link', { name: /technical report/i }).first()); },
    'suggestions-you-can-trust': async () => { await click(p.getByRole('button', { name: 'See suggestions by day' })); await p.getByText('Suggested for you').first().waitFor(); await p.waitForTimeout(2500);
      await move(daySec().first().locator('button.text-left').first()); await p.waitForTimeout(3000); await scroll(700, 80); await p.waitForTimeout(2000);
      const all = p.getByRole('button', { name: /Show all \d+ other/ }).first(); if (await all.count()) { await click(all); await p.waitForTimeout(2500); await click(p.getByRole('button', { name: /Hide all/ }).first()); } },
    'talks-not-just-sessions': async () => { const s = daySec().first();
      await click(s.getByRole('button', { name: /^Add/ }).first()); await p.waitForTimeout(1200); await click(s.getByRole('button', { name: /^Add/ }).first()); await p.waitForTimeout(2000);
      const sw = s.getByRole('button', { name: 'Swap' }).first(); if (await sw.count()) { await move(s.getByRole('button', { name: 'Keep both' }).first()); await p.waitForTimeout(1200); await click(sw); }
      filling = fillWeek(); },
    'your-week': async () => { await filling; await p.goto(U + '/?tab=week'); await p.locator('.mcw-picked').first().waitFor(); await p.waitForTimeout(800);
      await click(p.locator('.mcw-picked').nth(7)); await click(p.getByLabel('I attended').first()); await p.waitForTimeout(1200);
      await p.keyboard.press('Escape'); await p.waitForTimeout(500); if (await p.getByRole('dialog').count()) await click(p.getByRole('button', { name: /close/i }).first()); },
    'recap-card': async () => { await click(nav('Recap')); await p.getByText('Copy alt text').waitFor(); await p.waitForTimeout(2500);
      const dial = p.locator('svg').filter({ hasText: 'My CHI plan' }).first(); await move(dial); await p.waitForTimeout(3000); await scroll(250, 40); },
    rewind: async () => { await click(p.getByRole('button', { name: 'My CHI rewind' })); await p.waitForTimeout(2500); },
    'share-on-linkedin': async () => { await move(p.getByRole('button', { name: 'Save or share image' })); await p.waitForTimeout(4000);
      await click(p.getByText('Show alt text')); await scroll(350, 50); await p.waitForTimeout(2000); await move(p.getByRole('button', { name: 'Copy alt text' })); },
    privacy: async () => { await click(nav('About')); await p.waitForTimeout(2000); await move(p.getByRole('heading', { name: 'Privacy' })); },
  };

  await p.goto(U + '/?tab=week'); await p.locator('.mcw-empty').first().waitFor(); await p.waitForTimeout(800);
  const out = [];
  for (const s of N) {
    const start = now();
    try { await acts[s.id](); } catch (e) { console.log('scene', s.id, 'action failed:', e.message.split('\n')[0]); }
    const left = start + s.dur - now(); if (left > 0) await p.waitForTimeout(left * 1000);
    out.push({ id: s.id, start: +start.toFixed(3), end: +now().toFixed(3) }); console.log(s.id, (now() - start).toFixed(1), 's');
  }
  await p.waitForTimeout(500); const v = p.video(); await ctx.close(); await b.close();
  fs.copyFileSync(await v.path(), path.join(P, 'recording.webm'));
  fs.writeFileSync(path.join(P, 'scenes.json'), JSON.stringify(out, null, 1));
})();
