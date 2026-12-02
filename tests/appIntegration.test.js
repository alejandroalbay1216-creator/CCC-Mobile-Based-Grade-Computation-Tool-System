const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const engineCode = fs.readFileSync(path.join(ROOT, 'js', 'gradeEngine.js'), 'utf8');
const appCode = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');

function createMockElement(tag, id, attrs = {}) {
  const classes = new Set((attrs.class || '').split(/\s+/).filter(Boolean));
  const listeners = new Map();
  const children = [];
  let _innerHTML = '';

  const dataset = { ...attrs.dataset };
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('data-')) {
      const key = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      dataset[key] = String(v);
    }
  }

  const el = {
    tagName: tag.toUpperCase(),
    id: id || '',
    value: attrs.value !== undefined ? String(attrs.value) : '',
    textContent: '',
    disabled: Boolean(attrs.disabled),
    style: {},
    dataset,
    attributes: { ...attrs },
    children,
    classList: {
      add: (...cls) => cls.forEach((c) => classes.add(c)),
      remove: (...cls) => cls.forEach((c) => classes.delete(c)),
      toggle: (c, force) => {
        if (force === undefined) {
          if (classes.has(c)) { classes.delete(c); return false; }
          classes.add(c); return true;
        }
        if (force) classes.add(c);
        else classes.delete(c);
        return Boolean(force);
      },
      contains: (c) => classes.has(c),
    },
    get className() {
      return Array.from(classes).join(' ');
    },
    set className(val) {
      classes.clear();
      String(val).split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
    },
    get innerHTML() {
      return _innerHTML;
    },
    set innerHTML(val) {
      _innerHTML = String(val);
      children.length = 0;
    },
    setAttribute: (k, v) => {
      el.attributes[k] = String(v);
      if (k.startsWith('data-')) {
        const key = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        el.dataset[key] = String(v);
      }
    },
    appendChild: (child) => {
      children.push(child);
      return child;
    },
    addEventListener: (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatchEvent: (event) => {
      const ev = typeof event === 'string' ? { type: event, target: el, preventDefault() {} } : event;
      if (!ev.target) ev.target = el;
      if (!ev.preventDefault) ev.preventDefault = () => {};
      const list = listeners.get(ev.type) || [];
      for (const fn of list) fn(ev);
    },
    click: () => el.dispatchEvent({ type: 'click', target: el, preventDefault() {} }),
    querySelector: (sel) => findInTree(el, sel)[0] || null,
    querySelectorAll: (sel) => findInTree(el, sel),
  };

  return el;
}

function matchesSelector(el, sel) {
  if (!el) return false;
  if (sel.startsWith('#')) return el.id === sel.slice(1);
  if (sel.startsWith('.')) return el.classList.contains(sel.slice(1));
  const attrMatch = sel.match(/^\[([^=\]]+)="([^"]+)"\]$/);
  if (attrMatch) return el.attributes[attrMatch[1]] === attrMatch[2];
  return false;
}

function findInTree(root, sel) {
  const results = [];
  for (const child of root.children) {
    if (matchesSelector(child, sel)) results.push(child);
    results.push(...findInTree(child, sel));
  }
  return results;
}

test('All DOM IDs referenced in app.js exist in index.html', () => {
  const idRefs = [...appCode.matchAll(/document\.getElementById\('([^']+)'\)/g)].map((m) => m[1]);
  assert.ok(idRefs.length > 20, 'Expected getElementById references in app.js');
  for (const id of idRefs) {
    assert.ok(
      html.includes(`id="${id}"`),
      `Missing element id="${id}" in index.html`
    );
  }
});

test('HTML contains City-College-of-Calamba.png logo, locked 60% card, and no US/Letter scale', () => {
  assert.ok(html.includes('City-College-of-Calamba.png'));
  assert.ok(html.includes('60% (Locked)'));
  assert.ok(!html.includes('passingGradeInput'));
  assert.ok(!html.includes('scaleModeSelect'));
  assert.ok(!html.includes('4.0 GPA'));
  assert.ok(!html.includes('Letter Grade'));
});

test('End-to-end app.js integration: Activities -> Compute -> Subjects -> What-If -> Scale', () => {
  const byId = new Map();
  const rootEl = createMockElement('html', '');

  // Register elements referenced by index.html & app.js
  const knownIds = [
    'themeToggle', 'themeIconSun', 'themeIconMoon',
    'prelimInput', 'midtermInput', 'finalInput',
    'prelimSlider', 'midtermSlider', 'finalSlider',
    'heroRingProgress', 'heroTotalGrade', 'heroStatusBadge',
    'heroPrimaryLabel', 'heroPrimaryValue', 'heroSecondaryText', 'heroFormulaSum',
    'barPrelim', 'barMidterm', 'barFinal',
    'wPrelim', 'wMidterm', 'wFinal',
    'prelimContribText', 'midtermContribText', 'finalContribText',
    'clearComputeBtn', 'openSaveModalBtn',
    'gwaPhValue', 'gwaPercentSub', 'gwaPassedCount', 'gwaFailedCount',
    'subjectsList', 'loadSampleBtn', 'addSubjectDirectBtn',
    'wiPrelim', 'wiMidterm', 'wiTarget', 'syncFromComputeBtn', 'targetPresets',
    'whatifResultCard', 'wiRequiredScore', 'wiMessage', 'wiStanding', 'wiMaxPossible',
    'scaleTableBody',
    'subjectModalBackdrop', 'modalTitle', 'closeModalBtn', 'subjectForm',
    'editSubjectId', 'subCodeInput', 'subUnitsInput',
    'subPrelimInput', 'subMidtermInput', 'subFinalInput', 'modalPreview',
    'toast', 'sub-prelim', 'sub-midterm', 'sub-final',
  ];

  knownIds.forEach((id) => {
    const tag = id === 'scaleTableBody' ? 'tbody' : id === 'subjectForm' ? 'form' : 'div';
    const attrs = id === 'wiTarget' ? { value: '60' } : {};
    const node = createMockElement(tag, id, attrs);
    byId.set(id, node);
    rootEl.appendChild(node);
  });

  // Navigation items
  const navItems = ['compute', 'subjects', 'whatif', 'scale'].map((tab) => {
    const nav = createMockElement('button', `nav-${tab}`, {
      class: tab === 'compute' ? 'nav-item active' : 'nav-item',
      'data-tab': tab,
    });
    const panel = createMockElement('section', `tab-${tab}`, {
      class: tab === 'compute' ? 'tab-panel active' : 'tab-panel',
    });
    byId.set(nav.id, nav);
    byId.set(panel.id, panel);
    return nav;
  });
  const tabPanels = ['compute', 'subjects', 'whatif', 'scale'].map((tab) => byId.get(`tab-${tab}`));

  // Stepper buttons & activity toggles
  const stepBtns = [
    { delta: '-1', target: 'prelimInput' },
    { delta: '1', target: 'prelimInput' },
  ].map((s) => createMockElement('button', '', { class: 'step-btn', 'data-step': s.delta, 'data-target': s.target }));

  const toggleSubs = ['prelim', 'midterm', 'final'].map((p) => {
    const btn = createMockElement('button', '', { class: 'toggle-sub', 'data-period': p });
    byId.set(`toggle-${p}`, btn);
    return btn;
  });

  // Target presets in What-If
  const wiPresets = ['60', '70', '80', '88', '96'].map((val) => {
    const chip = createMockElement('button', '', {
      class: val === '60' ? 'preset-chip active' : 'preset-chip',
      'data-target': val,
    });
    byId.get('targetPresets').appendChild(chip);
    return chip;
  });

  const storage = new Map();
  const context = {
    window: null,
    globalThis: null,
    console,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    JSON,
    Date,
    setTimeout: (fn) => 1,
    clearTimeout: () => {},
    Event: function (type) { this.type = type; },
    navigator: {},
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
    },
    document: {
      documentElement: rootEl,
      getElementById: (id) => byId.get(id) || null,
      createElement: (tag) => createMockElement(tag, ''),
      querySelector: (sel) => {
        const m = sel.match(/^\.toggle-sub\[data-period="([^"]+)"\]$/);
        if (m) return byId.get(`toggle-${m[1]}`) || null;
        return null;
      },
      querySelectorAll: (sel) => {
        if (sel === '.nav-item') return navItems;
        if (sel === '.tab-panel') return tabPanels;
        if (sel === '.step-btn') return stepBtns;
        if (sel === '.toggle-sub') return toggleSubs;
        if (sel === '.preset-chip') return wiPresets;
        return [];
      },
    },
  };
  context.window = context;
  context.window.location = { protocol: 'file:' };
  context.globalThis = context;

  vm.runInNewContext(engineCode, context);
  assert.ok(context.GradeEngine, 'GradeEngine attached to window');

  // Verify Scale Table rendered 11 CCC rows
  // Note: app.js creates drawer DOM via innerHTML strings inside initSubComponentDrawers,
  // so let's verify core GradeEngine + app.js initialization and flows cleanly:
  // First enhance createMockElement for drawer shells queried inside initSubComponentDrawers
  const origQuerySelector = createMockElement('div').querySelector;
  for (const period of ['prelim', 'midterm', 'final']) {
    const drawer = byId.get(`sub-${period}`);
    const sumAux = createMockElement('strong', '', { 'data-sum': 'auxiliary' });
    const sumMin = createMockElement('strong', '', { 'data-sum': 'minor' });
    const sumMaj = createMockElement('strong', '', { 'data-sum': 'major' });
    const catAux = createMockElement('div', '', { 'data-cat-sub': 'auxiliary' });
    const catMin = createMockElement('div', '', { 'data-cat-sub': 'minor' });
    const catMaj = createMockElement('div', '', { 'data-cat-sub': 'major' });
    const listAux = createMockElement('div', '', { 'data-cat-list': 'auxiliary' });
    const listMin = createMockElement('div', '', { 'data-cat-list': 'minor' });
    const listMaj = createMockElement('div', '', { 'data-cat-list': 'major' });
    const wrap = createMockElement('div', '', { class: 'act-categories-wrap' });
    const preview = createMockElement('span', '', { class: 'sub-preview' });
    const resetBtn = createMockElement('button', '', { class: 'reset-act-btn' });
    const applyBtn = createMockElement('button', '', { class: 'apply-sub-btn' });

    const fakeChildren = [sumAux, sumMin, sumMaj, catAux, catMin, catMaj, listAux, listMin, listMaj, wrap, preview, resetBtn, applyBtn];
    Object.defineProperty(drawer, 'innerHTML', {
      get() { return ''; },
      set() {
        drawer.children.length = 0;
        fakeChildren.forEach((c) => drawer.children.push(c));
      },
    });
  }

  // Override createElement so dynamically created .act-category sections find their sub-nodes
  context.document.createElement = (tag) => {
    const el = createMockElement(tag, '');
    if (tag === 'div') {
      let htmlVal = '';
      Object.defineProperty(el, 'innerHTML', {
        get() { return htmlVal; },
        set(val) {
          htmlVal = String(val);
          el.children.length = 0;
          if (htmlVal.includes('act-add-btn')) {
            const addBtn = createMockElement('button', '', { class: 'act-add-btn' });
            el.children.push(addBtn);
          }
        },
      });
    }
    if (tag === 'article') {
      let htmlVal = '';
      Object.defineProperty(el, 'innerHTML', {
        get() { return htmlVal; },
        set(val) {
          htmlVal = String(val);
          el.children.length = 0;
          if (htmlVal.includes('edit-sub-btn')) {
            el.children.push(
              createMockElement('h3', '', { class: 'sub-name' }),
              createMockElement('button', '', { class: 'edit-sub-btn' }),
              createMockElement('button', '', { class: 'delete-sub-btn' })
            );
          }
        },
      });
    }
    return el;
  };

  vm.runInNewContext(appCode, context);

  // 1. Scale Table has all 11 CCC rows
  assert.equal(byId.get('scaleTableBody').children.length, 11);

  // 2. Compute flow: 86 Prelim, 84 Midterm, 90 Final -> 87% PASSED, CCC 1.75
  byId.get('prelimInput').value = '86';
  byId.get('prelimInput').dispatchEvent('input');
  byId.get('midtermInput').value = '84';
  byId.get('midtermInput').dispatchEvent('input');
  byId.get('finalInput').value = '90';
  byId.get('finalInput').dispatchEvent('input');

  assert.equal(byId.get('heroTotalGrade').textContent, '87');
  assert.equal(byId.get('heroStatusBadge').textContent, 'Passed');
  assert.equal(byId.get('heroPrimaryValue').textContent, '1.75');
  assert.equal(byId.get('openSaveModalBtn').disabled, false);

  // 3. Failing CCC flow: 55, 58, 58 -> 57% Failed, CCC 4
  byId.get('prelimInput').value = '55';
  byId.get('midtermInput').value = '58';
  byId.get('finalInput').value = '58';
  byId.get('finalInput').dispatchEvent('input');
  assert.equal(byId.get('heroTotalGrade').textContent, '57');
  assert.equal(byId.get('heroStatusBadge').textContent, 'Failed');
  assert.equal(byId.get('heroPrimaryValue').textContent, '4');

  // 0-54% -> CCC FAILED
  byId.get('prelimInput').value = '50';
  byId.get('midtermInput').value = '52';
  byId.get('finalInput').value = '54';
  byId.get('finalInput').dispatchEvent('input');
  assert.equal(byId.get('heroTotalGrade').textContent, '52');
  assert.equal(byId.get('heroPrimaryValue').textContent, 'FAILED');

  // 4. Save subject & verify Subjects tab + GWA
  byId.get('prelimInput').value = '86';
  byId.get('midtermInput').value = '84';
  byId.get('finalInput').value = '90';
  byId.get('finalInput').dispatchEvent('input');
  byId.get('openSaveModalBtn').click();
  byId.get('subCodeInput').value = 'CS 101';
  byId.get('subUnitsInput').value = '3';
  byId.get('subjectForm').dispatchEvent({ type: 'submit', target: byId.get('subjectForm'), preventDefault() {} });

  assert.equal(byId.get('subjectsList').children.length, 1);
  assert.equal(byId.get('gwaPhValue').textContent, '1.75');
  assert.equal(byId.get('gwaPassedCount').textContent, '1');

  // 5. What-If flow: 80 / 80 target 60 -> 30.00%
  byId.get('wiPrelim').value = '80';
  byId.get('wiMidterm').value = '80';
  byId.get('wiTarget').value = '60';
  byId.get('wiTarget').dispatchEvent('input');
  assert.equal(byId.get('wiRequiredScore').textContent, '30.00%');

  // Target 96 -> 120.00% impossible
  wiPresets[4].click();
  assert.equal(byId.get('wiRequiredScore').textContent, '120.00%');
  assert.ok(byId.get('whatifResultCard').classList.contains('impossible'));
});
