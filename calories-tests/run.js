// اختبارات سعراتي: بتفتح التطبيق في Chromium حقيقي وتتأكد إن الحسابات والشاشات شغالة.
// التشغيل:  cd calories-tests && npm install && npx playwright install chromium && npm test
// كل اختبار بيبدأ من صفحة جديدة وبيانات جديدة، والساعة متثبتة على 21 ديسمبر 2026 الساعة 1:30 الضهر.
const assert = require('node:assert/strict');
const path = require('path');
const { chromium } = require('playwright');
const { start } = require('./server');

const ROOT = path.resolve(__dirname, '..', 'calories');
const NOW = '2026-12-21T13:30:00';
const PROFILE = { sex: 'm', age: 36, h: 178, w: 93, act: 1.2, def: 500, pro: 2, foods: [], ts: 1 };
const K = d => d.toISOString().slice(0, 10);
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const txt = s => s.replace(/\s+/g, ' ').trim();

let browser, server;
async function open({ ls, ui = { ob: 1 }, native, clock = true, url = 'index.html', block } = {}) {
  const srv = block ? await start(ROOT, { block }) : server;
  const p = await browser.newPage({ viewport: { width: 400, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(({ ls, ui }) => {
    if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    localStorage.clear();
    if (ls) localStorage.setItem('calories.v1', JSON.stringify(ls));
    if (ui) localStorage.setItem('calories.ui', JSON.stringify(ui));
  }, { ls, ui });
  if (native) await p.addInitScript(native);
  if (clock) await p.clock.install({ time: new Date(NOW) });
  await p.goto(srv.url + url);
  if (clock) await p.clock.runFor(1500); else await p.waitForTimeout(800);
  p.errs = errs; p.tick = async (ms = 300) => { if (clock) await p.clock.runFor(ms); else await p.waitForTimeout(ms); };
  p.done = async () => { assert.deepEqual(errs, [], 'أخطاء JavaScript في الصفحة'); await p.close(); if (block) srv.close(); };
  return p;
}
// لوحة الإضافة (من تحت): تتفتح من زرار + لو مقفولة
async function sheet(p) { await p.tick(600); if (await p.isHidden('#addSheet')) { await p.click('#fabAdd'); await p.tick(400); await p.waitForTimeout(350); } }
const items = p => p.$$eval('#dItems li', a => a.map(x => x.innerText.replace(/\s+/g, ' ').trim()));

// ===================== قاعدة الأصناف =====================
test('قاعدة الأصناف كاملة ومتطابقة (747 صنف، 22 قسم)', async () => {
  const p = await open();
  const r = await p.evaluate(() => {
    const { FOOD: F, DRINK: D, PIECE: P, CATOF: C, CATS: CA, FOODSRC } = window.__dbg();
    const h = s => { let x = 0; for (const ch of s) x = (x * 31 + ch.charCodeAt(0)) | 0; return x };
    return { food: F.length, drink: D.length, cats: new Set(CA.map(c => c.c)).size, piece: Object.keys(P).length, catof: Object.keys(C).length,
      hF: h(JSON.stringify(F)), hD: h(JSON.stringify(D)), hP: h(JSON.stringify(Object.entries(P).sort())), hC: h(JSON.stringify(Object.entries(C).sort())), src: FOODSRC };
  });
  // لو غيّرت الأصناف عن قصد، حدّث البصمات دي بعد ما تتأكد إن مفيش صنف اتمسح
  assert.deepEqual(r, { food: 669, drink: 78, cats: 22, piece: 389, catof: 747, hF: 689637097, hD: -1061481426, hP: -1360215515, hC: -1813280129, src: 'file' });
  await p.done();
});

test('لو ملف الأصناف مش موجود، النسخة اللي جوه الصفحة بتشتغل', async () => {
  const p = await open({ block: u => u.startsWith('/data/') });
  const r = await p.evaluate(() => { const d = window.__dbg(); return [d.FOOD.length + d.DRINK.length, d.FOODSRC] });
  assert.deepEqual(r, [747, 'page']);
  await p.done();
});

// ===================== التسجيل والحساب =====================
test('تسجيل أكل وشرب وحساب السعرات', async () => {
  const p = await open({ ls: { profile: PROFILE } });
  await sheet(p); await p.fill('#iName', 'فول مدمس'); await p.fill('#iAmt', '200'); await p.click('#fAdd button[type=submit]'); await p.tick();
  await sheet(p); await p.click('.seg button[data-k=drink]'); await p.fill('#iName', 'شاي بسكر'); await p.fill('#iAmt', '250'); await p.click('#fAdd button[type=submit]'); await p.tick();
  const L = await items(p);
  assert.equal(L.length, 2);
  assert.match(L[0], /فول مدمس/); assert.match(L[1], /شاي بسكر/);
  const st = await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1')));
  const day = st['d2026-12-21'];
  assert.equal(day.items.length, 2);
  const [fool, tea] = day.items;
  assert.equal(fool.unit, 'g'); assert.equal(fool.amt, 200); assert.ok(fool.kcal > 150 && fool.kcal < 300, 'سعرات الفول ' + fool.kcal);
  assert.equal(tea.unit, 'ml'); assert.equal(tea.amt, 250);
  assert.equal(txt(await p.textContent('#dIn')).replace(/\D/g, ''), String(fool.kcal + tea.kcal));
  await p.done();
});

test('معادلات الخطة: BMR × النشاط − العجز، والبروتين', async () => {
  const p = await open({ ls: { profile: { ...PROFILE, act: 1.375 } } });
  // Mifflin-St Jeor: 10×93 + 6.25×178 − 5×36 + 5 = 1867.5 × 1.375 = 2567.8 − 500 = 2068
  const out = await p.evaluate(() => document.body.innerText);
  assert.ok(out.includes('2,068') || out.includes('2068'), 'الهدف اليومي 2068 مش ظاهر');
  await p.done();
});

test('تسجيل الخطوات بعدد مش مدوّر (8432)', async () => {
  const p = await open({ ls: { profile: PROFILE } });
  await p.evaluate(() => document.getElementById('fEx').scrollIntoView());
  const n = await p.$$eval('#eChips button', a => a.findIndex(b => /خطوات اليوم/.test(b.textContent)));
  assert.ok(n >= 0, 'اختيار الخطوات مش موجود');
  await p.click('#eChips button >> nth=' + n); await p.fill('#eRows input[data-f=steps]', '8432'); await p.click('#eAdd'); await p.tick();
  const st = await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1'))['d2026-12-21'].ex);
  assert.equal(st.length, 1); assert.equal(st[0].steps, 8432);
  // أول 2500 خطوة مش بتتحسب، 100 خطوة في الدقيقة، MET المشي
  assert.ok(st[0].kcal > 100 && st[0].kcal < 250, 'سعرات الخطوات ' + st[0].kcal);
  await p.done();
});

// ===================== البحث والحصص =====================
test('البحث بيتجاهل التشكيل، و"فول" لوحدها = فول مدمس', async () => {
  const p = await open({ ls: { profile: PROFILE } });
  await sheet(p); await p.click('#iName'); await p.fill('#iName', 'فُول مُدَمَّس'); await p.tick(200);
  assert.ok(+(await p.getAttribute('#iKcal', 'placeholder')).replace(/\D/g, '') >= 0);
  await p.fill('#iName', 'فول'); await p.fill('#iAmt', '200'); await p.tick(200);
  await p.click('#fAdd button[type=submit]'); await p.tick();
  assert.match((await items(p)).pop(), /فول مدمس/);
  await sheet(p); await p.fill('#iName', 'بيضه'); await p.tick(200);
  const sug = await p.$$eval('#sug button span', a => a.map(x => x.textContent));
  assert.ok(sug.length && /بيض/.test(sug[0]), 'أول اقتراح لـ بيضه: ' + sug[0]);
  assert.ok(!sug.slice(0, 3).some(s => /رز أبيض/.test(s)), 'بيضه طلّعت رز أبيض');
  await p.done();
});

test('الحصص الجاهزة: طبق رز مرتين = 2 طبق', async () => {
  const p = await open({ ls: { profile: PROFILE } });
  await sheet(p); await p.fill('#iName', 'رز أبيض مطبوخ'); await p.dispatchEvent('#iName', 'input'); await p.tick(150);
  const ports = await p.$$eval('#iPort button', a => a.map(x => x.innerText.replace(/\s+/g, ' ')));
  assert.ok(ports.some(x => /طبق/.test(x)), 'مفيش حصة طبق: ' + ports);
  await p.click('#iPort [data-pi="0"]'); const g1 = +(await p.inputValue('#iAmt'));
  await p.click('#iPort [data-pi="0"]'); const g2 = +(await p.inputValue('#iAmt'));
  assert.equal(g2, g1 * 2);
  await p.click('#fAdd button[type=submit]'); await p.tick();
  assert.match((await items(p)).pop(), /2 طبق/);
  await p.done();
});

// ===================== أكلت ده تاني + المراجعة =====================
function history() {
  const docs = { profile: { ...PROFILE, goal: { w: 85 } }, weights: { list: [{ d: '2026-11-01', w: 96 }, { d: '2026-12-15', w: 93 }] } };
  for (let i = 1; i <= 14; i++) {
    const k = K(new Date(Date.UTC(2026, 11, 21 - i))); if (i === 3 || i === 5) continue;
    docs['d' + k] = { date: k, ex: [], base: 2201, ts: 1, items: [
      { id: 'a' + i, kind: 'food', name: 'فول بالطحينة', amt: 300, unit: 'g', kcal: 450, meal: 'b', p: 21, c: 45, f: 21 },
      { id: 'b' + i, kind: 'food', name: 'رز أبيض مطبوخ', amt: i % 2 ? 400 : 200, unit: 'g', kcal: i % 2 ? 520 : 260, meal: 'l', p: i % 2 ? 10 : 5, c: i % 2 ? 112 : 56, f: 1 },
      { id: 'c' + i, kind: 'food', name: 'عيش بلدي', amt: 90, unit: 'g', kcal: 240, meal: 'l', cnt: 1, pcl: 'رغيف', p: 8, c: 48, f: 1.5 }] };
  }
  return docs;
}

test('لوحة الإضافة: زرار الوجبة بيختارها، وبتتقفل بعد الإضافة وبزرار الرجوع', async () => {
  const p = await open({ ls: { profile: PROFILE } });
  assert.ok(await p.isHidden('#addSheet'));
  assert.equal(await p.$$eval('#dItems .meal.em', a => a.length), 4, 'الوجبات الفاضية مش ظاهرة');
  await p.click('#dItems [data-addm=d]'); await p.tick(400);
  assert.ok(await p.isVisible('#addSheet')); assert.equal(await p.inputValue('#iMeal'), 'd');
  await p.fill('#iName', 'رز أبيض مطبوخ'); await p.fill('#iAmt', '150'); await p.click('#fAdd button[type=submit]'); await p.tick(800);
  assert.ok(await p.isHidden('#addSheet'), 'اللوحة متقفلتش بعد الإضافة');
  assert.equal(await p.$$eval('#dItems .meal:not(.em)', a => a.length), 1);
  await p.click('#fabAdd'); await p.tick(400); assert.ok(await p.isVisible('#addSheet'));
  await p.goBack(); await p.tick(800); assert.ok(await p.isHidden('#addSheet'), 'زرار الرجوع مقفلش اللوحة');
  // يوم قديم مقفول: مفيش زرار +
  await p.click('#dPrev'); await p.tick(400);
  assert.ok(await p.isHidden('#fabAdd'));
  await p.done();
});

test('أيقونات الأصناف حسب القسم', async () => {
  const p = await open({ ls: { profile: PROFILE, 'd2026-12-21': { date: '2026-12-21', ex: [], base: 2201, ts: 1, items: [
    { id: 'a', kind: 'food', name: 'رز أبيض مطبوخ', amt: 200, unit: 'g', kcal: 260, meal: 'l' }, { id: 'b', kind: 'food', name: 'بيض مسلوق', amt: 100, unit: 'g', kcal: 155, meal: 'b' },
    { id: 'c', kind: 'drink', name: 'شاي بسكر', amt: 250, unit: 'ml', kcal: 60, meal: 'b' }] } } });
  const ic = await p.$$eval('#dItems li', a => a.map(x => x.querySelector('.fi').textContent + x.querySelector('.n').firstChild.textContent));
  assert.deepEqual(ic.sort(), ['☕شاي بسكر', '🍚رز أبيض مطبوخ', '🥚بيض مسلوق'].sort());
  await p.done();
});

test('أكلت ده تاني: بيضيف نفس الكمية، والرجوع بيشيله', async () => {
  const p = await open({ ls: history() });
  await sheet(p); await p.click('#againW summary'); await p.click('#againL [data-ag="0"]'); await p.tick();
  assert.equal((await items(p)).length, 1);
  await p.click('#toastU'); await p.tick();
  assert.equal((await items(p)).length, 0);
  await p.done();
});

test('المراجعة الأسبوعية والميعاد المتوقع', async () => {
  const p = await open({ ls: history() });
  await p.click('nav [data-t=rep]'); await p.click('#repSeg [data-s=rev]'); await p.tick();
  assert.ok(txt(await p.textContent('#rvMain')).length > 10);
  assert.ok(await p.isDisabled('#rvNext'));
  assert.ok(/\d/.test(await p.innerText('#rvEta')));
  await p.click('#rvPrev'); assert.ok(!(await p.isDisabled('#rvNext')));
  await p.done();
});

// ===================== أبلكيشن الأندرويد (إضافات متقلّدة) =====================
const nativeMock = cfg => {
  window.__calls = []; window.__pend = [];
  const LN = {
    checkPermissions: async () => ({ display: 'prompt' }), requestPermissions: async () => ({ display: window.__deny ? 'denied' : 'granted' }),
    getPending: async () => ({ notifications: __pend.map(n => ({ id: n.id })) }),
    cancel: async o => { __pend = __pend.filter(n => !o.notifications.some(x => x.id === n.id)) },
    schedule: async o => { __pend.push(...o.notifications) }, addListener: (e, f) => { window.__tap = f }
  };
  const BS = { isGoogleBarcodeScannerModuleAvailable: async () => ({ available: true }), installGoogleBarcodeScannerModule: async () => {}, scan: async () => ({ barcodes: [{ rawValue: window.__code }] }) };
  const H = {
    isAvailable: async () => ({ available: true, platform: 'android' }),
    checkAuthorization: async () => ({ readAuthorized: [], readDenied: ['steps', 'weight'] }),
    requestAuthorization: async o => ({ readAuthorized: o.read, readDenied: [] }),
    queryAggregated: async () => ({ samples: [{ value: 8432 }] }),
    readSamples: async () => ({ samples: [{ value: 91.4, unit: 'kilogram', startDate: '2026-12-20T07:10:00Z', endDate: '2026-12-20T07:10:00Z' }] }),
    openHealthConnectSettings: async () => {}
  };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { LocalNotifications: LN, BarcodeScanner: BS, Health: H } };
};

test('Health Connect: 8432 خطوة بتتسجل', async () => {
  const p = await open({ ls: { profile: { ...PROFILE, w: 75 } }, native: nativeMock });
  assert.ok(await p.isVisible('#hcGo'));
  await p.click('#hcGo'); await p.tick(); await p.waitForTimeout(100); await p.tick();
  assert.equal(await p.inputValue('#eRows input[data-f=steps]'), '8432');
  await p.click('#eAdd'); await p.tick();
  const ex = await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1'))['d2026-12-21'].ex);
  assert.equal(ex[0].steps, 8432); assert.equal(ex[0].kcal, 148);
  await p.done();
});

test('Health Connect: الوزن بيتحط في خانة الوزن', async () => {
  const p = await open({ ls: { profile: PROFILE }, native: nativeMock });
  await p.click('nav [data-t=me]'); await p.tick(800);
  assert.ok(await p.isVisible('#hcWt'));
  await p.click('#hcWt'); await p.tick(); await p.waitForTimeout(100); await p.tick();
  assert.equal(await p.inputValue('#pW'), '91.4');
  assert.match(await p.innerText('#hcWtMsg'), /91\.4/);
  await p.done();
});

test('التذكيرات: بتتجدول 7 أيام، وتذكير الوجبة بيتلغي لما تتسجل', async () => {
  const p = await open({ ls: { profile: PROFILE, weights: { list: [{ d: '2026-12-10', w: 93 }] } }, native: nativeMock });
  await p.click('nav [data-t=me]'); await p.tick(800);
  for (const k of ['l', 'd', 'w', 'wt']) await p.check('#rOn_' + k);
  await p.tick(1500);
  const pend = () => p.evaluate(() => __pend.map(n => ({ id: n.id, at: new Date(n.schedule.at).toISOString(), t: n.title })));
  let L = await pend();
  const today = L.filter(n => n.id < 1010);
  assert.ok(today.some(n => n.id === 1001), 'تذكير غدا النهارده مش موجود');
  assert.ok(L.some(n => n.id === 1090), 'تذكير الوزن مش موجود');
  // الساعة 1:30: مية 11 الصبح عدّت فمتتجدولش، ومية 2 الضهر لسه
  assert.ok(!today.some(n => n.id === 1003), 'تذكير مية فات معاده'); assert.ok(today.some(n => n.id === 1004), 'تذكير مية 2 الضهر ناقص');
  await p.click('nav [data-t=day]'); await p.tick(800);
  await sheet(p); await p.fill('#iName', 'رز أبيض مطبوخ'); await p.fill('#iAmt', '200'); await p.selectOption('#iMeal', 'l'); await p.click('#fAdd button[type=submit]'); await p.tick(1500);
  L = await pend();
  assert.ok(!L.some(n => n.id === 1001), 'تذكير الغدا متلغاش بعد التسجيل');
  assert.ok(L.some(n => n.id === 1011), 'تذكير غدا بكرة اتلغى غلط');
  await p.done();
});

test('الباركود: من Open Food Facts، ولو مش موجود يتكتب مرة ويتحفظ', async () => {
  const p = await open({ ls: { profile: PROFILE }, native: nativeMock });
  await p.route('https://world.openfoodfacts.org/**', r => {
    const ok = r.request().url().includes('6221000000017');
    r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(ok ? { status: 1, product: { product_name_ar: 'زبادي جهينة', brands: 'Juhayna', quantity: '105 g', nutriments: { 'energy-kcal_100g': 62, proteins_100g: 3.4, carbohydrates_100g: 4.6, fat_100g: 3.3 } } } : { status: 0 }) });
  });
  const scan = async code => { await p.evaluate(c => window.__code = c, code); await sheet(p); await p.click('#bcGo'); for (let i = 0; i < 15; i++) { await p.tick(100); await p.waitForTimeout(20); } };
  await scan('6221000000017');
  assert.equal(await p.inputValue('#iName'), 'زبادي جهينة');
  await scan('111');
  assert.ok(await p.isVisible('#bcF'));
  await p.fill('#bcN', 'بسكويت شاي'); await p.fill('#bcK', '480'); await p.selectOption('#bcU', 'g'); await p.click('#bcF button[type=submit]'); await p.tick();
  assert.equal(await p.inputValue('#iName'), 'بسكويت شاي');
  await p.fill('#iAmt', '50'); await p.click('#fAdd button[type=submit]'); await p.tick();
  assert.match((await items(p)).pop(), /بسكويت شاي.*240/);
  await scan('111');
  assert.match(await p.innerText('#bcMsg'), /من أصنافك/);
  const foods = await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1')).profile.foods);
  assert.deepEqual(foods.map(f => [f.n, f.k, f.bc]), [['زبادي جهينة', 62, '6221000000017'], ['بسكويت شاي', 480, '111']]);
  await p.done();
});

test('على الويب: الباركود وHealth Connect مستخبيين والتذكيرات مقفولة', async () => {
  const p = await open({ ls: { profile: PROFILE } });
  assert.ok(await p.isHidden('#bcW')); assert.ok(await p.isHidden('#hcGo'));
  assert.ok(await p.isDisabled('#rOn_b'));
  await p.done();
});

// ===================== أول مرة =====================
test('شاشة أول مرة: 3 أسئلة وتطلع الخطة', async () => {
  const p = await open({ ui: null });
  assert.ok(await p.isVisible('#ob'));
  await p.click('#ob [data-st="0"] [data-ob=next]');
  await p.fill('#obAge', '36'); await p.fill('#obHt', '178'); await p.fill('#obW', '93'); await p.click('#ob [data-st="1"] [data-ob=next]');
  await p.click('#obAct [data-v="1.375"]'); await p.click('#ob [data-st="2"] [data-ob=next]');
  await p.fill('#obG', '85'); await p.click('#ob [data-st="3"] [data-ob=next]'); await p.tick();
  const sum = txt(await p.innerText('#obSum'));
  assert.match(sum, /2,068 سعر في اليوم/); assert.match(sum, /2,568/); assert.match(sum, /186 جم/);
  await p.click('#ob [data-ob=done]');
  assert.ok(await p.isHidden('#ob'));
  const st = await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1')));
  assert.equal(st.profile.w, 93); assert.equal(st.profile.act, 1.375); assert.equal(st.profile.goal.w, 85);
  assert.deepEqual(st.weights.list, [{ d: '2026-12-21', w: 93 }]);
  await p.done();
});

test('شاشة أول مرة مبتظهرش لو فيه بيانات', async () => {
  const p = await open({ ui: null, ls: { profile: PROFILE } });
  assert.ok(await p.isHidden('#ob'));
  await p.done();
});

// ===================== كل الشاشات =====================
test('كل التبويبات بتفتح من غير أخطاء', async () => {
  const p = await open({ ls: history() });
  for (const t of ['day', 'disc', 'rep', 'me']) { await p.click('nav [data-t=' + t + ']'); await p.tick(); }
  for (const s of await p.$$eval('#repSeg button', a => a.map(b => b.dataset.s))) { await p.click('nav [data-t=rep]'); await p.click('#repSeg [data-s=' + s + ']'); await p.tick(); }
  for (const s of await p.$$eval('#discSeg button', a => a.map(b => b.dataset.s))) { await p.click('nav [data-t=disc]'); await p.click('#discSeg [data-s=' + s + ']'); await p.tick(); }
  await p.done();
});

(async () => {
  server = await start(ROOT); browser = await chromium.launch();
  const only = process.argv[2]; let pass = 0, fail = 0;
  for (const t of tests) {
    if (only && !t.name.includes(only)) continue;
    try { await t.fn(); pass++; console.log('✓', t.name); }
    catch (e) { fail++; console.log('✗', t.name, '\n   ', (e.message || e).split('\n').slice(0, 6).join('\n    ')); }
  }
  await browser.close(); server.close();
  console.log(`\n${pass} نجح، ${fail} فشل`); process.exit(fail ? 1 : 0);
})();
