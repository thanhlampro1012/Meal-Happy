/* Happy Meal — pure core utilities (UMD: works in browser & Node tests) */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.HappyMealCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const AREAS = ['Quận 1', 'Quận 3', 'Quận 5', 'Gò Vấp', 'Tân Bình'];
  const KINDS = {
    food: 'Ăn uống',
    coffee: 'Cà phê',
    dessert: 'Tráng miệng',
    drinks: 'Đồ uống',
  };
  const KIND_EMOJI = {
    food: '🍜',
    coffee: '☕',
    dessert: '🍧',
    drinks: '🧋',
  };
  const FAVORITE_CATEGORIES = ['Món chính', 'Ăn vặt', 'Đồ uống', 'Tráng miệng', 'Khác'];
  const QUICK_PLACE_TAGS = ['Đáng quay lại', 'Né giờ đông', 'Quán ruột', 'Hợp hẹn hò'];
  const BUDGET_OPTIONS = [30000, 50000, 70000, 100000, 150000, 200000, 300000, 500000, 1000000];

  const CUISINES = {
    'com-tam': 'Cơm tấm',
    com: 'Cơm / cơm nhà',
    xoi: 'Xôi',
    'banh-bao': 'Bánh bao',
    bun: 'Bún',
    'bun-bo': 'Bún bò',
    pho: 'Phở',
    'hu-tieu': 'Hủ tiếu',
    'banh-mi': 'Bánh mì',
    'banh-cuon': 'Bánh cuốn',
    'banh-xeo': 'Bánh xèo',
    mi: 'Mì',
    'banh-canh': 'Bánh canh',
    'chao-sup': 'Cháo / súp',
    lau: 'Lẩu',
    nuong: 'Đồ nướng',
    oc: 'Ốc',
    'hai-san': 'Hải sản',
    chay: 'Món chay',
    nhat: 'Món Nhật',
    han: 'Món Hàn',
    thai: 'Món Thái',
    hoa: 'Món Hoa',
    au: 'Món Âu',
    pizza: 'Pizza',
    burger: 'Burger',
    'banh-trang': 'Bánh tráng',
    'an-vat': 'Ăn vặt',
    che: 'Chè',
    kem: 'Kem',
    'banh-ngot': 'Bánh ngọt',
    'banh-flan': 'Bánh flan',
    'trai-cay-to': 'Trái cây tô',
    'xoi-xoai': 'Xôi xoài',
    'kem-bo': 'Kem bơ',
    'kem-dua': 'Kem dừa',
    'sua-chua': 'Sữa chua / yaourt',
    'nuoc-ep': 'Nước ép',
    'sinh-to': 'Sinh tố',
    'tra-trai-cay': 'Trà trái cây',
    matcha: 'Matcha',
    'cold-brew': 'Cold brew',
    'ca-phe': 'Cà phê',
    'tra-sua': 'Trà sữa',
    'do-uong': 'Đồ uống',
    khac: 'Món khác',
  };

  const CUISINE_ID_SET = new Set(Object.keys(CUISINES));

  const KIND_CUISINES = {
    food: [
      'com-tam', 'com', 'xoi', 'banh-bao', 'bun', 'bun-bo', 'pho', 'hu-tieu',
      'banh-mi', 'banh-cuon', 'banh-xeo', 'mi', 'banh-canh', 'chao-sup', 'lau',
      'nuong', 'oc', 'hai-san', 'chay', 'nhat', 'han', 'thai', 'hoa', 'au',
      'pizza', 'burger', 'banh-trang', 'an-vat', 'khac',
    ],
    coffee: ['ca-phe', 'cold-brew', 'matcha', 'tra-trai-cay', 'banh-ngot', 'do-uong'],
    dessert: ['che', 'banh-flan', 'kem', 'kem-dua', 'kem-bo', 'trai-cay-to', 'xoi-xoai', 'sua-chua', 'banh-ngot'],
    drinks: ['tra-sua', 'tra-trai-cay', 'nuoc-ep', 'sinh-to', 'matcha', 'ca-phe', 'do-uong'],
  };

  const ALL_POPULAR = [
    'com-tam', 'bun', 'pho', 'com', 'banh-mi', 'che', 'banh-flan',
    'kem', 'trai-cay-to', 'xoi-xoai', 'ca-phe', 'tra-sua', 'nuoc-ep',
  ];

  // Every fill/text pair exceeds WCAG AA 5.5:1 contrast and harmonizes with green-cream theme.
  const WHEEL_PALETTE = [
    { fill: '#216c52', text: '#ffffff' },
    { fill: '#e8cfa0', text: '#1e3328' },
    { fill: '#46735d', text: '#ffffff' },
    { fill: '#e5b398', text: '#1e3328' },
    { fill: '#385f6e', text: '#ffffff' },
    { fill: '#d8e2ce', text: '#1e3328' },
  ];

  const CUISINE_RULES = [
    ['banh-flan', /\b(banh flan|banh plan|caramel custard)\b/],
    ['trai-cay-to', /\b(trai cay to|trai cay dam|fruit bowl)\b/],
    ['xoi-xoai', /\bxoi xoai\b/],
    ['kem-bo', /\bkem bo\b/],
    ['kem-dua', /\bkem dua\b/],
    ['sua-chua', /\b(sua chua|yaourt|yogurt)\b/],
    ['nuoc-ep', /\bnuoc ep\b/],
    ['sinh-to', /\bsinh to\b/],
    ['tra-trai-cay', /\b(tra trai cay|tra dao|tra vai|tra dau|tra mang cau|tra dao cam sa)\b/],
    ['matcha', /\bmatcha\b/],
    ['cold-brew', /\bcold brew\b/],
    ['xoi', /\bxoi\b/],
    ['banh-bao', /\bbanh (bao|gio)\b/],
    ['com-tam', /\bcom tam\b/],
    ['com', /\bcom\b/],
    ['bun', /\bbun\b/],
    ['bun-bo', /\bbun bo\b/],
    ['pho', /\bpho (bo|ga|nam|tai|vien|kho|tron|cuon)\b|^pho\b/],
    ['hu-tieu', /\bhu tieu\b/],
    ['banh-mi', /\bbanh mi\b/],
    ['banh-cuon', /\bbanh cuon\b/],
    ['banh-xeo', /\bbanh xeo\b/],
    ['mi', /\bmi (quang|ga|vit|hoanh thanh|sui cao|xao|tron|cay|udon|ramen)\b|\bramen\b|\budon\b/],
    ['banh-canh', /\bbanh canh\b/],
    ['chao-sup', /\b(chao|sup)\b/],
    ['lau', /\blau\b/],
    ['nuong', /\b(nuong|bbq|barbecue)\b/],
    ['oc', /\boc\b/],
    ['hai-san', /\b(hai san|tom|cua|ghe|ngheu|so diep|hau)\b/],
    ['chay', /\b(chay|vegetarian|vegan)\b/],
    ['nhat', /\b(sushi|sashimi|ramen|udon|nhat|omakase)\b/],
    ['han', /\b(kimchi|tokbokki|tteokbokki|bibimbap|han quoc)\b/],
    ['thai', /\b(pad thai|tom yum|thai)\b/],
    ['hoa', /\b(dim sum|dimsum|sui cao|hoanh thanh|vit quay|quang dong)\b/],
    ['au', /\b(steak|pasta|risotto|tasting menu|au|phap)\b/],
    ['pizza', /\bpizza\b/],
    ['burger', /\b(burger|hamburger)\b/],
    ['banh-trang', /\bbanh trang\b/],
    ['an-vat', /\b(an vat|ca vien|bot chien|goi cuon|banh trang|pha lau|xien que)\b/],
    ['che', /\bche\b/],
    ['kem', /\b(kem|gelato|ice cream)\b/],
    ['banh-ngot', /\b(banh ngot|tiramisu|croissant|cheesecake|banh chocolate|banh su|banh flan)\b/],
    ['ca-phe', /\b(ca phe|coffee|cappuccino|espresso|cold brew)\b/],
    ['tra-sua', /\btra sua\b/],
    ['do-uong', /\b(tra|nuoc ep|sinh to|cocktail|soda|cacao|chocolate nong)\b/],
  ];

  const CLOCK_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
  const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[c]));
  }

  function money(n) {
    return Number(n || 0).toLocaleString('vi-VN') + ' ₫';
  }

  function norm(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase();
  }

  function normalizeQuery(value) {
    return norm(String(value || '').trim())
      .replace(/\bq\.?\s*(\d{1,2})\b/g, 'quan $1')
      .replace(/\s+/g, ' ');
  }

  function isSafeHttpsUrl(value) {
    if (typeof value !== 'string' || !value || value.length > 2048) return false;
    try {
      const u = new URL(value);
      return u.protocol === 'https:' && !u.username && !u.password && !u.port;
    } catch {
      return false;
    }
  }

  function isSafeMapsUrl(value) {
    if (!isSafeHttpsUrl(value)) return false;
    try {
      const u = new URL(value);
      if (u.hostname === 'maps.app.goo.gl') return u.pathname.length > 1;
      if (u.hostname === 'goo.gl') return u.pathname.startsWith('/maps/');
      if (u.hostname === 'maps.google.com') return true;
      if (['google.com', 'www.google.com', 'google.com.vn', 'www.google.com.vn'].includes(u.hostname)) {
        return u.pathname === '/maps' || u.pathname.startsWith('/maps/');
      }
      return false;
    } catch {
      return false;
    }
  }

  function mapUrl(place) {
    const direct = String(place?.mapUrl || '').trim();
    if (direct && isSafeMapsUrl(direct)) return direct;
    return 'https://www.google.com/maps/search/?api=1&query=' +
      encodeURIComponent(String(place?.name || '') + ' ' + String(place?.address || ''));
  }

  function getCuisineIds(place) {
    const supplied = (place?.cuisineTags || []).filter(id => CUISINE_ID_SET.has(id));
    const selected = new Set(supplied);
    if (!supplied.length) {
      const fields = [place?.name || '', ...(place?.dishes || []), ...(place?.tags || [])];
      for (const [id, pattern] of CUISINE_RULES) {
        if (id === 'pho') {
          if (fields.some(field => {
            const original = String(field || '').normalize('NFC').toLowerCase();
            if (/(^|\s)phở(?=\s|$|[.,;:/()-])/u.test(original)) return true;
            return !/(^|\s)phố(?=\s|$|[.,;:/()-])/u.test(original) && pattern.test(norm(field));
          })) selected.add(id);
        } else if (fields.some(field => {
          const text = id === 'mi' ? norm(field).replace(/\bbanh mi\b/g, 'banh') : norm(field);
          return pattern.test(text) || (id === 'mi' && text.trim() === 'mi');
        })) {
          selected.add(id);
        }
      }
    }
    if (selected.has('com-tam')) selected.add('com');
    if (selected.has('bun-bo')) selected.add('bun');
    if (place?.kind === 'coffee') selected.add('ca-phe');
    if (place?.kind === 'drinks') selected.add('do-uong');
    return selected.size ? [...selected] : ['khac'];
  }

  function cuisineLabels(place) {
    return getCuisineIds(place).map(id => CUISINES[id] || id);
  }

  function personalRatingAvg(pref) {
    if (!pref || typeof pref !== 'object') return 0;
    const my = Number(pref.myRating || 0);
    const partner = Number(pref.partnerRating || 0);
    if (my > 0 && partner > 0) return Math.round(((my + partner) / 2) * 10) / 10;
    if (my > 0) return my;
    if (partner > 0) return partner;
    return 0;
  }

  function isStarredPlace(pref) {
    if (!pref || typeof pref !== 'object') return false;
    const tags = Array.isArray(pref.tags) ? pref.tags : [];
    return tags.includes('Đáng quay lại') || tags.includes('Quán ruột') || personalRatingAvg(pref) >= 4;
  }

  function prunePlacePref(pref) {
    if (!pref || typeof pref !== 'object') return null;
    const myRating = Number.isInteger(pref.myRating) && pref.myRating >= 1 && pref.myRating <= 5 ? pref.myRating : 0;
    const partnerRating = Number.isInteger(pref.partnerRating) && pref.partnerRating >= 1 && pref.partnerRating <= 5 ? pref.partnerRating : 0;
    const tags = Array.isArray(pref.tags)
      ? [...new Set(pref.tags.filter(t => typeof t === 'string' && t.trim() && t.length <= 60).map(t => t.trim()))].slice(0, 10)
      : [];
    if (!myRating && !partnerRating && !tags.length) return null;
    return { myRating, partnerRating, tags };
  }

  function filterPlaces(places, filters, options = {}) {
    const saved = !!options.saved;
    const savedIds = options.savedIds || [];
    const placePrefs = options.placePrefs || {};
    const f = filters || {};
    const rawQuery = String(f.q || '');
    const query = normalizeQuery(rawQuery);
    const districts = [...query.matchAll(/\bquan\s+(\d{1,2})\b/g)].map(m => m[1]);
    // Keep diacritic precision: “phở” shouldn't match “Thành phố” or “phô mai”, and explicit “phố” shouldn't match “phở”.
    const rawLower = rawQuery.normalize('NFC').toLowerCase();
    const lookingForStreetPho = /(^|\s)phố(?=\s|$)/u.test(rawLower);
    const lookingForPho = /\bpho\b(?!\s+mai)/.test(query) && !lookingForStreetPho;
    const remaining = query.replace(/\bquan\s+\d{1,2}\b/g, ' ');
    const terms = (lookingForPho ? remaining.replace(/\bpho\b/g, ' ') : remaining).split(' ').filter(Boolean);

    const activeCuisines = Array.isArray(f.cuisines) && f.cuisines.length
      ? f.cuisines.filter(Boolean)
      : (f.cuisine ? [f.cuisine] : []);
    const budget = Number(f.budget || 0);
    const people = Number(f.people || 1) >= 2 ? 2 : 1;

    const list = (places || []).filter(place => {
      if (!saved && !AREAS.includes(place.area)) return false;
      if (saved && !savedIds.includes(place.id)) return false;
      if (f.area && place.area !== f.area) return false;
      if (f.kind && place.kind !== f.kind) return false;
      if (districts.some(d => !new RegExp('\\bquan\\s+' + d + '\\b').test(normalizeQuery(place.area)))) return false;
      const placeCuisines = getCuisineIds(place);
      if (lookingForPho && !placeCuisines.includes('pho')) return false;
      if (lookingForStreetPho) {
        const rawText = [place.name, place.area, place.address, ...(place.dishes || []), ...(place.tags || [])].join(' ').normalize('NFC').toLowerCase();
        if (!/(^|[\s,./(-])phố(?=$|[\s,./)-])/u.test(rawText)) return false;
      }
      if (activeCuisines.length && !activeCuisines.some(id => placeCuisines.includes(id))) return false;
      if (budget > 0 && (!(place.budgetMax > 0) || place.budgetMax * people > budget)) return false;
      if (terms.length) {
        const text = normalizeQuery([
          place.name,
          place.area,
          place.address,
          ...(place.dishes || []),
          ...(place.tags || []),
          ...cuisineLabels(place),
        ].join(' '));
        if (!terms.every(term => text.includes(term))) return false;
      }
      return true;
    });

    const sort = f.sort || 'recommended';
    if (sort === 'budget') {
      list.sort((a, b) =>
        (a.budgetMax > 0 ? a.budgetMax : Infinity) - (b.budgetMax > 0 ? b.budgetMax : Infinity)
        || (a.budgetMin || 0) - (b.budgetMin || 0)
        || a.name.localeCompare(b.name, 'vi')
      );
    } else if (sort === 'rating') {
      const scoreOf = p => {
        const personal = personalRatingAvg(placePrefs[p.id]);
        if (personal > 0) return personal;
        return typeof p.community?.score === 'number' ? p.community.score : -1;
      };
      list.sort((a, b) =>
        scoreOf(b) - scoreOf(a)
        || (b.community?.count ?? 0) - (a.community?.count ?? 0)
        || a.name.localeCompare(b.name, 'vi')
      );
    } else if (sort === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true }));
    } else if (!saved && ['dessert', 'coffee', 'drinks'].includes(f.kind)) {
      list.sort((a, b) =>
        (a.budgetMax > 0 ? a.budgetMax : Infinity) - (b.budgetMax > 0 ? b.budgetMax : Infinity)
        || a.name.localeCompare(b.name, 'vi')
      );
    }
    return list;
  }

  /* ── Validation & Orphan Cleanup ── */

  function isValidDateString(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const d = new Date(value + 'T00:00:00Z');
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
  }

  function hasForbiddenKeys(obj) {
    return Object.keys(obj).some(k => FORBIDDEN_KEYS.has(k));
  }

  function validPhotos(images) {
    return !!(
      images && typeof images === 'object' && !Array.isArray(images) &&
      !hasForbiddenKeys(images) &&
      Object.entries(images).every(([id, src]) =>
        id && id.length <= 180 && typeof src === 'string' &&
        src.length <= 650000 &&
        /^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(src)
      )
    );
  }

  function validNotebook(book) {
    const record = x => !!(x && typeof x === 'object' && !Array.isArray(x) && !hasForbiddenKeys(x));
    const strings = (xs, maxLen = 500, maxItemLen = 180) =>
      Array.isArray(xs) && xs.length <= maxLen &&
      xs.every(x => typeof x === 'string' && x.length <= maxItemLen);
    const idOk = x => typeof x === 'string' && x.length > 0 && x.length <= 180;
    const moneyOk = x => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 100000000;

    if (!record(book)) return false;
    if (!strings(book.saved, 1000, 180)) return false;
    if (!Array.isArray(book.customPlaces) || book.customPlaces.length > 500) return false;
    for (const p of book.customPlaces) {
      if (!record(p) || !idOk(p.id)) return false;
      if (typeof p.name !== 'string' || !p.name.trim() || p.name.length > 180) return false;
      if (typeof p.address !== 'string' || p.address.length > 500) return false;
      if (typeof p.area !== 'string' || !AREAS.includes(p.area)) return false;
      if (p.kind !== undefined && !Object.prototype.hasOwnProperty.call(KINDS, p.kind)) return false;
      if (p.budgetMin !== undefined || p.budgetMax !== undefined) {
        if (!moneyOk(p.budgetMin) || !moneyOk(p.budgetMax) || p.budgetMin > p.budgetMax) return false;
      }
      if (!strings(p.dishes, 40, 160)) return false;
      if (!strings(p.cuisineTags, 12, 40)) return false;
      if (p.tags !== undefined && !strings(p.tags, 20, 60)) return false;
      if (p.mapUrl !== undefined && p.mapUrl !== '' && typeof p.mapUrl !== 'string') return false;
      if (p.sources !== undefined) {
        if (!Array.isArray(p.sources) || p.sources.length > 12) return false;
        if (!p.sources.every(s => record(s) && typeof s.label === 'string' && typeof s.url === 'string')) return false;
      }
    }

    if (!Array.isArray(book.favorites) || book.favorites.length > 500) return false;
    for (const f of book.favorites) {
      if (!record(f) || !idOk(f.id)) return false;
      if (typeof f.title !== 'string' || !f.title.trim() || f.title.length > 180) return false;
      if (f.category !== undefined && (typeof f.category !== 'string' || f.category.length > 60)) return false;
      if (f.placeId !== undefined && (typeof f.placeId !== 'string' || f.placeId.length > 180)) return false;
      if (f.note !== undefined && (typeof f.note !== 'string' || f.note.length > 3000)) return false;
      if (f.often !== undefined && typeof f.often !== 'boolean') return false;
      if (f.enabled !== undefined && typeof f.enabled !== 'boolean') return false;
    }

    if (!Array.isArray(book.plans) || book.plans.length > 200) return false;
    for (const plan of book.plans) {
      if (!record(plan) || !idOk(plan.id)) return false;
      if (plan.title !== undefined && (typeof plan.title !== 'string' || plan.title.length > 180)) return false;
      if (plan.date !== undefined && plan.date !== '' && !isValidDateString(plan.date)) return false;
      if (plan.time !== undefined && plan.time !== '' && !CLOCK_RE.test(plan.time)) return false;
      if (plan.people !== undefined && (!Number.isInteger(plan.people) || plan.people < 1 || plan.people > 20)) return false;
      if (!Array.isArray(plan.stops) || plan.stops.length > 5) return false;
      for (const st of plan.stops) {
        if (!record(st) || !idOk(st.placeId)) return false;
        if (st.time !== undefined && st.time !== '' && !CLOCK_RE.test(st.time)) return false;
        if (st.note !== undefined && (typeof st.note !== 'string' || st.note.length > 1000)) return false;
      }
    }

    if (book.notes != null) {
      if (!record(book.notes)) return false;
      const entries = Object.entries(book.notes);
      if (entries.length > 1000) return false;
      if (!entries.every(([k, v]) => k.length <= 180 && typeof v === 'string' && v.length <= 5000)) return false;
    }

    if (book.placePrefs != null) {
      if (!record(book.placePrefs)) return false;
      const entries = Object.entries(book.placePrefs);
      if (entries.length > 1000) return false;
      for (const [k, pref] of entries) {
        if (k.length > 180 || !record(pref)) return false;
        if (pref.myRating !== undefined && (typeof pref.myRating !== 'number' || !Number.isFinite(pref.myRating) || pref.myRating < 0 || pref.myRating > 5)) return false;
        if (pref.partnerRating !== undefined && (typeof pref.partnerRating !== 'number' || !Number.isFinite(pref.partnerRating) || pref.partnerRating < 0 || pref.partnerRating > 5)) return false;
        if (pref.tags !== undefined && !strings(pref.tags, 10, 60)) return false;
      }
    }

    if (book.lastWinner != null && (typeof book.lastWinner !== 'string' || book.lastWinner.length > 180)) return false;
    if (book.theme !== undefined && !['system', 'light', 'dark'].includes(book.theme)) return false;

    const totalCount =
      book.customPlaces.length +
      book.saved.length +
      book.favorites.length +
      book.plans.length +
      Object.keys(book.notes || {}).length +
      Object.keys(book.placePrefs || {}).length;
    if (totalCount > 2500) return false;

    return true;
  }

  function removeCustomPlaceRefs(notebook, placeId) {
    const notes = { ...(notebook.notes || {}) };
    delete notes[placeId];
    const placePrefs = { ...(notebook.placePrefs || {}) };
    delete placePrefs[placeId];
    return {
      ...notebook,
      customPlaces: (notebook.customPlaces || []).filter(p => p.id !== placeId),
      saved: (notebook.saved || []).filter(id => id !== placeId),
      notes,
      placePrefs,
      favorites: (notebook.favorites || []).map(f =>
        f.placeId === placeId ? { ...f, placeId: '' } : f
      ),
      plans: (notebook.plans || []).map(plan => ({
        ...plan,
        stops: (plan.stops || []).filter(st => st.placeId !== placeId),
      })),
    };
  }

  /* ── Wheel Math & SVG Rendering ── */

  function randomIndex(length, getRandomValues) {
    if (!Number.isSafeInteger(length) || length < 1 || length > 100000) {
      throw new RangeError('Invalid number of choices');
    }
    if (length === 1) return 0;
    const rng = getRandomValues || (buf => crypto.getRandomValues(buf));
    const bound = Math.floor(4294967296 / length) * length;
    const buffer = new Uint32Array(1);
    for (let i = 0; i < 128; i++) {
      rng(buffer);
      if (buffer[0] < bound) return buffer[0] % length;
    }
    return buffer[0] % length;
  }

  function normalizeAngle(degrees) {
    if (!Number.isFinite(degrees)) throw new RangeError('Invalid angle');
    return ((degrees % 360) + 360) % 360;
  }

  function indexAtPointer(rotation, count) {
    if (!Number.isSafeInteger(count) || count < 1) throw new RangeError('Invalid count');
    const localAngle = normalizeAngle(-rotation);
    return Math.min(count - 1, Math.floor(localAngle / (360 / count)));
  }

  function landingRotation(current, count, selectedIndex, turns = 4) {
    if (!Number.isSafeInteger(count) || count < 1) throw new RangeError('Invalid count');
    if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex >= count) {
      throw new RangeError('Selected index out of bounds');
    }
    const target = normalizeAngle(-((selectedIndex + 0.5) * 360 / count));
    const distance = normalizeAngle(target - normalizeAngle(current));
    return current + turns * 360 + distance;
  }

  function shortWheelLabel(value, limit = 15) {
    const normalized = String(value || '').normalize('NFC').trim();
    const chars = Array.from(normalized);
    return chars.length <= limit ? normalized : chars.slice(0, Math.max(1, limit - 1)).join('') + '…';
  }

  /**
   * Assign colors to N wheel slices so no two adjacent slices (including last & first) share a color.
   */
  function wheelColorsForCount(count, palette = WHEEL_PALETTE) {
    if (!Number.isSafeInteger(count) || count <= 0) return [];
    if (count === 1) return [palette[0]];
    const out = [];
    for (let i = 0; i < count; i++) {
      out.push(palette[i % palette.length]);
    }
    if (count > 2 && out[count - 1].fill === out[0].fill) {
      const prevFill = out[count - 2].fill;
      const firstFill = out[0].fill;
      const alt = palette.find(c => c.fill !== prevFill && c.fill !== firstFill);
      if (alt) out[count - 1] = alt;
    }
    return out;
  }

  function sectorPath(index, count, center = 180, radius = 172) {
    const from = (index * 360 / count - 90) * Math.PI / 180;
    const to = ((index + 1) * 360 / count - 90) * Math.PI / 180;
    const x1 = +(center + radius * Math.cos(from)).toFixed(2);
    const y1 = +(center + radius * Math.sin(from)).toFixed(2);
    const x2 = +(center + radius * Math.cos(to)).toFixed(2);
    const y2 = +(center + radius * Math.sin(to)).toFixed(2);
    const largeArc = 360 / count > 180 ? 1 : 0;
    return `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`;
  }

  function buildWheelSvg(items) {
    const center = 180;
    const radius = 172;
    const count = items.length;
    if (!count) {
      return `<svg viewBox="0 0 360 360" class="wheelSvg" aria-hidden="true">` +
        `<circle cx="${center}" cy="${center}" r="${radius}" fill="#d8e2ce" stroke="#216c52" stroke-width="3"/>` +
        `<text x="${center}" y="${center - 42}" text-anchor="middle" fill="#1e3328" class="wheelLabel">Chưa có món</text></svg>`;
    }
    const colors = wheelColorsForCount(count);
    const fontSize = count <= 6 ? 13 : count <= 10 ? 11.5 : count <= 14 ? 10 : 10;
    const maxChars = count <= 6 ? 16 : count <= 10 ? 13 : 10;
    const slices = items.map((item, i) => {
      const color = colors[i];
      const titleText = esc(item.title);
      if (count === 1) {
        return `<g><circle cx="${center}" cy="${center}" r="${radius}" fill="${color.fill}"/>` +
          `<title>${titleText}</title>` +
          `<text x="${center}" y="${center - 56}" text-anchor="middle" dominant-baseline="middle" fill="${color.text}" font-size="15" class="wheelLabel">${esc(shortWheelLabel(item.title, 20))}</text></g>`;
      }
      const angle = +(((i + 0.5) * 360 / count) - 90).toFixed(2);
      const label = count <= 14 ? shortWheelLabel(item.title, maxChars) : String(i + 1);
      const labelMarkup = count <= 36
        ? `<g transform="translate(${center} ${center}) rotate(${angle})"><text x="${Math.round(radius * 0.89)}" y="0" text-anchor="end" dominant-baseline="middle" fill="${color.text}" font-size="${fontSize}" class="wheelLabel">${esc(label)}</text></g>`
        : '';
      return `<g><path d="${sectorPath(i, count, center, radius)}" fill="${color.fill}" stroke="#ffffff" stroke-width="2"/>` +
        `<title>${titleText}</title>${labelMarkup}</g>`;
    }).join('');
    return `<svg viewBox="0 0 360 360" class="wheelSvg" role="img" aria-label="Vòng quay gồm ${count} món">${slices}` +
      `<circle cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="#216c52" stroke-width="3"/></svg>`;
  }

  /* ── Smart Picker (P3 Feature 11) ── */

  function pickSmartPlace(list, options = {}) {
    if (!Array.isArray(list) || !list.length) return { place: null, resetRecent: false };
    const exclude = new Set(options.excludeIds || []);
    const preferStarred = !!options.preferStarred;
    const placePrefs = options.placePrefs || {};
    const pickIdx = options.randomIndexFn || randomIndex;

    let pool = list.filter(p => !exclude.has(p.id));
    let resetRecent = false;
    if (!pool.length) {
      pool = [...list];
      resetRecent = exclude.size > 0;
    }

    if (preferStarred) {
      const starred = pool.filter(p => isStarredPlace(placePrefs[p.id]));
      if (starred.length) pool = starred;
    }

    const index = pickIdx(pool.length);
    return { place: pool[index] || pool[0], resetRecent };
  }

  /* ── Plans & Vietnam Calendar (.ics) ── */

  function saigonDate(value = new Date()) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(value);
    const part = type => parts.find(item => item.type === type)?.value || '';
    return `${part('year')}-${part('month')}-${part('day')}`;
  }

  function formatSaigonDate(value) {
    if (!isValidDateString(value)) return value || 'Chưa chọn ngày';
    return new Intl.DateTimeFormat('vi-VN', {
      weekday: 'short',
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date(value + 'T12:00:00+07:00'));
  }

  function nextStopTime(stops, fallbackStart = '18:00') {
    const last = stops?.length ? stops[stops.length - 1]?.time : null;
    if (!last) return CLOCK_RE.test(fallbackStart) ? fallbackStart : '18:00';
    if (!CLOCK_RE.test(last)) return null;
    const [hour, minute] = last.split(':').map(Number);
    const current = hour * 60 + minute;
    if (current >= 1439) return null;
    const next = Math.min(current + 90, 1439);
    return String(Math.floor(next / 60)).padStart(2, '0') + ':' + String(next % 60).padStart(2, '0');
  }

  function sortStopsChronologically(stops) {
    return [...(stops || [])]
      .map(s => ({ ...s }))
      .sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
  }

  function validPlanTimes(start, stops) {
    if (!CLOCK_RE.test(start || '') || !Array.isArray(stops) || !stops.length) return false;
    return stops.every((stop, index) =>
      CLOCK_RE.test(stop.time || '') &&
      (index === 0 ? stop.time >= start : stop.time > stops[index - 1].time)
    );
  }

  function planBudgetTotal(plan, placesById) {
    const people = Number.isInteger(plan?.people) && plan.people >= 1 && plan.people <= 20 ? plan.people : 2;
    const findPlace = typeof placesById === 'function' ? placesById : id => placesById?.[id];
    return (plan?.stops || []).reduce((sum, st) => sum + ((findPlace(st.placeId)?.budgetMax || 0) * people), 0);
  }

  function icsEsc(s) {
    return String(s || '')
      .replace(/\\/g, '\\\\')
      .replace(/\r?\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');
  }

  function icsUtc(d) {
    return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  }

  function foldIcsLine(line) {
    const encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
    const byteLen = ch => encoder ? encoder.encode(ch).length : unescape(encodeURIComponent(ch)).length;
    const chunks = [];
    let current = '';
    let bytes = 0;
    for (const ch of line) {
      const n = byteLen(ch);
      if (bytes + n > 73) {
        chunks.push(current);
        current = ' ';
        bytes = 1;
      }
      current += ch;
      bytes += n;
    }
    chunks.push(current);
    return chunks.join('\r\n');
  }

  function calendarFile(plan, places) {
    const findPlace = id => (places || []).find(p => p.id === id);
    const date = isValidDateString(plan?.date) ? plan.date : saigonDate();
    const startTime = CLOCK_RE.test(plan?.time) ? plan.time : '18:00';
    const stops = plan?.stops || [];
    const start = new Date(`${date}T${startTime}:00+07:00`);
    const lastStop = stops[stops.length - 1];
    const lastClock = CLOCK_RE.test(lastStop?.time) ? lastStop.time : startTime;
    const lastStart = new Date(`${date}T${lastClock}:00+07:00`);
    const end = new Date(Math.max(start.getTime() + 7200000, lastStart.getTime() + 5400000));
    const first = findPlace(stops[0]?.placeId);
    const people = Number.isInteger(plan?.people) && plan.people >= 1 ? plan.people : 2;
    const descLines = [
      `${plan?.title || 'Lịch hẹn Happy Meal'} (${people} người)`,
      `${formatSaigonDate(date)} · ${startTime} (giờ Việt Nam)`,
      ...stops.map(s => {
        const p = findPlace(s.placeId);
        return `${s.time || startTime} · ${p?.name || 'Địa điểm đã xóa'}${p?.address ? ' — ' + p.address : ''}${p ? '\n' + mapUrl(p) : ''}`;
      }),
    ];
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Happy Meal//Datebook VI//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:${String(plan?.id || 'plan').replace(/[^A-Za-z0-9_-]/g, '')}@happy-meal`,
      `DTSTAMP:${icsUtc(new Date())}`,
      `DTSTART:${icsUtc(start)}`,
      `DTEND:${icsUtc(end)}`,
      `SUMMARY:${icsEsc(plan?.title || 'Lịch hẹn Happy Meal')}`,
      `DESCRIPTION:${icsEsc(descLines.join('\n\n'))}`,
      `LOCATION:${icsEsc(first ? [first.name, first.address].filter(Boolean).join(', ') : 'TP. Hồ Chí Minh')}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ];
    return lines.map(foldIcsLine).join('\r\n') + '\r\n';
  }

  /* ── Static URL Hash Poll (#poll=...) (P3 Feature 13) ── */

  const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

  function utf8ToBytes(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    const encoded = unescape(encodeURIComponent(str));
    const out = new Uint8Array(encoded.length);
    for (let i = 0; i < encoded.length; i++) out[i] = encoded.charCodeAt(i);
    return out;
  }

  function bytesToUtf8(bytes) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder().decode(bytes);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return decodeURIComponent(escape(bin));
  }

  function utf8ToBase64Url(str) {
    const bytes = utf8ToBytes(str);
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
      const a = bytes[i];
      const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
      const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
      const triple = (a << 16) | (b << 8) | c;
      out += B64_CHARS[(triple >> 18) & 63];
      out += B64_CHARS[(triple >> 12) & 63];
      if (i + 1 < bytes.length) out += B64_CHARS[(triple >> 6) & 63];
      if (i + 2 < bytes.length) out += B64_CHARS[triple & 63];
    }
    return out;
  }

  function base64UrlToUtf8(b64url) {
    if (typeof b64url !== 'string' || !/^[A-Za-z0-9_-]+$/.test(b64url) || b64url.length % 4 === 1) return null;
    const out = [];
    for (let i = 0; i < b64url.length; i += 4) {
      const c0 = B64_CHARS.indexOf(b64url[i]);
      const c1 = B64_CHARS.indexOf(b64url[i + 1]);
      const has2 = i + 2 < b64url.length;
      const has3 = i + 3 < b64url.length;
      const c2 = has2 ? B64_CHARS.indexOf(b64url[i + 2]) : 0;
      const c3 = has3 ? B64_CHARS.indexOf(b64url[i + 3]) : 0;
      const triple = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
      out.push((triple >> 16) & 255);
      if (has2) out.push((triple >> 8) & 255);
      if (has3) out.push(triple & 255);
    }
    try {
      return bytesToUtf8(new Uint8Array(out));
    } catch {
      return null;
    }
  }

  function encodePollPayload(places, title = 'Hôm nay đi quán nào?') {
    const valid = (places || []).filter(Boolean).slice(0, 3);
    if (valid.length < 2) return '';
    const cleanTitle = String(title || 'Hôm nay đi quán nào?').trim().slice(0, 100) || 'Hôm nay đi quán nào?';
    const ids = [];
    const custom = [];
    for (const p of valid) {
      ids.push(String(p.id).slice(0, 120));
      if (String(p.id).startsWith('local-') || !p.curated) {
        custom.push({
          id: String(p.id).slice(0, 120),
          n: String(p.name || '').slice(0, 120),
          a: String(p.area || '').slice(0, 40),
          ad: String(p.address || '').slice(0, 180),
          d: (p.dishes || []).slice(0, 3).map(x => String(x).slice(0, 60)),
          b1: Number(p.budgetMin || 0),
          b2: Number(p.budgetMax || 0),
        });
      }
    }
    const payload = custom.length ? { v: 1, t: cleanTitle, ids, c: custom } : { v: 1, t: cleanTitle, ids };
    return utf8ToBase64Url(JSON.stringify(payload));
  }

  function decodePollPayload(hashOrToken) {
    const raw = String(hashOrToken || '').trim();
    const token = raw.startsWith('#poll=') ? raw.slice(6) : raw.startsWith('poll=') ? raw.slice(5) : raw;
    if (!token || token.length > 4096) return null;
    try {
      const jsonText = base64UrlToUtf8(token);
      if (!jsonText) return null;
      const obj = JSON.parse(jsonText);
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
      if (!Array.isArray(obj.ids) || obj.ids.length < 2 || obj.ids.length > 3) return null;
      const ids = obj.ids.filter(id => typeof id === 'string' && id.length > 0 && id.length <= 120);
      if (ids.length < 2) return null;
      const title = typeof obj.t === 'string' && obj.t.trim()
        ? obj.t.trim().slice(0, 100)
        : 'Hôm nay đi quán nào?';
      const customMap = Object.create(null);
      if (Array.isArray(obj.c)) {
        for (const item of obj.c.slice(0, 3)) {
          if (!item || typeof item !== 'object' || typeof item.id !== 'string' || typeof item.n !== 'string') continue;
          const b1 = Number(item.b1 || 0);
          const b2 = Number(item.b2 || 0);
          customMap[item.id] = {
            id: item.id.slice(0, 120),
            name: item.n.slice(0, 120),
            area: AREAS.includes(item.a) ? item.a : String(item.a || '').slice(0, 40),
            address: String(item.ad || '').slice(0, 180),
            dishes: Array.isArray(item.d) ? item.d.slice(0, 3).map(x => String(x).slice(0, 60)) : [],
            budgetMin: Number.isFinite(b1) && b1 >= 0 ? b1 : 0,
            budgetMax: Number.isFinite(b2) && b2 >= 0 ? b2 : 0,
          };
        }
      }
      return { token, title, ids, customMap };
    } catch {
      return null;
    }
  }

  function resolvePollPlaces(decoded, catalogAndCustom) {
    if (!decoded) return [];
    const list = catalogAndCustom || [];
    const seen = new Set();
    const result = [];
    for (const id of decoded.ids) {
      if (seen.has(id)) continue;
      seen.add(id);
      const found = list.find(p => p.id === id) || decoded.customMap[id];
      if (found) result.push(found);
    }
    return result;
  }

  function buildPollVoteMessage(pollTitle, place) {
    if (!place) return '';
    const price = place.budgetMax ? ` (${money(place.budgetMin)}–${money(place.budgetMax)}/người)` : '';
    return `[${pollTitle}] Mình chốt: ${place.name} (${place.area}) — ${place.address}${price} 🍽️`;
  }

  return {
    AREAS,
    KINDS,
    KIND_EMOJI,
    FAVORITE_CATEGORIES,
    QUICK_PLACE_TAGS,
    BUDGET_OPTIONS,
    CUISINES,
    KIND_CUISINES,
    ALL_POPULAR,
    WHEEL_PALETTE,
    esc,
    money,
    norm,
    normalizeQuery,
    isSafeHttpsUrl,
    isSafeMapsUrl,
    mapUrl,
    getCuisineIds,
    cuisineLabels,
    personalRatingAvg,
    isStarredPlace,
    prunePlacePref,
    filterPlaces,
    isValidDateString,
    validPhotos,
    validNotebook,
    removeCustomPlaceRefs,
    randomIndex,
    normalizeAngle,
    indexAtPointer,
    landingRotation,
    shortWheelLabel,
    wheelColorsForCount,
    sectorPath,
    buildWheelSvg,
    pickSmartPlace,
    saigonDate,
    formatSaigonDate,
    nextStopTime,
    sortStopsChronologically,
    validPlanTimes,
    planBudgetTotal,
    calendarFile,
    encodePollPayload,
    decodePollPayload,
    resolvePollPlaces,
    buildPollVoteMessage,
  };
});
