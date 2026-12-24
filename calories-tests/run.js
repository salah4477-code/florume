// اختبارات سعراتي: بتفتح التطبيق في Chromium حقيقي وتتأكد إن الحسابات والشاشات شغالة.
// التشغيل:  cd calories-tests && npm install && npx playwright install chromium && npm test
// كل اختبار بيبدأ من صفحة جديدة وبيانات جديدة، والساعة متثبتة على 21 ديسمبر 2026 الساعة 1:30 الضهر.
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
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
    const { FOOD: F0, DRINK: D0, PIECE: P0, CATOF: C0, CATS: CA0, FOODSRC, FOODX } = window.__dbg();
    // v13: الأقسام الجديدة بتتضاف بس؛ البصمة دي للـ 747 صنف القديمة لوحدها ولازم متتغيرش
    const XN = new Set(FOODX.flatMap(c => c.x.map(x => x[0]))), XC = new Set(FOODX.map(c => c.c));
    const F = F0.filter(x => !XN.has(x[0])), D = D0.filter(x => !XN.has(x[0])), CA = CA0.filter(c => !XC.has(c.c));
    const P = Object.fromEntries(Object.entries(P0).filter(([n]) => !XN.has(n))), C = Object.fromEntries(Object.entries(C0).filter(([n]) => !XN.has(n)));
    const h = s => { let x = 0; for (const ch of s) x = (x * 31 + ch.charCodeAt(0)) | 0; return x };
    window.__x = { food: F0.length - F.length, drink: D0.length - D.length, cats: CA0.length - CA.length, gulf: CA0.find(c => c.c === 'أكل خليجي')?.x.length, intl: CA0.find(c => c.c === 'أكل عالمي')?.x.length, tail: F0.slice(0, F.length).every((x, i) => x === F[i]) };
    return { food: F.length, drink: D.length, cats: new Set(CA.map(c => c.c)).size, piece: Object.keys(P).length, catof: Object.keys(C).length,
      hF: h(JSON.stringify(F)), hD: h(JSON.stringify(D)), hP: h(JSON.stringify(Object.entries(P).sort())), hC: h(JSON.stringify(Object.entries(C).sort())), src: FOODSRC };
  });
  // لو غيّرت الأصناف عن قصد، حدّث البصمات دي بعد ما تتأكد إن مفيش صنف اتمسح
  assert.deepEqual(r, { food: 669, drink: 78, cats: 22, piece: 389, catof: 747, hF: 689637097, hD: -1061481426, hP: -1360215515, hC: -1813280129, src: 'file' });
  // الجديد: 75 أكل (24 خليجي + 51 عالمي) و5 مشروبات، في آخر القوايم بعد القديم
  assert.deepEqual(await p.evaluate(() => __x), { food: 75, drink: 5, cats: 3, gulf: 24, intl: 51, tail: true });
  await p.done();
});

test('لو ملف الأصناف مش موجود، النسخة اللي جوه الصفحة بتشتغل', async () => {
  const p = await open({ block: u => u.startsWith('/data/') });
  const r = await p.evaluate(() => { const d = window.__dbg(); return [d.FOOD.length + d.DRINK.length, d.FOODSRC] });
  assert.deepEqual(r, [747 + 80, 'page']);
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
    queryAggregated: async o => o.dataType === 'heartRate' ? ({ samples: [{ value: 72, values: { average: 72.4, min: 55, max: 140 } }] })
      : o.dataType === 'calories' ? ({ samples: [{ value: 520 }] }) : ({ samples: [{ value: 8432 }] }),
    queryWorkouts: async () => ({ workouts: [
      { workoutType: 'running', duration: 1800, startDate: '2026-12-21T07:00:00', endDate: '2026-12-21T07:30:00', platformId: 'run1', totalEnergyBurned: 330 },
      { workoutType: 'strengthTraining', duration: 3600, startDate: '2026-12-21T10:00:00', endDate: '2026-12-21T11:00:00', platformId: 'gym1' },
      { workoutType: 'walking', duration: 180, startDate: '2026-12-21T12:00:00', endDate: '2026-12-21T12:03:00', platformId: 'w1' }] }),
    readSamples: async o => o.dataType === 'sleep' ? (window.__rs = o, { samples: [
      { dataType: 'sleep', value: 60, startDate: '2026-12-19T22:00:00', endDate: '2026-12-19T23:00:00' },
      { dataType: 'sleep', value: 470, startDate: '2026-12-20T23:40:00', endDate: '2026-12-21T07:30:00', stages: [{ stage: 'light', durationMinutes: 250 }, { stage: 'deep', durationMinutes: 95 }, { stage: 'rem', durationMinutes: 85 }, { stage: 'awake', durationMinutes: 40 }] }] })
      : o.dataType === 'restingHeartRate' ? ({ samples: [{ value: 58, startDate: '2026-12-21T06:00:00' }] })
      : o.dataType === 'oxygenSaturation' ? ({ samples: [97, 95, 88].map(v => ({ value: v, startDate: '2026-12-21T03:00:00' })) })
      : o.dataType === 'bodyFat' ? ({ samples: [{ value: 22.46, startDate: '2026-12-20T07:10:00' }] })
      : ({ samples: [{ value: 91.4, unit: 'kilogram', startDate: '2026-12-20T07:10:00Z', endDate: '2026-12-20T07:10:00Z' }] }),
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

// ===================== v12: طريقة الطبخ، تصوير الأكل، المدرب =====================
test('طريقة الطبخ: فراخ مشوية فحم من غير جلد أقل سعرات وبتتسجل باسمها', async () => {
  const p = await open({ ls: { profile: PROFILE } });
  const base = await p.evaluate(() => window.__dbg().FOOD.find(x => x[0] === 'فراخ مشوية'));
  await sheet(p); await p.fill('#iName', 'فراخ مشوية'); await p.fill('#iAmt', '200'); await p.tick();
  assert.ok(await p.isVisible('#iVarW'), 'اختيارات طريقة الطبخ مش ظاهرة');
  assert.deepEqual(await p.$$eval('#iVar .vl', a => a.map(x => x.textContent)), ['القطعة', 'الجلد', 'الشوي']);
  await p.click('#iVar [data-vg=skin][data-vi="1"]'); await p.click('#iVar [data-vg=grill][data-vi="0"]'); await p.tick();
  assert.match(txt(await p.textContent('#iMac')), /فراخ مشوية \(من غير جلد، فحم\)/);
  await p.click('#fAdd button[type=submit]'); await p.tick();
  const it = (await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1'))))['d2026-12-21'].items[0];
  assert.equal(it.name, 'فراخ مشوية (من غير جلد، فحم)');
  const P = base[2] * 1.08, F = base[4] * .45 * .92, k = base[1] + 4 * (P - base[2]) + 9 * (F - base[4]);
  assert.equal(it.kcal, Math.round(k * 2)); assert.ok(it.kcal < base[1] * 2 * .85, 'السعرات مقلّتش: ' + it.kcal);
  assert.equal(it.p, +(+(P).toFixed(1) * 2).toFixed(1)); assert.ok(it.f < base[4] * 2 * .5);
  assert.match((await items(p))[0], /🍗/);
  // طعمية: إير فراير، والفول (مفيهوش دهون تقريباً) مفيهوش «دهن قليل»
  await sheet(p); await p.fill('#iName', 'طعمية'); await p.tick();
  assert.match(txt(await p.textContent('#iVar')), /إير فراير/);
  await p.fill('#iName', 'فول مدمس'); await p.tick();
  const fv = txt(await p.textContent('#iVar'));
  assert.ok(!/دهن قليل/.test(fv) && /دهن زيادة/.test(fv), fv);
  await p.fill('#iName', 'خيار'); await p.tick(); assert.ok(await p.isHidden('#iVarW'));
  await p.done();
});

test('نص فرخة = ربع صدر + ربع ورك، كل واحد بسعراته وبروتينه', async () => {
  const p = await open({ ls: { profile: PROFILE } });
  const f = await p.evaluate(() => window.__dbg().FOOD.find(x => x[0] === 'فراخ مشوية'));
  // الصدر والورك متظبطين على الفرخة المخلوطة: الصدر بروتين أعلى، الورك دهون أعلى
  const part = (P, F) => { const p = f[2] * P, fa = f[4] * F; return [f[1] + 4 * (p - f[2]) + 9 * (fa - f[4]), p] };
  const [kb, pb] = part(1.1, .87), [kl, pl] = part(.89, 1.61);
  await sheet(p); await p.fill('#iName', 'نص فرخة مشوية'); await p.focus('#iName'); await p.tick(300);
  const sg = await p.$$eval('#sug [data-ck]', a => a.map(x => x.innerText.replace(/\s+/g, ' ').trim()));
  assert.equal(sg.length, 1); assert.match(sg[0], /^نص فرخة مشوية ربع صدر \+ ربع ورك ≈ 280 جم/);
  await p.click('#sug [data-ck="0"]'); await p.tick();
  assert.equal(await p.inputValue('#iName'), 'فراخ مشوية'); assert.equal(await p.inputValue('#iAmt'), '280');
  assert.match(txt(await p.textContent('#iMac')), /نص الفرخة = ربع صدر \+ ربع ورك .*هيتسجلوا صنفين: فراخ مشوية \(صدر\) 150 جم \+ فراخ مشوية \(ورك\) 130 جم/);
  assert.ok(!(await p.$('#iVar [data-vg=part]')), 'اختيار القطعة لازم يستخبى مع نص فرخة');
  assert.match(txt(await p.textContent('#iVarH')), /فرخة مخلوطة .*مش صدور/);
  await p.click('#fAdd button[type=submit]'); await p.tick();
  let its = (await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1'))))['d2026-12-21'].items;
  assert.deepEqual(its.map(x => [x.name, x.amt, x.kcal, x.p, x.pcl]), [['فراخ مشوية (صدر)', 150, Math.round(kb * 1.5), +(+pb.toFixed(1) * 1.5).toFixed(1), 'ربع صدر'], ['فراخ مشوية (ورك)', 130, Math.round(kl * 1.3), +(+pl.toFixed(1) * 1.3).toFixed(1), 'ربع ورك']]);
  assert.ok(pb > f[2] && pl < f[2] && kl > kb, 'الصدر لازم بروتينه أعلى والورك سعراته أعلى');
  // صدور الفراخ: جملة توضح الفرق، وربع ورك من الحصص بيختار «ورك»
  await sheet(p); await p.fill('#iName', 'صدور فراخ مشوية'); await p.tick();
  assert.match(txt(await p.textContent('#iVarH')), /صدور الفراخ = لحم الصدر بس من غير جلد ولا عضم: 165 سعر و31 جم بروتين .* مقابل 190 سعر و27 جم للفرخة المخلوطة/);
  await p.fill('#iName', 'فراخ مشوية'); await p.tick(); await p.click('#iPort [data-l="ربع ورك"]'); await p.tick();
  assert.equal(await p.getAttribute('#iVar [data-vg=part][data-vi="2"]', 'aria-pressed'), 'true');
  // الكتابة بالعربي
  await p.click('#qtW summary'); await p.fill('#qtT', 'نص فرخة مشوية ورغيف عيش بلدي'); await p.click('#qtGo'); await p.tick();
  await p.click('#qtAdd'); await p.tick();
  its = (await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1'))))['d2026-12-21'].items;
  assert.deepEqual(its.slice(2).map(x => [x.name, x.amt]), [['فراخ مشوية (صدر)', 150], ['فراخ مشوية (ورك)', 130], ['عيش بلدي', 90]]);
  assert.match((await items(p))[0], /🍗/);
  await p.done();
});

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64');
test('تصوير الأكل: Gemini بمفتاحك، والأصناف المعروفة بتتحسب من القايمة', async () => {
  const p = await open({ ls: { profile: PROFILE }, ui: { ob: 1, gk: 'TESTKEY' } });
  let req = null;
  await p.route('https://generativelanguage.googleapis.com/**', async r => {
    req = { url: r.request().url(), key: r.request().headers()['x-goog-api-key'], body: JSON.parse(r.request().postData()) };
    const out = { items: [{ name: 'فول مدمس', kind: 'food', grams: 200, kcal: 999, protein_g: 1, carbs_g: 1, fat_g: 1 }, { name: 'سلطة بالرمان', kind: 'food', grams: 100, kcal: 50, protein_g: 1, carbs_g: 8, fat_g: 2 }], note: 'طبق فول وسلطة.' };
    await r.fulfill({ contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(out) }] } }] }) });
  });
  await sheet(p); await p.setInputFiles('#phF2', { name: 'a.png', mimeType: 'image/png', buffer: PNG });
  for (let i = 0; i < 20 && !(await p.$('#phAdd')); i++) { await p.tick(200); await p.waitForTimeout(100); }
  assert.ok(req, 'مفيش طلب اتبعت'); assert.equal(req.key, 'TESTKEY'); assert.match(req.url, /models\/gemini-flash-latest:generateContent$/);
  assert.equal(req.body.contents[0].parts[1].inlineData.mimeType, 'image/jpeg'); assert.ok(req.body.contents[0].parts[1].inlineData.data.length > 50);
  assert.match(req.body.contents[0].parts[0].text, /فول مدمس/);
  assert.equal(txt(await p.textContent('#phMsg')), 'طبق فول وسلطة.');
  const rows = await p.$$eval('#phR li', a => a.map(x => x.innerText.replace(/\s+/g, ' ').trim()));
  assert.equal(rows.length, 2); assert.match(rows[0], /من القايمة/); assert.match(rows[0], /220$/); assert.match(rows[1], /تقدير الذكاء الاصطناعي/);
  await p.fill('[data-pg="1"]', '150'); await p.dispatchEvent('[data-pg="1"]', 'change'); await p.tick();
  assert.match(txt(await p.$eval('#phR li:nth-child(2)', x => x.innerText)), /75$/);
  await p.click('#phAdd'); await p.tick(600);
  const its = (await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1'))))['d2026-12-21'].items;
  assert.deepEqual(its.map(x => [x.name, x.amt, x.kcal]), [['فول مدمس', 200, 220], ['سلطة بالرمان', 150, 75]]);
  assert.equal(its[1].f, 3);
  await p.done();
});

test('تصوير الأكل: من غير مفتاح بيقولك تظبطه، والمفتاح الغلط بيتقال', async () => {
  const p = await open({ ls: { profile: PROFILE } });
  await sheet(p); await p.setInputFiles('#phF2', { name: 'a.png', mimeType: 'image/png', buffer: PNG }); await p.tick();
  assert.ok(await p.$('#phSet'), 'مفيش زرار ظبّط المفتاح');
  await p.click('#phSet'); await p.tick(800);
  await p.route('https://generativelanguage.googleapis.com/**', r => r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: { status: 'INVALID_ARGUMENT', message: 'API key not valid. Please pass a valid API key.' } }) }));
  await p.fill('#gk', 'BAD'); await p.click('#gkSave'); for (let i = 0; i < 10; i++) { await p.tick(200); await p.waitForTimeout(50); }
  assert.match(txt(await p.textContent('#gkMsg')), /المفتاح مش شغال/);
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('calories.ui')).gk), undefined);
  await p.done();
});

const lastBot = p => p.$$eval('#chL .b.bot', a => a[a.length - 1].innerText.replace(/\s+/g, ' ').trim());
async function say(p, t) { await p.fill('#chT', t); await p.click('#chF button[type=submit]'); await p.tick(300); }
test('المدرب: «عندي كورة الساعة 8 بالليل ساعة ونص» بيطلّع جدول ويسجّل الماتش', async () => {
  const p = await open({ ls: { profile: PROFILE }, native: nativeMock });
  assert.match(txt(await p.textContent('#coachCard')), /عندك تمرين أو ماتش/);
  await p.click('#coachGo'); await p.tick();
  await say(p, 'عندي كورة الساعة 8 بالليل ساعة ونص');
  const b = await lastBot(p);
  assert.match(b, /الماتش الساعة 8 م لمدة 90 دقيقة/);
  const times = await p.$$eval('#chL .b.bot:last-child .ctl .ct', a => a.map(x => x.textContent));
  assert.deepEqual(times, ['5 م', '6 م', '7:10 م', '7:50 م', '8 م', '9:45 م', '10 م', '11 م']);
  assert.match(b, /هتحرق حوالي 837 سعر/);
  const ui = await p.evaluate(() => JSON.parse(localStorage.getItem('calories.ui')).coach);
  assert.deepEqual([ui.k, ui.sp, ui.min, ui.h, ui.m], ['2026-12-21', 'كورة', 90, 20, 0]);
  await p.click('#chQ [data-cq="@log"]'); await p.tick();
  const ex = (await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1'))))['d2026-12-21'].ex;
  assert.deepEqual(ex.map(x => [x.name, x.min, x.kcal]), [['كورة', 90, 837]]);
  await p.click('#chQ [data-cq="@rem"]'); await p.tick(600);
  const ids = await p.evaluate(() => __pend.map(n => n.id).sort());
  assert.deepEqual(ids, [1100, 1101, 1102, 1103, 1104, 1105, 1106, 1107]);
  await p.click('#chX'); await p.tick(400);
  assert.ok(await p.isHidden('#coachW'));
  assert.match(txt(await p.textContent('#coachSub')), /الماتش الساعة 8 م/); assert.match(txt(await p.textContent('#coachTl')), /5 م.*وجبة قبل التمرين بـ 3 ساعات.*6 م.*اشرب مية/); assert.equal(await p.$$eval('#coachTl li', a => a.length), 2);
  await p.done();
});

test('المدرب: بيسأل لو الميعاد مش واضح، وبيرد على «فاضلي كام»', async () => {
  const p = await open({ ls: { profile: PROFILE } });
  await p.click('#coachGo'); await p.tick();
  await say(p, 'عندي جيم الساعة 9');
  assert.match(await lastBot(p), /الساعة 9 الصبح ولا بالليل/);
  await p.click('#chQ [data-cq="9 بالليل"]'); await p.tick();
  assert.match(await lastBot(p), /الجيم الساعة 9 م لمدة 60 دقيقة \(المدة المعتادة/);
  // تعديل نفس التمرين من غير ما يبدأ من الأول
  await say(p, 'لا ساعتين');
  assert.match(await lastBot(p), /الجيم الساعة 9 م لمدة 120 دقيقة\./);
  await say(p, 'كلام ملوش علاقة');
  assert.match(await lastBot(p), /مفهمتش/);
  await say(p, 'كورة الساعة 7 الصبح');
  assert.match(await lastBot(p), /الماتش بكرة الساعة 7 ص لمدة 90 دقيقة/);
  assert.ok(!/وجبة قبل التمرين بـ 3/.test(await lastBot(p)), 'الصبح بدري مفيش وجبة كبيرة قبلها');
  await say(p, 'فاضلي كام النهارده؟');
  assert.match(await lastBot(p), /فاضلك النهارده \d/);
  await say(p, 'كمان 30 دقيقة عندي جري');
  assert.match(await lastBot(p), /جري الساعة 2 م لمدة 40 دقيقة/);
  await p.done();
});

// ===================== v13 =====================
test('حماية البيانات: نسخة كاملة قبل الترقية، ومرة واحدة بس، والاسترجاع بيرجّع اللي اتغير', async () => {
  const seed = { profile: PROFILE, weights: { list: [{ d: '2026-12-01', w: '94.5' }] }, 'd2026-12-20': { date: '2026-12-20', items: [{ id: 'a', kind: 'food', name: 'فول مدمس', amt: 200, unit: 'g', kcal: 220, meal: 'b' }], ex: [], base: 2200 } };
  const p = await open({ ls: seed });
  const st = await p.evaluate(() => ({ sch: localStorage.getItem('calories.schema'), b: JSON.parse(localStorage.getItem('calories.baks')), d: JSON.parse(localStorage.getItem('calories.v1')) }));
  assert.equal(st.sch, '2'); assert.equal(st.b.length, 1); assert.equal(st.b[0].why, 'قبل تحديث البيانات');
  assert.deepEqual(JSON.parse(st.b[0].data), seed, 'النسخة لازم تكون البيانات زي ما كانت بالظبط');
  assert.equal(st.d.weights.list[0].w, 94.5); assert.equal(st.d['d2026-12-20'].items[0].kcal, 220);
  await p.reload(); await p.tick(1500);
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('calories.baks')).length), 1, 'الترقية اتعملت مرتين');
  // امسح صنف من اليوم ده وبعدين استرجع النسخة
  await p.evaluate(() => { const D = JSON.parse(localStorage.getItem('calories.v1')); D['d2026-12-20'].items = []; localStorage.setItem('calories.v1', JSON.stringify(D)) });
  await p.reload(); await p.tick(1500);
  await p.click('nav [data-t=me]'); await p.tick(500);
  await p.click('#bkL [data-bk="0"]'); await p.click('#bkL [data-bk="0"]'); await p.tick(500);
  const d = await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1')));
  assert.equal(d['d2026-12-20'].items.length, 1); assert.equal(d['d2026-12-20'].items[0].name, 'فول مدمس');
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('calories.baks'))[0].why), 'قبل الاسترجاع');
  await p.done();
});

function smartData(intake = 2000) {
  const ls = { profile: { ...PROFILE }, weights: { list: [] } };
  for (let i = 28; i >= 0; i--) {
    const d = new Date(Date.UTC(2026, 11, 21 - i)), k = K(d);
    ls.weights.list.push({ d: k, w: +(93 + 1.2 * i / 28 + [0.3, -0.2, 0.1, -0.3, 0.2, 0, -0.1][i % 7]).toFixed(1) });
    if (i > 0) ls['d' + k] = { date: k, items: [{ id: 'x' + i, kind: 'food', name: 'رز', amt: 100, unit: 'g', kcal: intake + (i % 3 - 1) * 100, meal: 'l' }], ex: [], base: 2200 };
  }
  ls.profile.w = 93; return ls;
}
test('الهدف الذكي: الحرق الفعلي من الأكل والوزن، والاقتراح مبيتطبقش غير بموافقتك', async () => {
  const p = await open({ ls: smartData() });
  const E = await p.evaluate(() => smartEst());
  // أكل 2000 ووزن متوسط بينزل ≈ 0.3 كجم/أسبوع ⇒ حرق أعلى من الأكل
  assert.equal(E.nl, 21); assert.equal(E.wn, 21); assert.equal(E.conf, 1); assert.equal(E.avgIn, 2000);
  assert.ok(E.dT < -0.5 && E.dT > -1.5, 'تغيّر الوزن المتوسط ' + E.dT);
  assert.equal(E.est, Math.round(2000 - E.dT * 7700 / 21));
  const before = await p.evaluate(() => plan(null).T);
  assert.ok(await p.isVisible('#ciCard'), 'كارت المراجعة مش ظاهر');
  assert.match(txt(await p.textContent('#ciCard')), new RegExp('حرقك الفعلي' + E.est.toLocaleString('en-US')));
  // لسه متطبقش: الهدف زي ما هو
  assert.equal(await p.evaluate(() => __dbg().prof().smart), undefined);
  await p.click('#ciOk'); await p.tick();
  const sm = await p.evaluate(() => __dbg().prof().smart);
  assert.equal(sm.base, E.est); assert.equal(sm.at, '2026-12-21');
  assert.equal(await p.evaluate(() => plan(null).T), Math.max(1500, E.est - 500)); assert.notEqual(before, E.est - 500);
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1'))['d2026-12-20'].base), 2200, 'الأيام اللي فاتت لازم متتغيرش');
  assert.ok(await p.isHidden('#ciCard'));
  // صفحة الحرق والرجوع للمعادلة
  await p.click('nav [data-t=rep]'); await p.click('#repSeg [data-s=xp]'); await p.tick(500);
  assert.equal(txt(await p.textContent('#xpEst')), E.est.toLocaleString('en-US'));
  assert.equal(await p.$$eval('#xpWt circle', a => a.length) > 20, true);
  await p.click('#xpOff'); await p.tick();
  assert.equal(await p.evaluate(() => __dbg().prof().smart), undefined); assert.equal(await p.evaluate(() => plan(null).T), before);
  await p.fill('#xpW', '92.6'); await p.click('#xpWF button'); await p.tick();
  assert.equal(await p.evaluate(() => trendSeries().slice(-1)[0].w), 92.6);
  await p.done();
});

test('الهدف الذكي: من غير بيانات كفاية مفيش اقتراح، والتطبيق التلقائي لو مفعّل', async () => {
  let p = await open({ ls: { profile: PROFILE, weights: { list: [{ d: '2026-12-20', w: 93 }] } } });
  assert.ok(await p.isHidden('#ciCard')); assert.equal(await p.evaluate(() => ciRec().ok), false);
  await p.done();
  p = await open({ ls: (() => { const d = smartData(); d.profile.smart = { base: 2100, at: '2026-12-10', chk: '2026-12-10' }; return d })(), ui: { ob: 1, smartAuto: true } });
  const sm = await p.evaluate(() => __dbg().prof().smart);
  assert.equal(sm.chk, '2026-12-21'); assert.notEqual(sm.base, 2100);
  assert.match(txt(await p.textContent('#toastT')), /الهدف الذكي اتحدّث لوحده/);
  await p.done();
});

test('قياسات الجسم: نسبة الدهون بالبحرية، الكتلة الصافية، تنبيه الـ Recomp، والمسح بتراجع', async () => {
  const ls = smartData(); ls.weights.list = [{ d: '2026-11-23', w: 90 }, { d: '2026-12-21', w: 90.2 }];
  ls.body = { list: [{ d: '2026-11-23', waist: 96, neck: 40 }] };
  const p = await open({ ls });
  // رجل 178 سم، وسط 96 ورقبة 40 ⇒ 495/(1.0324−0.19077·log10(56)+0.15456·log10(178))−450
  const exp = +(495 / (1.0324 - .19077 * Math.log10(56) + .15456 * Math.log10(178)) - 450).toFixed(1);
  assert.equal(await p.evaluate(() => navyBF({ waist: 96, neck: 40 })), exp);
  assert.equal(await p.evaluate(() => navyBF({ waist: 90, neck: 34, hip: 100 }, { sex: 'f', h: 165 })), +(495 / (1.29579 - .35004 * Math.log10(156) + .221 * Math.log10(165)) - 450).toFixed(1));
  assert.equal(await p.evaluate(() => navyBF({ waist: 30, neck: 40 })), null);
  await p.click('nav [data-t=me]'); await p.tick(500);
  assert.ok(await p.isHidden('#bdHipW'), 'الأرداف للستات بس');
  await p.click('#bodyBox summary'); await p.fill('#bd_waist', '93'); await p.fill('#bd_neck', '40'); await p.click('#fBody button[type=submit]'); await p.tick();
  const B = await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1')).body.list);
  assert.equal(B.length, 2); assert.deepEqual(B[1], { d: '2026-12-21', waist: 93, neck: 40 });
  const t = txt(await p.textContent('#bdOut'));
  assert.match(t, /وسطك نزل 3 سم/); assert.match(t, /Recomp/); assert.match(t, /بالبحرية الأمريكية/);
  assert.ok(await p.$$eval('#bdCh1 circle', a => a.length) >= 2);
  // قياس غلط
  await p.fill('#bd_waist', '5'); await p.click('#fBody button[type=submit]'); await p.tick();
  assert.equal(await p.getAttribute('#bd_waist', 'aria-invalid'), 'true');
  await p.click('#bdL [data-bdx="2026-12-21"]'); await p.click('#bdL [data-bdx="2026-12-21"]'); await p.tick();
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1')).body.list.length), 1);
  await p.click('#toastU'); await p.tick();
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1')).body.list.length), 2);
  // نوع الهدف بيغيّر العجز والبروتين بس
  await p.click('#gMode [data-mode=recomp]'); await p.tick();
  let pr = await p.evaluate(() => __dbg().prof()); assert.equal(pr.mode, 'recomp'); assert.equal(pr.def, 200); assert.equal(pr.pro, 2.2);
  assert.equal(await p.evaluate(() => plan(null).T), await p.evaluate(() => Math.max(1500, smartEst().formula - 200)));
  await p.click('#toastU'); await p.tick(); pr = await p.evaluate(() => __dbg().prof()); assert.equal(pr.def, 500); assert.equal(pr.mode, undefined);
  await p.done();
});

test('صور التقدّم: بتتحفظ برّه localStorage، والمقارنة بين صورتين', async () => {
  const p = await open({ ls: { profile: PROFILE, weights: { list: [{ d: '2026-11-01', w: 95 }, { d: '2026-12-21', w: 92 }] } } });
  await p.click('nav [data-t=me]'); await p.tick(500);
  const png = PNG;
  for (const d of ['2026-11-01', '2026-12-21']) {
    await p.evaluate(d => { const t = new Date(d + 'T10:00:00'); window.__fake = t }, d);
    await p.setInputFiles('#prF2', { name: 'a.png', mimeType: 'image/png', buffer: png });
    await p.waitForTimeout(400); await p.tick(400);
  }
  const ph = await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1')).body.ph);
  assert.equal(ph.length, 2); assert.equal(ph[0].pose, 'f'); assert.ok(!JSON.stringify(ph).includes('base64'), 'الصورة نفسها مش لازم تبقى في localStorage');
  const stored = await p.evaluate(id => new Promise(ok => { const r = indexedDB.open('soraaty', 1); r.onsuccess = () => { const q = r.result.transaction('ph').objectStore('ph').get(id); q.onsuccess = () => ok(q.result) } }), ph[0].id);
  assert.match(stored, /^data:image\/jpeg;base64,/);
  await p.click('#prG [data-ph="' + ph[0].id + '"]'); await p.click('#prG [data-ph="' + ph[1].id + '"]'); await p.waitForTimeout(300); await p.tick();
  assert.equal(await p.$$eval('#prCmp figure', a => a.length), 2);
  assert.ok(await p.$$eval('#prCmp img', a => a.every(i => i.src.startsWith('data:image/jpeg'))));
  await p.click('#prPose [data-pose=s]'); await p.tick();
  assert.match(txt(await p.textContent('#prG')), /لسه مفيش صور جنب/);
  await p.done();
});

test('تمرين الحديد: روتين، مجموعات، راحة، رقم قياسي، وتسجيل الحرق في اليوم', async () => {
  const ls = { profile: PROFILE, train: { log: [{ id: 'g0', d: '2026-12-18', start: +new Date('2026-12-18T18:00:00'), end: +new Date('2026-12-18T19:00:00'), name: 'دفع', ex: [{ k: 'bench', sets: [{ w: 60, r: 8 }, { w: 60, r: 7 }] }] }] } };
  const p = await open({ ls });
  await p.click('nav [data-t=disc]'); await p.click('#discSeg [data-s=gym]'); await p.tick(500);
  assert.match(txt(await p.textContent('#gymPR')), /بنش بريس بالبار60 كجم × 8/);
  await p.click('#gymRt [data-rt=b0]'); await p.tick(500);
  assert.ok(await p.isVisible('#gymNow'));
  // المرة اللي فاتت ظاهرة، والخانات فاضية بالـ placeholder
  assert.equal(await p.textContent('#gymEx [data-i="0"] tbody tr:first-child td.pv'), '60×8');
  assert.equal(await p.getAttribute('#gymEx [data-i="0"] [data-f=w][data-j="0"]', 'placeholder'), '60');
  // ✓ من غير ما يكتب: بياخد أرقام المرة اللي فاتت
  await p.click('#gymEx [data-i="0"] [data-ok="0"]'); await p.tick();
  assert.ok(await p.isVisible('#restBar')); assert.equal(await p.textContent('#restT'), '1:30');
  await p.tick(30000); assert.equal(await p.textContent('#restT'), '1:00');
  await p.click('#restBar [data-rs="x"]'); assert.ok(await p.isHidden('#restBar'));
  // رقم قياسي: 62.5×8 > 60×8
  await p.fill('#gymEx [data-i="0"] [data-f=w][data-j="1"]', '62.5'); await p.fill('#gymEx [data-i="0"] [data-f=r][data-j="1"]', '8');
  await p.click('#gymEx [data-i="0"] [data-ok="1"]'); await p.tick();
  assert.match(txt(await p.textContent('#toastT')), /رقم قياسي جديد في بنش بريس بالبار: \u206662.5×8\u2069/);
  // من غير عدّات وأرقام سابقة ⇒ خطأ
  await p.fill('#gymEx [data-i="1"] [data-f=w][data-j="0"]', '20'); await p.click('#gymEx [data-i="1"] [data-ok="0"]'); await p.tick();
  assert.equal(await p.getAttribute('#gymEx [data-i="1"] [data-f=r][data-j="0"]', 'aria-invalid'), 'true');
  // ضيف تمرين من البحث
  await p.click('#gymAdd'); await p.fill('#gpQ', 'عقلة'); await p.tick(400); await p.click('#gpL [data-gk=pullup]'); await p.tick();
  assert.match(txt(await p.textContent('#gymEx')), /عقلة/);
  await p.fill('#gymEx [data-i="5"] [data-f=r][data-j="0"]', '10'); await p.click('#gymEx [data-i="5"] [data-ok="0"]'); await p.tick();
  // التمرين بيكمّل بعد ما تقفل وتفتح التطبيق
  await p.tick(45 * 60000); await p.reload(); await p.tick(1500);
  await p.click('nav [data-t=day]'); await p.tick();
  assert.ok(await p.isVisible('#gymBar')); assert.match(txt(await p.textContent('#gymBar')), /تمرين شغال: دفع: صدر وكتف وتراي/);
  await p.click('#gymBar'); await p.tick(400);
  await p.click('#gymEnd'); await p.tick(500);
  const D = await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1')));
  const L = D.train.log; assert.equal(L.length, 2); assert.equal(D.train.cur, null);
  assert.deepEqual(L[1].ex, [{ k: 'bench', sets: [{ w: 60, r: 8 }, { w: 62.5, r: 8 }] }, { k: 'pullup', sets: [{ w: 0, r: 10 }] }]);
  const ex = D['d2026-12-21'].ex.find(x => x.gym === L[1].id), min = Math.round((L[1].end - L[1].start) / 60000);
  assert.ok(min >= 45 && min <= 47, 'المدة ' + min); assert.equal(ex.min, min); assert.equal(ex.kcal, Math.round(4 * 93 * min / 60));
  assert.match(txt(await p.textContent('#gymH')), /3 مجموعة · 980 كجم/);
  // مسح تمرين من السجل بيشيله من رياضة اليوم، والتراجع بيرجّعه
  await p.click('#gymH [data-ghx="' + L[1].id + '"]'); await p.click('#gymH [data-ghx="' + L[1].id + '"]'); await p.tick();
  let d2 = await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1')));
  assert.equal(d2.train.log.length, 1); assert.equal(d2['d2026-12-21'].ex.length, 0);
  await p.click('#toastU'); await p.tick(); d2 = await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1')));
  assert.equal(d2.train.log.length, 2); assert.equal(d2['d2026-12-21'].ex.length, 1);
  await p.done();
});

test('تمرين الحديد: احفظ روتين، والإلغاء بيحتاج تأكيد', async () => {
  const p = await open({ ls: { profile: PROFILE } });
  await p.click('nav [data-t=disc]'); await p.click('#discSeg [data-s=gym]'); await p.tick(500);
  await p.click('#gymEmpty'); await p.tick();
  await p.click('#gymAdd'); await p.click('#gpM [data-m=رجل]'); await p.tick(); await p.click('#gpL [data-gk=squat]'); await p.tick();
  await p.fill('#gymName', 'رجلي'); await p.dispatchEvent('#gymName', 'change');
  await p.click('#gymSaveRt'); await p.tick();
  assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1')).train.rt), [{ n: 'رجلي', ex: ['squat'] }]);
  await p.click('#gymEnd'); await p.tick(); assert.match(txt(await p.textContent('#toastT')), /علّم ✓/);
  await p.click('#gymX'); await p.tick(); assert.ok(await p.isVisible('#gymNow'), 'أول دوسة متلغيش');
  await p.click('#gymX'); await p.tick(); assert.ok(await p.isVisible('#gymIdle'));
  assert.match(txt(await p.textContent('#gymRt')), /^رجلي/);
  await p.done();
});

test('النوم والراحة: تسجيل بإيدك، الجودة، يوم راحة، ومتوسط الأسبوع', async () => {
  const ls = { profile: PROFILE };
  for (let i = 1; i <= 6; i++) { const k = K(new Date(Date.UTC(2026, 11, 21 - i))); ls['d' + k] = { date: k, items: [], ex: [{ id: 'e' + i, name: 'جري', min: 40, kcal: 400 }], sl: { min: 360, src: 'm' } } }
  const p = await open({ ls });
  assert.ok(await p.isHidden('#hcSlW'), 'زرار Health Connect للأندرويد بس');
  await p.fill('#slH', '7'); await p.fill('#slM', '30'); await p.click('#slSv'); await p.tick();
  let d = await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1'))['d2026-12-21']);
  assert.deepEqual(d.sl, { min: 450, src: 'm' });
  await p.click('#slQ [data-q="4"]'); await p.tick();
  d = await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1'))['d2026-12-21']); assert.equal(d.sl.q, 4);
  assert.equal(await p.$$eval('#slQ [aria-pressed=true]', a => a.length), 4);
  const t = txt(await p.textContent('#slOut'));
  assert.match(t, /نمت 7 س و30 د/); assert.match(t, /متوسط آخر 7 ليالي: 6 س و13 د/); assert.match(t, /أقل من 7 ساعات/);
  assert.match(t, /اتمرنت 6 أيام ورا بعض/);
  await p.click('#slRest'); await p.tick();
  d = await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1'))['d2026-12-21']); assert.equal(d.rest, true);
  assert.match(txt(await p.textContent('#slOut')), /يوم الراحة/);
  await p.fill('#slH', '20'); await p.fill('#slM', ''); await p.click('#slSv'); await p.tick();
  assert.equal(await p.getAttribute('#slH', 'aria-invalid'), 'true');
  await p.done();
});

test('النوم من Health Connect: النوم الفعلي من المراحل من غير الصحيان', async () => {
  const p = await open({ ls: { profile: PROFILE }, native: nativeMock });
  assert.ok(await p.isVisible('#hcSl'));
  await p.click('#hcSl'); await p.tick(); await p.waitForTimeout(100); await p.tick();
  const sl = await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1'))['d2026-12-21'].sl);
  // الجلسة اللي خلصت 19 ديسمبر برّه الليلة؛ والصحيان (40 د) مش محسوب
  assert.equal(sl.min, 430); assert.equal(sl.deep, 95); assert.equal(sl.rem, 85); assert.equal(sl.src, 'hc');
  assert.match(txt(await p.textContent('#hcSlMsg')), /اتسجل: 7 س و10 د نوم/);
  assert.equal(await p.evaluate(() => __rs.dataType), 'sleep');
  await p.done();
});

test('زامن مع الساعة: كل البيانات بزرار واحد، من غير تكرار ولا حساب مرتين', async () => {
  const gym = { log: [{ id: 'g1', d: '2026-12-21', start: +new Date('2026-12-21T10:05:00'), end: +new Date('2026-12-21T11:00:00'), name: 'دفع', ex: [] }], rt: [] };
  const p = await open({ ls: { profile: { ...PROFILE, w: 80 }, train: gym }, native: nativeMock });
  assert.ok(await p.isVisible('#wSync'));
  const sync = async () => { await p.click('#wSync'); await p.tick(); await p.waitForTimeout(150); await p.tick(); };
  await sync();
  const D = async () => (await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1'))))['d2026-12-21'];
  let d = await D();
  // الجري: (9.8-1)×80×30/60 = 352، والحديد متسجل من صفحة الحديد فمتكررش، والمشي 3 دقايق اتساب
  const run = d.ex.filter(e => e.hc === 'hc:run1'); assert.equal(run.length, 1); assert.equal(run[0].kcal, 352); assert.equal(run[0].min, 30);
  assert.ok(!d.ex.some(e => e.hc === 'hc:gym1' || e.hc === 'hc:w1'));
  // الخطوات: 8432 − خطوات الجري (160×30) = 3632، ناقص 2500 أساسي = 1132 خطوة ≈ 11.32 د × 2 MET × 80 /60 = 30
  const st = d.ex.find(e => e.hc === 'steps'); assert.equal(st.steps, 8432); assert.equal(st.kcal, 30); assert.equal(st.stx, 4800);
  assert.equal(d.sl.min, 430);
  assert.deepEqual({ hr: d.watch.hr, hrMin: d.watch.hrMin, hrMax: d.watch.hrMax, rhr: d.watch.rhr, act: d.watch.act, spo2: d.watch.spo2, spo2Min: d.watch.spo2Min }, { hr: 72, hrMin: 55, hrMax: 140, rhr: 58, act: 520, spo2: 93, spo2Min: 88 });
  const all = await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1')));
  assert.equal(all.body.list.find(x => x.d === '2026-12-20').bf, 22.5);
  assert.ok(all.weights.list.some(x => x.d === '2026-12-21' && x.w === 91.4));
  const t = txt(await p.textContent('#watchBox'));
  assert.match(t, /اتزامن: 1 تمرين، 8,432 خطوة، نوم 7 س و10 د، النبض، نبض الراحة، السعرات النشطة، الأكسجين، الوزن 91\.4 كجم، الدهون \u206622\.5%\u2069\./);
  assert.match(t, /نبض الراحة58/); assert.match(t, /الأكسجين\u206693%\u2069أقل قراية \u206688%\u2069/); assert.match(t, /الأكسجين نزل لـ\u206688%\u2069/); assert.match(t, /متوسط النبض72أقل 55 · أعلى 140/);
  // مزامنة تانية: مفيش تكرار
  await sync(); d = await D();
  assert.equal(d.ex.filter(e => e.hc === 'hc:run1').length, 1); assert.equal(d.ex.filter(e => e.hc === 'steps').length, 1);
  // مسحت الجري: ميرجعش في المزامنة الجاية
  const id = d.ex.find(e => e.hc === 'hc:run1').id;
  await p.click('#dEx [data-dex="' + id + '"]'); await p.click('#dEx [data-dex="' + id + '"]'); await p.tick();
  await sync(); d = await D();
  assert.ok(!d.ex.some(e => e.hc === 'hc:run1')); assert.deepEqual(d.wskip, ['hc:run1']);
  await p.done();
});

test('زامن مع الساعة: نبض الراحة أعلى من المعتاد بيطلّع تنبيه، واليوم المقفول ميتزامنش', async () => {
  const ls = { profile: { ...PROFILE, w: 80 } };
  for (let i = 1; i <= 7; i++) { const k = '2026-12-' + String(21 - i).padStart(2, '0'); ls['d' + k] = { date: k, items: [], ex: [], base: 2000, watch: { rhr: 52 } }; }
  const p = await open({ ls, native: nativeMock });
  await p.click('#wSync'); await p.tick(); await p.waitForTimeout(150); await p.tick();
  assert.match(txt(await p.textContent('#wNote')), /نبض الراحة أعلى من متوسطك \(52\) بـ6/);
  await p.click('#dPrev'); await p.tick();
  await p.click('#wSync'); await p.tick();
  assert.match(txt(await p.textContent('#wMsg')), /اليوم ده مقفول/);
  await p.done();
});

test('زامن مع الساعة: الخطوات اللي كتبتها بإيدك متتمسحش', async () => {
  const p = await open({ ls: { profile: { ...PROFILE, w: 80 }, 'd2026-12-21': { date: '2026-12-21', items: [], ex: [{ id: 'm1', name: 'خطوات اليوم كله (من العداد)', steps: 11000, min: 85, kcal: 227 }], base: 2000 } }, native: nativeMock });
  await p.click('#wSync'); await p.tick(); await p.waitForTimeout(150); await p.tick();
  const ex = (await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1'))))['d2026-12-21'].ex.filter(e => e.name === 'خطوات اليوم كله (من العداد)');
  assert.equal(ex.length, 1); assert.equal(ex[0].steps, 11000); assert.equal(ex[0].kcal, 227);
  assert.match(txt(await p.textContent('#wMsg')), /خطواتك المكتوبة بإيدك \(11,000\) سبتها زي ما هي/);
  await p.done();
});

const IT = (name, amt, kcal, meal) => ({ id: 'i' + Math.random().toString(36).slice(2, 8), kind: 'food', name, amt, unit: 'g', kcal, meal });
test('وجبتك الجاية: حبس مية من ملح امبارح، اقتراح الغدا بكميات، و«أكلتها» بتسجّل', async () => {
  const ls = { profile: { ...PROFILE, w: 90 },
    'd2026-12-20': { date: '2026-12-20', base: 2200, ex: [], items: [IT('مخلل مشكل', 100, 20, 'l'), IT('جبنة رومي قديمة', 60, 240, 'b'), IT('لانشون بقري', 60, 156, 'd')] },
    'd2026-12-21': { date: '2026-12-21', base: 2200, ex: [], items: [IT('فول مدمس', 200, 220, 'b'), IT('عيش بلدي', 90, 240, 'b')] } };
  const p = await open({ ls });
  const t = txt(await p.textContent('#mealBox'));
  assert.match(t, /الوجبة الجاية: غدا/);
  assert.match(t, /حبس مية/); assert.match(t, /أكل امبارح فيه ملح عالي \(مخلل مشكل، جبنة رومي قديمة، لانشون بقري\)/);
  assert.match(t, /بوتاسيوم \(موز، بطاطس مسلوقة، خيار، زبادي\)/);
  assert.match(t, /متاكلش: المخلل والجبنة الرومي/);
  const D = await p.evaluate(() => { const D = mcData(); return { budget: D.budget, R: D.R, pT: D.pT, retain: D.retain, n: mcCombos(D).length, C: mcCombos(D).map(o => ({ k: o.k, names: o.L.map(x => x.name) })) }; });
  assert.equal(D.retain, true); assert.equal(D.n, 2);
  // كل اقتراح في حدود ميزانية الوجبة، وفيه مصدر بروتين وموز (بوتاسيوم)، ومفيش أكل مالح
  for (const o of D.C) { assert.ok(o.k <= D.budget * 1.1 + 5, JSON.stringify(o) + ' > ' + D.budget); assert.ok(o.names.some(n => /موز|خيار|طماطم|سبانخ/.test(n)), 'مفيش أكل بيطلّع المية'); assert.ok(!o.names.some(n => /مخلل|رومي|لانشون/.test(n))); }
  const n0 = (await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1'))))['d2026-12-21'].items.length;
  await p.click('#mcOpt [data-mc="0"]'); await p.tick();
  const its = (await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1'))))['d2026-12-21'].items;
  assert.equal(its.length, n0 + D.C[0].names.length); assert.ok(its.slice(n0).every(x => x.meal === 'l' && x.kcal > 0 && x.p != null));
  assert.match(txt(await p.textContent('#mealBox')), /الوجبة الجاية: عشا/);
  await p.done();
});

test('وجبتك الجاية: عديت الهدف، سكريات، نوم قليل، وبعد التمرين', async () => {
  const end = +new Date('2026-12-21T12:30:00');
  const ls = { profile: { ...PROFILE, w: 90 }, train: { log: [{ id: 'g1', d: '2026-12-21', start: end - 36e5, end, name: 'رجل', ex: [] }], rt: [] },
    'd2026-12-21': { date: '2026-12-21', base: 2200, ex: [], sl: { min: 300, src: 'm' }, items: [IT('كنافة', 300, 1200, 'b'), IT('بيتزا مارجريتا', 600, 1500, 'l'), IT('مشروب غازي برتقال', 330, 160, 's')] } };
  const p = await open({ ls });
  const t = txt(await p.textContent('#mealBox'));
  assert.match(t, /عديت هدفك/); assert.match(t, /أكلت سكريات/); assert.match(t, /نمت 5 س بس/); assert.match(t, /بعد التمرين/); assert.match(t, /خلصت تمرين «رجل»/);
  assert.match(t, /متاكلش:.*أي حاجة فيها رز أو عيش أو حلو باقي النهارده/);
  assert.equal(await p.$$eval('#mcOpt [data-mc]', a => a.length), 0);
  // اليوم اللي فات: الكارت مش ظاهر
  await p.click('#dPrev'); await p.tick();
  assert.equal(await p.evaluate(() => { const b = document.getElementById('mealBox'); return [b.hidden, getComputedStyle(b).display, document.querySelector('#dDate,.dnav h2,#dTitle')?.textContent?.trim()?.slice(0,30)].join() }), 'true,none,الأحد 20 ديسمبر 2026');
  assert.match(txt(await p.textContent('#sleepBox')), /./); assert.equal(await p.inputValue('#slH'), '');
  await p.done();
});

test('وجبتك الجاية: الويدجت بيوصله ملخص اليوم، وتذكير المزامنة بيتجدول', async () => {
  const ls = { profile: { ...PROFILE, w: 90 }, 'd2026-12-21': { date: '2026-12-21', base: 2200, ex: [], water: 1500, items: [IT('فول مدمس', 200, 220, 'b')] } };
  const p = await open({ ls, native: '(' + nativeMock + ')(); window.Capacitor.Plugins.WidgetBridge = { update: async o => { (window.__wb = window.__wb || []).push(JSON.parse(o.data)) } };' });
  await p.waitForTimeout(500); await p.tick();
  const w = await p.evaluate(() => __wb[__wb.length - 1]);
  assert.equal(w.d, '2026-12-21'); assert.equal(w.in, 220); assert.equal(w.water, 6); assert.equal(w.next, 'غدا'); assert.ok(w.left > 0 && w.T > w.left); assert.ok(w.tip.length > 5, w.tip);
  await p.click('nav [data-t=me]'); await p.tick();
  await p.check('#rOn_sy'); await p.tick(); await p.waitForTimeout(900); await p.tick();
  const sy = await p.evaluate(() => __pend.filter(n => n.id % 10 === 7 && n.id >= 1000 && n.id < 1100));
  assert.ok(sy.length >= 1); assert.equal(sy[0].title, 'زامن الساعة ⌚'); assert.equal(new Date(sy[0].schedule.at).getHours(), 21);
  await p.done();
});

test('وجبتك الجاية: «اعملي خطة باقي اليوم» بتبعت أكل النهارده لـ Gemini بالمفتاح بس لما تدوس', async () => {
  const ls = { profile: { ...PROFILE, w: 90 }, 'd2026-12-21': { date: '2026-12-21', base: 2200, ex: [], items: [IT('فول مدمس', 200, 220, 'b')] } };
  const p0 = await open({ ls });
  assert.equal(await p0.isVisible('#mcAiGo'), false); assert.ok(await p0.isVisible('#mcAiNo')); await p0.done();
  const p = await open({ ls, ui: { ob: 1, gk: 'TESTKEY' } });
  let req = null;
  await p.route('https://generativelanguage.googleapis.com/**', async r => {
    req = { key: r.request().headers()['x-goog-api-key'], body: JSON.parse(r.request().postData()) };
    await r.fulfill({ contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ answer: '**الغدا:**\n- 150 جم فراخ مشوية\n- سلطة' }) }] } }] }) });
  });
  await p.tick(300); assert.equal(req, null, 'مفيش حاجة تتبعت من غير ما يدوس');
  await p.click('#mcAiGo'); for (let i = 0; i < 20 && !(await p.$('#mcAi ul')); i++) { await p.tick(200); await p.waitForTimeout(80); }
  assert.equal(req.key, 'TESTKEY');
  const q = req.body.contents[0].parts[0].text;
  assert.match(q, /بالعامية المصرية/); assert.match(q, /فطار: فول مدمس 200 جم \(220 سعر\)/); assert.match(q, /الوجبات اللي فاضلة: غدا، عشا/); assert.ok(!q.includes('TESTKEY'));
  assert.match(txt(await p.textContent('#mcAi')), /الغدا:150 جم فراخ مشوية/);
  await p.done();
});

test('الألياف: من الأصناف المعروفة، والأصناف من غير بيانات متتحسبش', async () => {
  const ls = { profile: PROFILE, 'd2026-12-21': { date: '2026-12-21', items: [
    { id: 'a', kind: 'food', name: 'فول مدمس', amt: 200, unit: 'g', kcal: 220, meal: 'b' },
    { id: 'b', kind: 'food', name: 'عيش بلدي', amt: 90, unit: 'g', kcal: 225, meal: 'b' },
    { id: 'c', kind: 'food', name: 'تفاح', amt: 150, unit: 'g', kcal: 78, meal: 's' },
    { id: 'd', kind: 'food', name: 'صنف مش معروف', amt: 100, unit: 'g', kcal: 100, meal: 's' }], ex: [] } };
  const p = await open({ ls });
  // 5.5×2 + 3.5×0.9 + 2.4×1.5 = 11 + 3.15 + 3.6 = 17.75
  assert.equal(await p.evaluate(() => +dayFib(JSON.parse(localStorage.getItem('calories.v1'))['d2026-12-21']).s.toFixed(2)), 17.75);
  const t = txt(await p.textContent('#gFib'));
  assert.match(t, /ألياف17\.8 \/ 2\d جم/); assert.match(t, /1 صنف من غير بيانات ألياف/);
  assert.equal(await p.evaluate(() => fibPer('كبسة لحم')), 0.8);
  assert.equal(await p.evaluate(() => fibPer('فراخ مشويه (صدر، من غير جلد، فحم)')), await p.evaluate(() => fibPer('فراخ مشويه')));
  await p.done();
});

test('أكل خليجي وعالمي: في البحث والأقسام بوزن الواحدة', async () => {
  const p = await open({ ls: { profile: PROFILE } });
  await sheet(p); await p.click('#iName'); await p.fill('#iName', 'لقيم'); await p.tick(200);
  assert.ok((await p.$$eval('#sug button span', a => a.map(x => x.textContent))).includes('لقيمات'));
  assert.deepEqual(await p.evaluate(() => [__dbg().PIECE['لقيمات'], __dbg().CATOF['منسف'], __dbg().CATOF['قهوة عربية']]), [[15, 'حبة'], 'أكل عالمي', 'شاي وقهوة وأعشاب']);
  await p.done();
});

test('وصفة من مكونات: الحسبة بالوزن بعد الطبخ، والحفظ كصنف بحصة، والتعديل', async () => {
  const p = await open({ ls: { profile: PROFILE } });
  await p.click('nav [data-t=me]'); await p.tick(400); await p.click('#rcBox summary');
  await p.fill('#rcN', 'عدس البيت');
  for (const [q, n, gm] of [['عدس نيئ', 'عدس نيئ', '250'], ['زيت زيتون', 'زيت زيتون', '20']]) {
    await p.fill('#rcQ', q); await p.tick(400); await p.click('#rcR [data-ra="' + n + '"]'); await p.tick();
    await p.fill('#rcL li:last-child input', gm); await p.tick(600);
  }
  await p.fill('#rcW', '900'); await p.fill('#rcS', '4'); await p.tick(400);
  const kE = await p.evaluate(() => { const F = __dbg().FOOD, a = F.find(x => x[0] === 'عدس نيئ'), b = F.find(x => x[0] === 'زيت زيتون'); return a[1] * 2.5 + b[1] * .2 });
  assert.match(txt(await p.textContent('#rcOut')), new RegExp('الوصفة كلها' + Math.round(kE).toLocaleString('en-US')));
  assert.match(txt(await p.textContent('#rcOut')), /الوزن بعد الطبخ 900 جم بدل 270/);
  await p.click('#rcSave'); await p.tick();
  const f = await p.evaluate(() => __dbg().prof().foods.find(x => x.n === 'عدس البيت')), pc = await p.evaluate(() => __dbg().prof().pcs['عدس البيت']);
  assert.equal(f.k, Math.round(kE / 9)); assert.equal(f.u, 'g'); assert.equal(f.fi, +(10.7 * 2.5 / 9).toFixed(1)); assert.deepEqual(f.rc, { ing: [['عدس نيئ', 250], ['زيت زيتون', 20]], tw: 900, sv: 4 });
  assert.deepEqual(pc, [225, 'حصة']);
  assert.equal(await p.evaluate(() => fibPer('عدس البيت')), f.fi);
  // من غير اسم
  await p.click('#rcSave'); await p.tick(); assert.equal(await p.getAttribute('#rcN', 'aria-invalid'), 'true');
  // التعديل بيرجّع المكونات
  await p.click('#myFoods [data-rce="عدس البيت"]'); await p.tick();
  assert.equal(await p.inputValue('#rcN'), 'عدس البيت'); assert.equal(await p.$$eval('#rcL input', a => a.length), 2); assert.equal(await p.inputValue('#rcW'), '900');
  await p.done();
});

test('صفحة التقدّم: مقارنة الفترة باللي قبلها والرسوم من البيانات الحقيقية', async () => {
  const ls = smartData();
  ls['d2026-12-20'].sl = { min: 420, src: 'm' }; ls['d2026-12-19'].sl = { min: 360, src: 'm' };
  ls.body = { list: [{ d: '2026-11-25', waist: 96, neck: 40 }, { d: '2026-12-20', waist: 94, neck: 40 }] };
  const p = await open({ ls });
  await p.click('nav [data-t=rep]'); await p.click('#repSeg [data-s=prog]'); await p.tick(500);
  const t = txt(await p.textContent('#prSum'));
  // آخر 30 يوم (22 نوفمبر–21 ديسمبر): 28 يوم أكل؛ اللي قبلها مفيش
  assert.match(t, /أيام سجّلت أكلها28/); assert.match(t, /متوسط أكلك\/يوم2,000/); assert.match(t, /الوسط\u2066-2\.0\u2069 سم/); assert.match(t, /الوزن المتوسط\u2066-1\.\d\u2069 كجم/); assert.match(t, /متوسط النوم6 س و30 د/);
  assert.equal(await p.$$eval('#prC1 rect.b', a => a.length), 28);
  assert.ok(await p.$$eval('#prC3 circle', a => a.length) >= 28);
  assert.equal(await p.$$eval('#prC5 rect.b', a => a.length), 2);
  // التفاعل: الضغط على الرسمة بيطلّع القيمة
  await (await p.$('#prC1 svg')).scrollIntoViewIfNeeded(); const bb = await (await p.$('#prC1 svg')).boundingBox(); await p.mouse.click(bb.x + bb.width * .6, bb.y + 60); await p.tick();
  assert.match(txt(await p.textContent('#prC1 .lctip')), /أكلك: [\d,]+ سعر/);
  await p.click('#prN [data-n="90"]'); await p.tick();
  assert.match(txt(await p.textContent('#prCmpT')), /آخر 90 يوم/);
  // من غير مفتاح: المساعد بيقول تحط المفتاح
  assert.ok(await p.isVisible('#aiNoKey')); assert.ok(await p.isHidden('#aiF'));
  await p.done();
});

test('المساعد الذكي: بيبعت أرقامك الحقيقية من غير المفتاح في النص، وبيعرض الرد', async () => {
  const ls = smartData(); ls.profile.goal = { w: 85 };
  const p = await open({ ls, ui: { ob: 1, gk: 'TESTKEY' } });
  let req = null;
  await p.route('https://generativelanguage.googleapis.com/**', async r => {
    req = { key: r.request().headers()['x-goog-api-key'], body: JSON.parse(r.request().postData()) };
    await r.fulfill({ contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ answer: 'أسبوعك **كويس**:\n- متوسطك 2000 سعر\n- كمّل' }) }] } }] }) });
  });
  await p.click('nav [data-t=rep]'); await p.click('#repSeg [data-s=prog]'); await p.tick(500);
  assert.ok(await p.isVisible('#aiF'));
  await p.click('#aiChips [data-q]'); for (let i = 0; i < 20 && !(await p.$('#aiA .aa ul')); i++) { await p.tick(200); await p.waitForTimeout(80); }
  assert.equal(req.key, 'TESTKEY');
  const q = req.body.contents[0].parts[0].text;
  assert.match(q, /بالعامية المصرية/); assert.match(q, /الحرق: بالمعادلة \d+، الفعلي التقديري \d+ \(ثقة 100%/); assert.match(q, /الوزن المستهدف 85/);
  assert.match(q, /12-20,\d+,\d+,\d+/); assert.ok(!q.includes('TESTKEY'), 'المفتاح مش لازم يبقى في النص');
  assert.equal(req.body.generationConfig.responseSchema.properties.answer.type, 'STRING');
  assert.equal(await p.innerHTML('#aiA .aa'), '<p>أسبوعك <b>كويس</b>:</p><ul><li>متوسطك 2000 سعر</li><li>كمّل</li></ul>');
  // سؤال تاني: الكلام اللي فات بيتبعت معاه
  await p.fill('#aiQ', 'طب والبروتين؟'); await p.click('#aiGo'); for (let i = 0; i < 20 && (await p.$$('#aiA .aa')).length < 2; i++) { await p.tick(200); await p.waitForTimeout(80); }
  await p.tick(400); await p.waitForTimeout(200);
  assert.match(req.body.contents[0].parts[0].text, /الكلام اللي فات:\nس: حلّل آخر أسبوع/);
  await p.done();
});

// ===================== كل الشاشات =====================
test('الترقية من v12: كل سجل قديم زي ما هو بالظبط، ومفيش حاجة اتمسحت', async () => {
  const old = history(); const p = await open({ ls: old });
  for (const t of ['day', 'disc', 'rep', 'me']) { await p.click('nav [data-t=' + t + ']'); await p.tick(); }
  const now = await p.evaluate(() => JSON.parse(localStorage.getItem('calories.v1')));
  for (const k of Object.keys(old)) assert.deepEqual(now[k], old[k], 'اتغيّر: ' + k);
  assert.deepEqual(JSON.parse((await p.evaluate(() => JSON.parse(localStorage.getItem('calories.baks'))))[0].data), old);
  await p.done();
});

test('كل التبويبات بتفتح من غير أخطاء', async () => {
  const p = await open({ ls: history() });
  for (const t of ['day', 'disc', 'rep', 'me']) { await p.click('nav [data-t=' + t + ']'); await p.tick(); }
  for (const s of await p.$$eval('#repSeg button', a => a.map(b => b.dataset.s))) { await p.click('nav [data-t=rep]'); await p.click('#repSeg [data-s=' + s + ']'); await p.tick(); }
  for (const s of await p.$$eval('#discSeg button', a => a.map(b => b.dataset.s))) { await p.click('nav [data-t=disc]'); await p.click('#discSeg [data-s=' + s + ']'); await p.tick(); }
  await p.done();
});

// ===================== v15: نظام 2000 سعر =====================
// بيانات الخطة بتتقرا من index.html نفسه (بلوك mpData) وبتتحسب هنا لوحدها في Node، مستقلة عن كود الصفحة
const fmtN = n => Math.round(n).toLocaleString('en-US');
const MPD = (() => { const h = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), m = h.match(/<script type="application\/json" id="mpData">([\s\S]*?)<\/script>/); return JSON.parse(m[1]); })();
const mpSum = L => L.reduce((t, [k, g]) => { const v = MPD.ing[k].slice(4); return t.map((x, j) => x + v[j] * g / 100); }, [0, 0, 0, 0]);

test('نظام 2000: الحسابات من المكونات صح، وكل وجبة في حدود 50 سعر من هدفها', async () => {
  // قيم USDA معروفة (لكل 100 جم) للتأكد إن الجدول مقري صح
  const chk = { eggb: [173424, 155, 12.6], chkc: [171477, 165, 31], rice: [168878, 130, 2.69], oil: [171413, 884, 0], tuna: [173709, 86, 19.4], oats: [173904, 379, 13.2] };
  for (const [k, [id, kc, pr]] of Object.entries(chk)) { const x = MPD.ing[k]; assert.equal(x[1], id, k); assert.equal(x[4], kc, k); assert.equal(x[5], pr, k); }
  // كل مكون ليه FDC ID من USDA وحالة (ني/مطبوخ/جاهز)، والتقديري متعلّم عليه
  for (const [k, x] of Object.entries(MPD.ing)) { assert.ok(Number.isInteger(x[1]) && x[1] > 100000, 'FDC ID ' + k); assert.ok(x[2], 'الحالة ' + k); assert.ok(x[4] >= 0 && x[4] <= 900, k); }
  assert.match(MPD.ing.bread[3], /تقديري/); assert.match(MPD.ing.foul[3], /تقديري/); assert.match(MPD.ing.qar[3], /تقديري/);
  // السلطة 300-400 جم في اليوم (نصها في الغدا ونصها في العشا)
  const salG = MPD.salad.reduce((a, x) => a + x[1], 0) * 2; assert.ok(salG >= 300 && salG <= 400, 'السلطة ' + salG);
  // 7 اختيارات على الأقل لكل وجبة، وكل اختيار (بالسلطة للغدا والعشا) ± 50 سعر من الهدف
  for (const s of ['b', 'l', 's', 'd']) {
    assert.ok(MPD.m[s].length >= 7, s + ' أقل من 7');
    for (const [id, n, L, prep] of MPD.m[s]) {
      const t = mpSum([...L, ...(s === 'l' || s === 'd' ? MPD.salad : [])]);
      assert.ok(Math.abs(t[0] - MPD.tg[s][0]) <= 50, n + ': ' + Math.round(t[0]) + ' مقابل ' + MPD.tg[s][0]);
      assert.ok(prep && prep.length > 10, 'طريقة التحضير ' + n);
      assert.ok(L.every(([k, g]) => MPD.ing[k] && g > 0), 'مكونات ' + n);
    }
  }
  const p = await open({ ls: { profile: PROFILE } }); await p.evaluate(() => __glob());
  // حساب الصفحة = الحساب المستقل هنا، لكل وجبة
  const pg = await p.evaluate(() => { const o = {}; for (const s of MPS) for (const m of mpMeals(s)) o[m.id] = mpSlot({ id: m.id }, s); return o; });
  for (const s of ['b', 'l', 's', 'd']) for (const [id, , L] of MPD.m[s]) {
    const t = mpSum([...L, ...(s === 'l' || s === 'd' ? MPD.salad : [])]);
    t.forEach((v, j) => assert.ok(Math.abs(pg[id][j] - v) < 1e-6, id + ' ' + j));
  }
  // تعديل الجرامات بيعيد الحساب: 200 جم رز = 2 × 130
  assert.equal(await p.evaluate(() => mpCalc([['rice', 200]])[0]), 260);
  await p.done();
});

test('نظام 2000: الأيام المتولّدة بين 1900 و2100 والبروتين 140+، ومن غير تكرار ممل', async () => {
  const p = await open({ ls: { profile: PROFILE } }); await p.evaluate(() => __glob());
  const R = await p.evaluate(() => {
    const bad = [], rep = [];
    for (let n = 0; n < 300; n++) { const P = mpGenDay(); const t = mpDayT(P); if (!(t[0] >= 1900 && t[0] <= 2100 && t[1] >= 140)) bad.push(t.map(Math.round)); }
    let maxUse = 0;
    for (let w = 0; w < 25; w++) {
      docs.mplan = { days: {}, ing: {}, meals: [] }; mpGen(today(), 7); const D = docs.mplan.days, ks = Object.keys(D).sort();
      for (const k of ks) { const t = mpDayT(D[k]); if (!(t[0] >= 1900 && t[0] <= 2100 && t[1] >= 140)) bad.push(k + ':' + t.map(Math.round)); }
      for (const s of MPS) { const c = {}; ks.forEach((k, i) => { c[D[k][s].id] = (c[D[k][s].id] || 0) + 1; if (i && D[ks[i - 1]][s].id === D[k][s].id) rep.push(k + s); if (i > 1 && D[ks[i - 2]][s].id === D[k][s].id) rep.push(k + s + '2'); }); maxUse = Math.max(maxUse, ...Object.values(c)); }
    }
    return { bad, rep, maxUse };
  });
  assert.deepEqual(R.bad, [], 'أيام برّه المدى');
  assert.deepEqual(R.rep, [], 'وجبة اتكررت في يومين ورا بعض');
  assert.ok(R.maxUse <= 2, 'وجبة اتكررت أكتر من مرتين في الأسبوع: ' + R.maxUse);
  await p.done();
});

test('نظام 2000: هدف ثابت (من غير تمرين ولا تعويض)، أكلتها/تراجع، بدّل، جرامات، مشتريات، ووزن أسبوعي', async () => {
  const ls = { profile: PROFILE, weights: { list: [{ d: '2026-12-08', w: 94 }, { d: '2026-12-10', w: 93.8 }, { d: '2026-12-15', w: 93.4 }, { d: '2026-12-21', w: 93 }] },
    'd2026-12-20': { date: '2026-12-20', base: 2300, ex: [{ id: 'e1', name: 'جري', min: 40, kcal: 450 }], items: [IT('كشري', 900, 2700, 'l')] },
    'd2026-12-21': { date: '2026-12-21', base: 2300, ex: [{ id: 'e2', name: 'حديد', min: 60, kcal: 300 }], items: [] } };
  const p = await open({ ls, url: 'index.html#mp' }); await p.evaluate(() => __glob());
  // قبل التشغيل: الحساب العادي زي ما هو (التمرين بيتضاف)
  const T0 = await p.evaluate(() => plan(day('2026-12-21')).T); assert.notEqual(T0, 2000);
  await p.click('#mpFix'); await p.tick();
  const pl = await p.evaluate(() => { const a = plan(day('2026-12-21')), b = plan(null); return { T: a.T, P: a.P, F: a.F, C: a.C, Tn: b.T, old: plan(day('2026-12-20')).T }; });
  assert.deepEqual([pl.T, pl.P, pl.F, pl.C, pl.Tn], [2000, 150, 60, 215, 2000], 'الهدف الثابت ومعاه تمرين 300');
  assert.notEqual(pl.old, 2000, 'الأيام اللي قبل التشغيل متتغيرش');
  // امبارح زيادة 2700: النهارده لسه 2000 (من غير تعويض أو تجويع)
  assert.match(txt(await p.textContent('#mpNow')), /0 من 2,000/);
  // ولّد أسبوع
  await p.click('#mpGen7'); await p.tick();
  assert.match(txt(await p.textContent('#mpTot')), /في المدى/);
  assert.equal(await p.$$eval('#mpDays button', a => a.filter(b => b.textContent.includes('✓')).length), 7);
  // أكلتها: بتتسجل في اليوم العادي (المكونات + السلطة) والمتبقي بيتحدّث
  const bk = await p.evaluate(() => mpSlot(docs.mplan.days['2026-12-21'].l, 'l'));
  await p.click('#mpSlots [data-eat="l"]'); await p.tick();
  const it = await p.evaluate(() => day('2026-12-21').items.filter(x => x.meal === 'l' && x.mp));
  assert.ok(it.some(x => /سلطة/.test(x.name)));
  assert.ok(Math.abs(it.reduce((a, x) => a + x.kcal, 0) - bk[0]) <= it.length, 'سعرات المسجل = الوجبة');
  assert.match(txt(await p.textContent('#mpNow')), new RegExp(fmtN(Math.round(it.reduce((a, x) => a + x.kcal, 0))) + ' من 2,000'));
  assert.equal(await p.locator('#mpSlots [data-s="l"] input').first().isDisabled(), true);
  await p.click('#mpSlots [data-un="l"]'); await p.tick();
  assert.equal(await p.evaluate(() => day('2026-12-21').items.filter(x => x.mp).length), 0, 'التراجع شال الأكل');
  // بدّل: وجبة تانية قريبة
  const id0 = await p.evaluate(() => docs.mplan.days['2026-12-21'].d.id);
  await p.click('#mpSlots [data-sw="d"]'); await p.tick();
  const sw = await p.evaluate(id0 => { const a = docs.mplan.days['2026-12-21'].d; return { id: a.id, d: Math.abs(mpSlot(a, 'd')[0] - mpSlot({ id: id0 }, 'd')[0]) }; }, id0);
  assert.notEqual(sw.id, id0); assert.ok(sw.d <= 100, 'البديل بعيد في السعرات ' + sw.d);
  // تعديل الجرامات بيعيد الحساب فوراً
  const inp = p.locator('#mpSlots [data-s="b"] input[data-g]').first(), kk = await inp.getAttribute('data-g');
  const before = await p.evaluate(() => mpSlot(docs.mplan.days['2026-12-21'].b, 'b')[0]);
  await inp.fill('0'); await p.tick(800);
  const after = await p.evaluate(() => mpSlot(docs.mplan.days['2026-12-21'].b, 'b')[0]);
  const exp = await p.evaluate(([b, k]) => b - mpCalc([[k, mpMeal(docs.mplan.days['2026-12-21'].b.id).i.find(x => x[0] === k)[1]]])[0], [before, kk]);
  assert.ok(Math.abs(after - exp) < 1e-6, 'الحساب بعد تعديل الجرامات');
  assert.match(txt(await p.textContent('#mpSlots [data-s="b"] .mph')), new RegExp('\u2066?' + fmtN(Math.round(after)) + '\u2069? سعر'));
  // مكون ووجبة من عندي
  await p.evaluate(() => document.querySelectorAll('#s-mp details').forEach(d => d.open = true));
  await p.fill('#mpIN', 'جبنة لايت من السوبرماركت'); await p.fill('#mpIK', '180'); await p.fill('#mpIP', '20'); await p.fill('#mpIC', '3'); await p.fill('#mpIFa', '10');
  await p.click('#mpIF button[type=submit]'); await p.tick();
  const ik = await p.evaluate(() => Object.keys(docs.mplan.ing)[0]); assert.ok(ik);
  await p.fill('#mpMN', 'فطاري المعتاد'); await p.selectOption('#mpMS', 'b');
  await p.selectOption('#mpMR .mpr select', ik); await p.fill('#mpMR .mpr input', '100');
  await p.click('#mpMAdd'); await p.selectOption('#mpMR .mpr:nth-child(2) select', 'bread'); await p.fill('#mpMR .mpr:nth-child(2) input', '100');
  await p.tick(); assert.match(txt(await p.textContent('#mpMT')), /442 سعر/); // 180 + 262
  await p.click('#mpMF button[type=submit]'); await p.tick();
  assert.equal(await p.evaluate(() => mpMeals('b').filter(m => m.n === 'فطاري المعتاد').length), 1);
  assert.match(txt(await p.textContent('#mpMine')), /فطاري المعتاد/);
  // قايمة المشتريات: مجموع الأسبوع
  const shop = await p.evaluate(() => { let g = 0; for (const x of mpWeek()) { const P = docs.mplan.days[key(x)]; for (const s of MPS) { const R = mpRows(P[s]); for (const [k, gr] of [...R, ...((s === 'l' || s === 'd') && R.length ? MP.salad : [])]) if (k === 'tom') g += +gr; } } return g; });
  assert.ok(shop > 0);
  assert.ok(txt(await p.textContent('#mpShop')).includes('طماطمني' + (shop >= 1000 ? (+(shop / 1000).toFixed(1)).toLocaleString('en-US') + ' كجم' : fmtN(shop) + ' جم')), 'طماطم ' + shop);
  // الوزن: متوسط كل أسبوع
  const W = txt(await p.textContent('#mpW'));
  const Wp = W.split('أسبوع الاتنين ').filter(Boolean); assert.equal(Wp.length, 3); assert.match(Wp[0], /^21 ديسمبر.*93 كجم$/); assert.match(Wp[1], /^14 ديسمبر.*93\.4 كجم$/); assert.match(Wp[2], /^7 ديسمبر2 وزنات93\.9 كجم$/);
  await p.fill('#mpWI', '92.6'); await p.click('#mpWF button'); await p.tick();
  assert.equal(await p.evaluate(() => wlog().slice(-1)[0].w), 92.6);
  // كارت صفحة اليوم
  await p.click('nav [data-t=day]'); await p.tick();
  assert.match(txt(await p.textContent('#mpDay')), /نظام 2000\s*الجاية: فطار/);
  // القفل بيرجّع الحساب القديم
  await p.evaluate(() => { go('mp'); __glob(); }); await p.tick(); await p.click('#mpFix'); await p.tick();
  const off = await p.evaluate(() => { const x = plan(day('2026-12-21')); return { T: x.T, out: x.out, fixed: x.fixed }; });
  assert.equal(off.fixed, undefined); assert.equal(off.T, Math.max(1500, off.out - 500), 'رجع للمعادلة القديمة (الحرق + التمرين − العجز)');
  await p.done();
});

(async () => {
  server = await start(ROOT); browser = await chromium.launch();
  const only = process.argv[2]; let pass = 0, fail = 0;
  for (const t of tests) {
    if (only && !t.name.includes(only)) continue;
    try { await t.fn(); pass++; console.log('✓', t.name); }
    catch (e) { fail++; console.log('✗', t.name, '\n   ', (e.message || e).split('\n').slice(0, process.env.FULL ? 60 : 6).join('\n    ')); }
  }
  await browser.close(); server.close();
  console.log(`\n${pass} نجح، ${fail} فشل`); process.exit(fail ? 1 : 0);
})();
