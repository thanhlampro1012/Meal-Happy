import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import vm from 'node:vm';

const coreCode = readFileSync('docs/core.js', 'utf8');
const appScript = readFileSync('docs/app.js', 'utf8');
const html = readFileSync('docs/index.html', 'utf8');
const css = readFileSync('docs/styles.css', 'utf8');
const swCode = readFileSync('docs/sw.js', 'utf8');
const rules = readFileSync('firebase/firestore.rules', 'utf8');
const catalogPlaces = JSON.parse(readFileSync('docs/catalog.json', 'utf8')).places;

const coreCtx = vm.createContext({ console, URL, TextEncoder, TextDecoder, Intl, Uint8Array, Uint32Array, crypto: globalThis.crypto });
vm.runInContext(coreCode, coreCtx);
const core = coreCtx.HappyMealCore;

const appEnd = appScript.lastIndexOf('fetch("./catalog.json")');
assert.ok(appEnd > 0);
const appBody = appScript.slice(0, appEnd);

function createAppHarness() {
  const dom = new Map();
  const events = new Map();
  const timers = [];
  const memory = new Map();
  let cloudChangedCalls = 0;
  let lastBlob = null;
  let lastFilename = '';
  let reduced = false;
  let hashValue = '';

  const element = key => {
    if (!dom.has(key)) {
      dom.set(key, {
        id: key.startsWith('#') ? key.slice(1) : '',
        innerHTML: '',
        textContent: '',
        hidden: false,
        style: {},
        value: '',
        focus() {},
        isConnected: true,
        addEventListener() {},
        getClientRects() { return [1]; },
        querySelectorAll() { return []; },
        classList: { toggle() {} },
        click() {},
      });
    }
    return dom.get(key);
  };

  const document = {
    querySelector: element,
    activeElement: element('body'),
    documentElement: { classList: { toggle() {} }, style: {} },
    addEventListener: (kind, handler) => {
      if (!events.has(kind)) events.set(kind, []);
      events.get(kind).push(handler);
    },
    createElement: () => ({
      click() {},
      set href(x) { this.hrefValue = x; },
      set download(x) { lastFilename = x; },
      style: {},
    }),
  };

  const win = {
    addEventListener() {},
    HappyMealCloud: {
      changed() { cloudChangedCalls++; },
      view() { return { phase: 'signed-out', configured: false, user: false }; },
    },
  };
  const loc = {
    origin: 'https://thanhlampro1012.github.io',
    pathname: '/Meal-Happy/',
    search: '',
    get hash() { return hashValue; },
    set hash(v) { hashValue = v; },
  };

  const ctx = vm.createContext({
    console, document, window: win, location: loc,
    navigator: { onLine: true }, Date, Blob, URL, TextEncoder, TextDecoder,
    localStorage: {
      getItem: k => memory.get(k) ?? null,
      setItem: (k, v) => memory.set(k, String(v)),
      removeItem: k => memory.delete(k),
    },
    crypto: {
      getRandomValues: a => { a[0] = 1; return a; },
      randomUUID: () => 'test-' + Math.random().toString(36).slice(2),
    },
    setTimeout: (fn, ms) => { const entry = { fn, ms, cleared: false }; timers.push(entry); return timers.length; },
    clearTimeout: id => { if (timers[id - 1]) timers[id - 1].cleared = true; },
    matchMedia: () => ({ matches: reduced, addEventListener() {} }),
    confirm: () => true,
    __PLACES: catalogPlaces,
  });
  ctx.URL = Object.assign(class extends URL {}, {
    createObjectURL: b => { lastBlob = b; return 'blob:test'; },
    revokeObjectURL() {},
  });
  vm.runInContext(coreCode, ctx);
  win.HappyMealCore = ctx.HappyMealCore;
  vm.runInContext(appBody, ctx);
  vm.runInContext('catalog = __PLACES;', ctx);

  const run = code => vm.runInContext(code, ctx);
  const dispatch = (kind, event) => {
    for (const fn of events.get(kind) || []) fn(event);
  };
  const click = props => dispatch('click', {
    target: { id: '', dataset: {}, disabled: false, closest() { return this; }, ...props },
  });

  return {
    ctx, run, element, timers, memory, dispatch, click,
    cloudChanged: () => cloudChangedCalls,
    blob: () => lastBlob,
    filename: () => lastFilename,
    setReduced: v => { reduced = v; },
    setHash: h => { hashValue = h; },
  };
}

function relativeLuminance(hex) {
  const n = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map(i => {
    const v = parseInt(n.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fg, bg) {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

const plain = x => JSON.parse(JSON.stringify(x));

/* ── P0/P1 Tests ── */

test('P0-1: Vietnamese IME typing updates only #catalogRegion and ignores composing events', () => {
  const a = createAppHarness();
  a.run('render()');
  const appBefore = a.element('#app').innerHTML;
  a.element('#catalogRegion').innerHTML = 'SENTINEL';

  // During IME composition: input MUST be ignored
  a.dispatch('compositionstart', { target: { id: 'search' } });
  a.dispatch('input', { target: { id: 'search', value: 'pho' }, isComposing: true });
  assert.equal(a.element('#catalogRegion').innerHTML, 'SENTINEL');
  assert.equal(a.run('filters.q'), '');

  // On compositionend: updates filters.q and #catalogRegion only, never replaces #app
  a.dispatch('compositionend', { target: { id: 'search', value: 'phở q1' } });
  assert.equal(a.run('filters.q'), 'phở q1');
  assert.notEqual(a.element('#catalogRegion').innerHTML, 'SENTINEL');
  assert.equal(a.element('#app').innerHTML, appBefore);

  // Regular non-composing input also updates #catalogRegion without touching #app
  a.dispatch('input', { target: { id: 'search', value: 'cơm tấm' }, isComposing: false });
  assert.equal(a.run('filters.q'), 'cơm tấm');
  assert.equal(a.element('#app').innerHTML, appBefore);
});

test('P0-2: theme preference stays local and never triggers cloud sync or overwrites on applyRemote', () => {
  const a = createAppHarness();
  a.click({ id: 'themeToggle' });
  assert.equal(a.cloudChanged(), 0);
  assert.ok(['light', 'dark'].includes(a.memory.get('happy-meal-theme')));
  const savedTheme = a.memory.get('happy-meal-theme');

  a.run("window.HappyMealHost.applyRemote({customPlaces:[],saved:['p1'],favorites:[],plans:[],notes:{},placePrefs:{},theme:'light'})");
  assert.equal(a.run('themePref'), savedTheme);
  assert.equal('theme' in a.run('window.HappyMealHost.get()'), false);
});

test('P0-3: deleting a custom place cleans notes, placePrefs, personalPhotos, compareIds, favorites & plans', () => {
  const a = createAppHarness();
  a.run(`
    const custom = { id: 'local-del', name: 'Quán Xóa', area: 'Quận 3', address: '10 Test', kind: 'food', dishes: ['Cơm'], cuisineTags: ['com'], budgetMin: 30000, budgetMax: 50000 };
    data.customPlaces = [custom];
    data.saved = ['local-del', 'keep-1'];
    data.notes['local-del'] = 'Ghi chú cũ';
    data.notes['keep-1'] = 'Giữ lại';
    data.placePrefs['local-del'] = { myRating: 5, partnerRating: 4, tags: ['Đáng quay lại'] };
    personalPhotos['local-del'] = 'data:image/jpeg;base64,AAAA';
    compareIds.add('local-del');
    data.favorites = [{ id: 'f1', title: 'Món riêng', placeId: 'local-del', enabled: true }];
    data.plans = [{ id: 'pl1', title: 'Hẹn', date: '2026-12-01', time: '18:00', people: 2, stops: [{ placeId: 'local-del', time: '18:00' }, { placeId: catalog[0].id, time: '19:30' }] }];
    deleteCustomPlace('local-del');
  `);

  assert.equal(a.run('data.customPlaces.length'), 0);
  assert.deepEqual(plain(a.run('data.saved')), ['keep-1']);
  assert.equal(a.run("'local-del' in data.notes"), false);
  assert.equal(a.run("data.notes['keep-1']"), 'Giữ lại');
  assert.equal(a.run("'local-del' in data.placePrefs"), false);
  assert.equal(a.run("'local-del' in personalPhotos"), false);
  assert.equal(a.run("compareIds.has('local-del')"), false);
  assert.equal(a.run('data.favorites[0].placeId'), '');
  assert.equal(a.run('data.plans[0].stops.length'), 1);
  assert.equal(a.run('data.plans[0].stops[0].placeId'), catalogPlaces[0].id);
});

test('P1-4: PWA icons, local Be Vietnam Pro fonts, and SW precache/cleanup are verified', () => {
  for (const [name, size] of [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]]) {
    const buf = readFileSync('docs/icons/' + name);
    assert.equal(buf.readUInt32BE(16), size, name + ' width');
    assert.equal(buf.readUInt32BE(20), size, name + ' height');
  }
  for (const f of ['BeVietnamPro-Regular.woff2', 'BeVietnamPro-Medium.woff2', 'BeVietnamPro-SemiBold.woff2', 'BeVietnamPro-Bold.woff2']) {
    assert.ok(existsSync('docs/fonts/' + f) && statSync('docs/fonts/' + f).size > 10000, f);
    assert.ok(css.includes('./fonts/' + f), 'CSS @font-face includes ' + f);
    assert.ok(swCode.includes('./fonts/' + f), 'SW precaches ' + f);
  }
  assert.ok(swCode.includes("key.startsWith(CACHE_PREFIX) && key !== CACHE"));
  assert.ok(swCode.includes('./styles.css') && swCode.includes('./core.js') && swCode.includes('./app.js'));
  assert.ok(swCode.includes("request.mode === 'navigate'") && swCode.includes('shellIndexKey'));
});

test('P1-5: WCAG AA contrast >= 5.5, visible <h1> on every tab, tightened validNotebook() & Firestore rules', () => {
  const mutedMatch = css.match(/:root\s*\{[^}]*--muted:\s*(#[0-9a-fA-F]{6})/);
  assert.ok(mutedMatch, 'light mode --muted found');
  assert.equal(mutedMatch[1].toLowerCase(), '#59645c');
  assert.ok(contrastRatio(mutedMatch[1], '#ffffff') >= 5.5);
  assert.ok(contrastRatio(mutedMatch[1], '#f7f6f0') >= 5.5);

  // Every tab has a visible <h1>
  const a = createAppHarness();
  for (const t of ['explore', 'saved', 'favorites', 'wheel', 'plans', 'cloud', 'settings']) {
    a.run(`tab = '${t}'; render();`);
    if (t === 'explore') {
      assert.equal(a.element('#homeIntro').hidden, false);
      assert.match(html, /<div class="hero" id="homeIntro">[\s\S]*?<h1>/);
    } else {
      assert.equal(a.element('#homeIntro').hidden, true);
      assert.match(a.element('#app').innerHTML, /<h1\b[^>]*>[^<]+<\/h1>/, `Tab ${t} has visible <h1>`);
    }
  }

  // Tightened validNotebook()
  const base = { customPlaces: [], saved: [], favorites: [], plans: [], notes: {}, placePrefs: {} };
  assert.equal(core.validNotebook(base), true);
  // Rejects budgetMin > budgetMax
  assert.equal(core.validNotebook({
    ...base,
    customPlaces: [{ id: 'p1', name: 'Test', address: '1 A', area: 'Quận 1', dishes: [], cuisineTags: [], budgetMin: 90000, budgetMax: 50000 }],
  }), false);
  // Rejects invalid area outside 5 districts
  assert.equal(core.validNotebook({
    ...base,
    customPlaces: [{ id: 'p1', name: 'Test', address: '1 A', area: 'Quận 99', dishes: [], cuisineTags: [], budgetMin: 10000, budgetMax: 20000 }],
  }), false);
  // Rejects oversized arrays
  assert.equal(core.validNotebook({ ...base, saved: Array.from({ length: 1001 }, (_, i) => 's' + i) }), false);
  // Rejects bad rating in placePrefs
  assert.equal(core.validNotebook({ ...base, placePrefs: { p1: { myRating: 6, partnerRating: 0, tags: [] } } }), false);
  // Rejects invalid calendar date in plans
  assert.equal(core.validNotebook({ ...base, plans: [{ id: 'pl1', title: 'Hẹn', date: '2026-02-31', time: '18:00', people: 2, stops: [] }] }), false);
  // Rejects invalid people count
  assert.equal(core.validNotebook({ ...base, plans: [{ id: 'pl1', title: 'Hẹn', date: '2026-12-01', time: '18:00', people: 25, stops: [] }] }), false);
  // Accepts valid rich notebook
  assert.equal(core.validNotebook({
    ...base,
    customPlaces: [{ id: 'p1', name: 'Quán X', address: '1 A', area: 'Quận 3', kind: 'food', dishes: ['Cơm'], cuisineTags: ['com'], budgetMin: 30000, budgetMax: 60000 }],
    placePrefs: { p1: { myRating: 5, partnerRating: 4, tags: ['Đáng quay lại'] } },
    plans: [{ id: 'pl1', title: 'Tối cuối tuần', date: '2026-12-01', time: '18:00', people: 4, stops: [{ placeId: 'p1', time: '18:30' }] }],
  }), true);

  // Firestore rules check
  assert.ok(rules.includes('request.auth.uid == uid'));
  assert.ok(rules.includes("'placePrefs'"));
  assert.ok(rules.includes('<= 2500'));
});

/* ── P2 Tests ── */

test('P2-6: docs/index.html is cleanly split and CSS removes duplicate 540px blocks & dead hero rules', () => {
  assert.equal(html.includes('<style>'), false);
  assert.equal(/<script>\s*"use strict"/.test(html), false);
  assert.ok(html.includes('href="./styles.css"'));
  assert.ok(html.includes('src="./core.js"'));
  assert.ok(html.includes('src="./app.js"'));
  const media540 = css.match(/@media\s*\(\s*max-width:\s*540px\s*\)/g) || [];
  assert.equal(media540.length, 1, 'Consolidated single @media (max-width: 540px) block');
  assert.equal(css.includes('.heroDeco'), false);
  assert.equal(css.includes('.eyebrow'), false);
});

test('P2-7: smart discovery search, diacritic precision, multi-cuisine toggle, broad subtypes & sorting', () => {
  const sample = [
    { id: 'com-tam-1', name: 'Cơm tấm Sườn Bì', area: 'Quận 3', address: '12 Võ Văn Tần, Quận 3', kind: 'food', dishes: ['Cơm tấm sườn'], tags: [], cuisineTags: ['com-tam'], budgetMin: 35000, budgetMax: 50000 },
    { id: 'pho-1', name: 'Phở Gà Cô Hà', area: 'Quận 3', address: '80 Pasteur, Quận 3', kind: 'food', dishes: ['Phở gà'], tags: [], cuisineTags: ['pho'], budgetMin: 45000, budgetMax: 65000, community: { score: 4.7, count: 120 } },
    { id: 'bun-bo-1', name: 'Bún bò Huế O Lan', area: 'Quận 1', address: '20 Nguyễn Trãi, Quận 1', kind: 'food', dishes: ['Bún bò'], tags: [], cuisineTags: ['bun-bo'], budgetMin: 50000, budgetMax: 70000, community: { score: 4.5, count: 300 } },
    { id: 'pizza-1', name: 'Pizza Ngon', area: 'Quận 1', address: '10 Lê Lợi, Thành phố Hồ Chí Minh', kind: 'food', dishes: ['Pizza phô mai'], tags: [], cuisineTags: ['pizza'], budgetMin: 180000, budgetMax: 350000, community: { score: 4.5, count: 50 } },
    { id: 'cafe-pho', name: 'Cà phê Phố Cổ', area: 'Quận 1', address: '15 Đồng Khởi, Thành phố Hồ Chí Minh', kind: 'coffee', dishes: ['Cà phê sữa'], tags: [], cuisineTags: ['ca-phe'], budgetMin: 30000, budgetMax: 45000 },
  ];

  // Order-independent + district aliases (q3, q.3, q1)
  assert.deepEqual(core.filterPlaces(sample, { q: 'ga q3 pho' }).map(p => p.id), ['pho-1']);
  assert.deepEqual(core.filterPlaces(sample, { q: 'q.3 suon com' }).map(p => p.id), ['com-tam-1']);
  assert.deepEqual(core.filterPlaces(sample, { q: 'q1 bun bo' }).map(p => p.id), ['bun-bo-1']);
  assert.deepEqual(core.filterPlaces(sample, { q: 'pho q1' }).map(p => p.id), []);

  // Diacritic precision: phở vs phố vs phô mai
  assert.deepEqual(core.filterPlaces(sample, { q: 'phở' }).map(p => p.id), ['pho-1']);
  assert.deepEqual(core.filterPlaces(sample, { q: 'pho mai' }).map(p => p.id), ['pizza-1']);
  assert.deepEqual(core.filterPlaces(sample, { q: 'phố cổ' }).map(p => p.id), ['cafe-pho']);

  // Broad categories include subtypes (Cơm -> Cơm tấm, Bún -> Bún bò)
  assert.deepEqual(core.filterPlaces(sample, { cuisines: ['com'] }).map(p => p.id), ['com-tam-1']);
  assert.deepEqual(core.filterPlaces(sample, { cuisines: ['bun'] }).map(p => p.id), ['bun-bo-1']);

  // Multi-category toggle (OR)
  assert.deepEqual(core.filterPlaces(sample, { cuisines: ['com-tam', 'bun-bo'] }).map(p => p.id), ['com-tam-1', 'bun-bo-1']);

  // Sorting: budget, rating, name
  assert.deepEqual(core.filterPlaces(sample, { sort: 'budget' }).map(p => p.id), ['cafe-pho', 'com-tam-1', 'pho-1', 'bun-bo-1', 'pizza-1']);
  assert.deepEqual(core.filterPlaces(sample, { sort: 'rating' }).map(p => p.id)[0], 'pho-1');
  assert.deepEqual(core.filterPlaces(sample, { sort: 'name' }).map(p => p.id)[0], 'bun-bo-1');
});

test('P2-8: SVG wheel renders dish labels, prevents adjacent duplicate colors, and cancels safely if winner deleted mid-spin', () => {
  // Smart non-adjacent coloring for counts 2..30 (especially 7, 13, 19 where count % 6 === 1)
  for (let n = 2; n <= 30; n++) {
    const colors = core.wheelColorsForCount(n);
    assert.equal(colors.length, n);
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      assert.notEqual(colors[i].fill, colors[next].fill, `Adjacent slices ${i} & ${next} clash for n=${n}`);
    }
  }

  // Exact pointer landing across sizes
  for (const n of [1, 2, 3, 7, 12, 19]) {
    for (let idx = 0; idx < n; idx++) {
      const target = core.landingRotation(123, n, idx, 4);
      assert.equal(core.indexAtPointer(target, n), idx);
    }
  }

  // SVG contains dish text labels
  const svg = core.buildWheelSvg([{ id: '1', title: 'Phở bò' }, { id: '2', title: 'Bún chả' }, { id: '3', title: 'Cơm tấm' }]);
  assert.ok(svg.includes('<svg') && svg.includes('>Phở bò</text>') && svg.includes('>Bún chả</text>') && svg.includes('>Cơm tấm</text>'));

  // Race condition: deleting winning dish during 1.8s spin cancels cleanly
  const a = createAppHarness();
  a.run('data.favorites=[{id:"a",title:"Phở",enabled:true},{id:"b",title:"Chè",enabled:true}];tab="wheel";render()');
  a.setReduced(false);
  a.click({ id: 'spin' });
  assert.equal(a.run('isSpinning'), true);
  assert.equal(a.run('activeSpinWinnerId'), 'b');
  a.click({ dataset: { action: 'removefavorite', id: 'b' } });
  assert.equal(a.run('isSpinning'), false);
  // Even if timer fires manually, cancelled token prevents writing deleted winner
  for (const t of a.timers) if (!t.cleared) t.fn();
  assert.notEqual(a.run('data.lastWinner'), 'b');
});

test('P2-9: Favorites search/filter/select-all and Plans party size, Vietnam TZ, stop validation & .ics export', async () => {
  const a = createAppHarness();
  a.run(`
    data.favorites = [
      { id: 'f1', title: 'Bún bò Huế', category: 'Món chính', placeId: '', note: 'Ít cay', enabled: false },
      { id: 'f2', title: 'Bánh flan', category: 'Tráng miệng', placeId: '', note: 'Caramel', enabled: false },
      { id: 'f3', title: 'Chè khúc bạch', category: 'Tráng miệng', placeId: '', note: '', enabled: false },
    ];
    tab = 'favorites';
    render();
  `);
  a.dispatch('change', { target: { id: 'favCategory', value: 'Tráng miệng' } });
  a.click({ dataset: { action: 'favEnableAll' } });
  assert.equal(a.run('data.favorites[0].enabled'), false);
  assert.equal(a.run('data.favorites[1].enabled'), true);
  assert.equal(a.run('data.favorites[2].enabled'), true);

  // Plans: configurable party size, Vietnam TZ date, chronological validation & .ics export
  assert.equal(core.saigonDate(new Date('2026-11-26T17:30:00Z')), '2026-11-27');
  assert.equal(core.validPlanTimes('18:00', [{ placeId: 'p1', time: '18:00' }, { placeId: 'p2', time: '19:30' }]), true);
  assert.equal(core.validPlanTimes('18:00', [{ placeId: 'p1', time: '20:00' }, { placeId: 'p2', time: '19:00' }]), false);
  assert.equal(core.nextStopTime([{ placeId: 'p1', time: '18:30' }]), '20:00');
  assert.deepEqual(
    plain(core.sortStopsChronologically([{ placeId: 'b', time: '20:00' }, { placeId: 'a', time: '18:30' }]).map(s => s.placeId)),
    ['a', 'b']
  );

  const plan = {
    id: 'plan-party-4',
    title: 'Hẹn nhóm bạn, cà phê; cuối tuần',
    date: '2026-12-05',
    time: '19:00',
    people: 4,
    stops: [{ placeId: catalogPlaces[0].id, time: '19:00' }, { placeId: catalogPlaces[1].id, time: '20:30' }],
  };
  const expectedTotal = (catalogPlaces[0].budgetMax + catalogPlaces[1].budgetMax) * 4;
  assert.equal(core.planBudgetTotal(plan, id => catalogPlaces.find(p => p.id === id)), expectedTotal);

  const ics = core.calendarFile(plan, catalogPlaces);
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /DTSTART:20261205T120000Z/); // 19:00 +07:00 == 12:00 UTC
  assert.match(ics, /SUMMARY:Hẹn nhóm bạn\\, cà phê\\; cuối tuần/);
  for (const line of ics.split('\r\n')) {
    assert.ok(Buffer.byteLength(line, 'utf8') <= 75, 'ICS line <= 75 bytes: ' + line);
  }
});

/* ── P3 Feature Tests ── */

test('P3-11: Smart Picker chooses from filtered list, excludes recent picks, wraps cleanly, and prioritizes starred places', () => {
  const list = [
    { id: 'p1', name: 'Quán 1' },
    { id: 'p2', name: 'Quán 2' },
    { id: 'p3', name: 'Quán 3' },
  ];
  const r1 = core.pickSmartPlace(list, { excludeIds: ['p1', 'p2'], randomIndexFn: () => 0 });
  assert.equal(r1.place.id, 'p3');
  assert.equal(r1.resetRecent, false);

  // When all places are in excludeIds, resets cleanly
  const r2 = core.pickSmartPlace(list, { excludeIds: ['p1', 'p2', 'p3'], randomIndexFn: () => 1 });
  assert.equal(r2.place.id, 'p2');
  assert.equal(r2.resetRecent, true);

  // Prefer starred places (Đáng quay lại / >=4★)
  const prefs = { p2: { myRating: 5, partnerRating: 4, tags: ['Đáng quay lại'] } };
  const r3 = core.pickSmartPlace(list, { preferStarred: true, placePrefs: prefs, randomIndexFn: () => 0 });
  assert.equal(r3.place.id, 'p2');
});

test('P3-12: 2-person ratings (Bạn / Người ấy) and quick tags save, average, display on cards, and prune when cleared', () => {
  const a = createAppHarness();
  const pid = catalogPlaces[0].id;
  a.run(`detail('${pid}')`);
  a.click({ dataset: { ratePlace: pid, rateWho: 'my', rateVal: '5' } });
  a.click({ dataset: { ratePlace: pid, rateWho: 'partner', rateVal: '4' } });
  a.click({ dataset: { tagPlace: pid, quickTag: 'Đáng quay lại' } });
  a.click({ dataset: { tagPlace: pid, quickTag: 'Né giờ đông' } });

  assert.deepEqual(plain(a.run(`data.placePrefs['${pid}']`)), {
    myRating: 5,
    partnerRating: 4,
    tags: ['Đáng quay lại', 'Né giờ đông'],
  });
  const card = a.run(`placeCard(catalog[0])`);
  assert.ok(card.includes('★ 4.5'));
  assert.ok(card.includes('Đáng quay lại'));
  assert.ok(card.includes('Né giờ đông'));

  // Clicking same star/tags again clears & prunes placePrefs
  a.click({ dataset: { ratePlace: pid, rateWho: 'my', rateVal: '5' } });
  a.click({ dataset: { ratePlace: pid, rateWho: 'partner', rateVal: '4' } });
  a.click({ dataset: { tagPlace: pid, quickTag: 'Đáng quay lại' } });
  a.click({ dataset: { tagPlace: pid, quickTag: 'Né giờ đông' } });
  assert.equal(a.run(`'${pid}' in data.placePrefs`), false);
});

test('P3-13: static URL hash poll (#poll=...) encodes, decodes, guards malformed input, votes & builds Zalo message', () => {
  const custom = {
    id: 'local-cafe-99',
    name: 'Cà Phê Sân Vườn',
    area: 'Quận 3',
    address: '99 Tú Xương',
    dishes: ['Cà phê muối', 'Trà đào'],
    budgetMin: 35000,
    budgetMax: 55000,
    curated: false,
  };
  const token = core.encodePollPayload([catalogPlaces[0], catalogPlaces[1], custom], 'Tối thứ 6 đi đâu?');
  assert.ok(token.length > 20 && token.length < 600);

  const decoded = core.decodePollPayload('#poll=' + token);
  assert.ok(decoded);
  assert.equal(decoded.title, 'Tối thứ 6 đi đâu?');
  assert.equal(decoded.ids.length, 3);

  // Even without custom place in local catalog, friend sees all 3 places cleanly
  const resolved = core.resolvePollPlaces(decoded, catalogPlaces);
  assert.equal(resolved.length, 3);
  assert.equal(resolved[2].name, 'Cà Phê Sân Vườn');

  const msg = core.buildPollVoteMessage(decoded.title, resolved[0]);
  assert.ok(msg.includes('Tối thứ 6 đi đâu?') && msg.includes(catalogPlaces[0].name));

  // Malformed or oversized hashes return null safely
  assert.equal(core.decodePollPayload('#poll=!!!invalid!!!'), null);
  assert.equal(core.decodePollPayload('#poll=' + 'a'.repeat(5000)), null);
  assert.equal(core.decodePollPayload('#poll='), null);

  // App renders poll banner when hash is present
  const a = createAppHarness();
  a.setHash('#poll=' + token);
  a.run('readPollFromHash(); render();');
  const htmlOut = a.element('#app').innerHTML;
  assert.ok(htmlOut.includes('pollBanner'));
  assert.ok(htmlOut.includes('Tối thứ 6 đi đâu?'));
  assert.ok(htmlOut.includes(catalogPlaces[0].name));
  assert.ok(htmlOut.includes('Cà Phê Sân Vườn'));
});
