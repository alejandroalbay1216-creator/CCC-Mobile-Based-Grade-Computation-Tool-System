(function () {
  'use strict';

  const Engine = window.GradeEngine;
  const STORAGE_KEYS = {
    subjects: 'gradepulse_subjects_v1',
    theme: 'gradepulse_theme_v1',
    activities: 'gradepulse_activities_v1',
  };

  const ACTIVITY_CATEGORIES = [
    { key: 'auxiliary', label: 'Auxiliary', weight: 20, defaultPrefix: 'Aux' },
    { key: 'minor', label: 'Minor Activity', weight: 40, defaultPrefix: 'Minor' },
    { key: 'major', label: 'Major Activity', weight: 40, defaultPrefix: 'Major' },
  ];

  const RING_CIRCUMFERENCE = 2 * Math.PI * 50; // ~314.159

  function createDefaultTermActivities() {
    return {
      auxiliary: [{ id: createId(), name: 'Aux 1', score: '', maxScore: 100 }],
      minor: [{ id: createId(), name: 'Minor 1', score: '', maxScore: 100 }],
      major: [{ id: createId(), name: 'Major 1', score: '', maxScore: 100 }],
    };
  }

  const state = {
    settings: {
      passingGrade: Engine.DEFAULT_PASSING_GRADE,
    },
    subjects: [],
    activities: {
      prelim: createDefaultTermActivities(),
      midterm: createDefaultTermActivities(),
      final: createDefaultTermActivities(),
    },
    theme: 'light',
  };

  const el = {
    themeToggle: document.getElementById('themeToggle'),
    themeIconSun: document.getElementById('themeIconSun'),
    themeIconMoon: document.getElementById('themeIconMoon'),

    navItems: document.querySelectorAll('.nav-item'),
    tabPanels: document.querySelectorAll('.tab-panel'),

    // Compute tab
    prelimInput: document.getElementById('prelimInput'),
    midtermInput: document.getElementById('midtermInput'),
    finalInput: document.getElementById('finalInput'),
    prelimSlider: document.getElementById('prelimSlider'),
    midtermSlider: document.getElementById('midtermSlider'),
    finalSlider: document.getElementById('finalSlider'),

    heroRingProgress: document.getElementById('heroRingProgress'),
    heroTotalGrade: document.getElementById('heroTotalGrade'),
    heroStatusBadge: document.getElementById('heroStatusBadge'),
    heroPrimaryLabel: document.getElementById('heroPrimaryLabel'),
    heroPrimaryValue: document.getElementById('heroPrimaryValue'),
    heroSecondaryText: document.getElementById('heroSecondaryText'),
    heroFormulaSum: document.getElementById('heroFormulaSum'),

    barPrelim: document.getElementById('barPrelim'),
    barMidterm: document.getElementById('barMidterm'),
    barFinal: document.getElementById('barFinal'),
    wPrelim: document.getElementById('wPrelim'),
    wMidterm: document.getElementById('wMidterm'),
    wFinal: document.getElementById('wFinal'),
    prelimContribText: document.getElementById('prelimContribText'),
    midtermContribText: document.getElementById('midtermContribText'),
    finalContribText: document.getElementById('finalContribText'),

    clearComputeBtn: document.getElementById('clearComputeBtn'),
    openSaveModalBtn: document.getElementById('openSaveModalBtn'),

    // Subjects tab
    gwaPhValue: document.getElementById('gwaPhValue'),
    gwaPercentSub: document.getElementById('gwaPercentSub'),
    gwaPassedCount: document.getElementById('gwaPassedCount'),
    gwaFailedCount: document.getElementById('gwaFailedCount'),
    subjectsList: document.getElementById('subjectsList'),
    loadSampleBtn: document.getElementById('loadSampleBtn'),
    addSubjectDirectBtn: document.getElementById('addSubjectDirectBtn'),

    // What-If tab
    wiPrelim: document.getElementById('wiPrelim'),
    wiMidterm: document.getElementById('wiMidterm'),
    wiTarget: document.getElementById('wiTarget'),
    syncFromComputeBtn: document.getElementById('syncFromComputeBtn'),
    targetPresets: document.getElementById('targetPresets'),
    whatifResultCard: document.getElementById('whatifResultCard'),
    wiRequiredScore: document.getElementById('wiRequiredScore'),
    wiMessage: document.getElementById('wiMessage'),
    wiStanding: document.getElementById('wiStanding'),
    wiMaxPossible: document.getElementById('wiMaxPossible'),

    // Scale tab
    scaleTableBody: document.getElementById('scaleTableBody'),

    // Modal
    subjectModalBackdrop: document.getElementById('subjectModalBackdrop'),
    modalTitle: document.getElementById('modalTitle'),
    closeModalBtn: document.getElementById('closeModalBtn'),
    subjectForm: document.getElementById('subjectForm'),
    editSubjectId: document.getElementById('editSubjectId'),
    subCodeInput: document.getElementById('subCodeInput'),
    subUnitsInput: document.getElementById('subUnitsInput'),
    subPrelimInput: document.getElementById('subPrelimInput'),
    subMidtermInput: document.getElementById('subMidtermInput'),
    subFinalInput: document.getElementById('subFinalInput'),
    modalPreview: document.getElementById('modalPreview'),

    toast: document.getElementById('toast'),
  };

  function init() {
    loadState();
    applyTheme(state.theme);
    bindNavigation();
    bindThemeToggle();
    bindComputeControls();
    initSubComponentDrawers();
    bindSubjectsTab();
    bindWhatIfTab();
    bindModal();

    renderCompute();
    renderSubjects();
    renderWhatIf();
    renderScaleTable();
    registerServiceWorker();
  }

  function loadState() {
    try {
      const savedSubjects = localStorage.getItem(STORAGE_KEYS.subjects);
      if (savedSubjects) {
        const parsed = JSON.parse(savedSubjects);
        if (Array.isArray(parsed)) state.subjects = parsed;
      }

      const savedActivities = localStorage.getItem(STORAGE_KEYS.activities);
      if (savedActivities) {
        const parsed = JSON.parse(savedActivities);
        if (parsed && typeof parsed === 'object') {
          ['prelim', 'midterm', 'final'].forEach(function (term) {
            if (parsed[term] && typeof parsed[term] === 'object') {
              ACTIVITY_CATEGORIES.forEach(function (cat) {
                if (Array.isArray(parsed[term][cat.key])) {
                  state.activities[term][cat.key] = parsed[term][cat.key];
                }
              });
            }
          });
        }
      }

      const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
      if (savedTheme === 'dark' || savedTheme === 'light') {
        state.theme = savedTheme;
      }
    } catch (_err) {
      // Ignore storage failures in restricted browsing modes
    }
  }

  function saveSubjects() {
    try {
      localStorage.setItem(STORAGE_KEYS.subjects, JSON.stringify(state.subjects));
    } catch (_err) {}
  }

  function saveActivities() {
    try {
      localStorage.setItem(STORAGE_KEYS.activities, JSON.stringify(state.activities));
    } catch (_err) {}
  }

  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    if (theme === 'dark') {
      el.themeIconSun.classList.remove('hidden');
      el.themeIconMoon.classList.add('hidden');
    } else {
      el.themeIconSun.classList.add('hidden');
      el.themeIconMoon.classList.remove('hidden');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch (_err) {}
  }

  function bindThemeToggle() {
    el.themeToggle.addEventListener('click', function () {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });
  }

  function bindNavigation() {
    el.navItems.forEach(function (btn) {
      btn.addEventListener('click', function () {
        const tab = btn.dataset.tab;
        switchTab(tab);
      });
    });
  }

  function switchTab(tabName) {
    el.navItems.forEach(function (b) {
      b.classList.toggle('active', b.dataset.tab === tabName);
    });
    el.tabPanels.forEach(function (panel) {
      panel.classList.toggle('active', panel.id === 'tab-' + tabName);
    });
  }

  function bindComputeControls() {
    const pairs = [
      { input: el.prelimInput, slider: el.prelimSlider },
      { input: el.midtermInput, slider: el.midtermSlider },
      { input: el.finalInput, slider: el.finalSlider },
    ];

    pairs.forEach(function (pair) {
      pair.input.addEventListener('input', function () {
        const val = Number(pair.input.value);
        if (Engine.isValidGrade(pair.input.value)) {
          pair.slider.value = val;
        }
        renderCompute();
      });

      pair.input.addEventListener('blur', function () {
        if (pair.input.value === '') return;
        let val = Number(pair.input.value);
        if (!Number.isFinite(val)) val = 0;
        val = Math.round(Math.max(0, Math.min(100, val)));
        pair.input.value = val;
        pair.slider.value = val;
        renderCompute();
      });

      pair.slider.addEventListener('input', function () {
        pair.input.value = pair.slider.value;
        renderCompute();
      });
    });

    document.querySelectorAll('.step-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const delta = Number(btn.dataset.step);
        const target = document.getElementById(btn.dataset.target);
        const current = target.value === '' ? state.settings.passingGrade : Math.round(Number(target.value));
        const next = Math.max(0, Math.min(100, current + delta));
        target.value = next;
        target.dispatchEvent(new Event('input'));
      });
    });

    el.clearComputeBtn.addEventListener('click', function () {
      el.prelimInput.value = '';
      el.midtermInput.value = '';
      el.finalInput.value = '';
      el.prelimSlider.value = 0;
      el.midtermSlider.value = 0;
      el.finalSlider.value = 0;
      renderCompute();
    });

    el.openSaveModalBtn.addEventListener('click', function () {
      openSubjectModal({
        prelim: el.prelimInput.value,
        midterm: el.midtermInput.value,
        final: el.finalInput.value,
      });
    });
  }

  function formatEquivalent(eqObj) {
    if (!eqObj) return { label: 'CCC Equivalent', value: '--', secondary: '' };
    return {
      label: 'CCC Equivalent',
      value: eqObj.eq,
      secondary: eqObj.label,
    };
  }

  function renderCompute() {
    const pVal = el.prelimInput.value;
    const mVal = el.midtermInput.value;
    const fVal = el.finalInput.value;

    const pWeighted = Engine.isValidGrade(pVal) ? Engine.roundTo(Math.round(Number(pVal)) * 0.30, 2) : 0;
    const mWeighted = Engine.isValidGrade(mVal) ? Engine.roundTo(Math.round(Number(mVal)) * 0.30, 2) : 0;
    const fWeighted = Engine.isValidGrade(fVal) ? Engine.roundTo(Math.round(Number(fVal)) * 0.40, 2) : 0;

    el.prelimContribText.textContent = pWeighted.toFixed(2);
    el.midtermContribText.textContent = mWeighted.toFixed(2);
    el.finalContribText.textContent = fWeighted.toFixed(2);
    el.wPrelim.textContent = pWeighted.toFixed(2);
    el.wMidterm.textContent = mWeighted.toFixed(2);
    el.wFinal.textContent = fWeighted.toFixed(2);

    el.barPrelim.style.width = Math.min(30, pWeighted) + '%';
    el.barMidterm.style.width = Math.min(30, mWeighted) + '%';
    el.barFinal.style.width = Math.min(40, fWeighted) + '%';
    el.heroFormulaSum.textContent = pWeighted.toFixed(2) + ' + ' + mWeighted.toFixed(2) + ' + ' + fWeighted.toFixed(2);

    const res = Engine.computeSemestralGrade(pVal, mVal, fVal, state.settings.passingGrade);

    if (!res.valid) {
      el.heroTotalGrade.textContent = '--';
      el.heroRingProgress.style.strokeDashoffset = RING_CIRCUMFERENCE;
      el.heroStatusBadge.textContent = 'Enter Grades';
      el.heroStatusBadge.className = 'status-badge neutral';
      const emptyFmt = formatEquivalent(null);
      el.heroPrimaryLabel.textContent = emptyFmt.label;
      el.heroPrimaryValue.textContent = '--';
      el.heroSecondaryText.textContent = 'Passing mark: ' + state.settings.passingGrade + '%';
      el.openSaveModalBtn.disabled = true;
      return;
    }

    el.heroTotalGrade.textContent = String(res.total);
    const offset = RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(100, res.total)) / 100);
    el.heroRingProgress.style.strokeDashoffset = offset.toFixed(2);

    el.heroStatusBadge.textContent = res.passed ? 'Passed' : 'Failed';
    el.heroStatusBadge.className = 'status-badge ' + (res.passed ? 'passed' : 'failed');

    const fmt = formatEquivalent(res.equivalent);
    el.heroPrimaryLabel.textContent = fmt.label;
    el.heroPrimaryValue.textContent = fmt.value;
    el.heroSecondaryText.textContent = 'Exact ' + res.exactTotal.toFixed(2) + '% • ' + fmt.secondary + ' • Pass: ' + res.passingThreshold + '%';
    el.openSaveModalBtn.disabled = false;
  }

  /* Per-Term Activity Builder (Auxiliary 20%, Minor 40%, Major 40%) */
  function initSubComponentDrawers() {
    const periods = ['prelim', 'midterm', 'final'];

    periods.forEach(function (period) {
      const drawer = document.getElementById('sub-' + period);
      const toggleBtn = document.querySelector('.toggle-sub[data-period="' + period + '"]');

      function buildDrawerShell() {
        drawer.innerHTML =
          '<div class="act-summary-bar">' +
            '<div class="act-sum-pill">Aux (20%)<strong data-sum="auxiliary">0.00</strong></div>' +
            '<div class="act-sum-pill">Minor (40%)<strong data-sum="minor">0.00</strong></div>' +
            '<div class="act-sum-pill">Major (40%)<strong data-sum="major">0.00</strong></div>' +
          '</div>' +
          '<div class="act-categories-wrap"></div>' +
          '<div class="sub-apply-row">' +
            '<span class="sub-preview">Term Grade: --</span>' +
            '<div class="toolbar-actions">' +
              '<button type="button" class="btn btn-secondary btn-sm reset-act-btn">Reset</button>' +
              '<button type="button" class="btn btn-primary btn-sm apply-sub-btn">Apply to ' + capitalize(period) + '</button>' +
            '</div>' +
          '</div>';

        const wrap = drawer.querySelector('.act-categories-wrap');
        ACTIVITY_CATEGORIES.forEach(function (cat) {
          const section = document.createElement('div');
          section.className = 'act-category';
          section.dataset.cat = cat.key;
          section.innerHTML =
            '<div class="act-cat-header">' +
              '<div>' +
                '<div class="act-cat-title">' +
                  '<span class="act-cat-badge ' + cat.key + '">' + cat.weight + '%</span>' +
                  '<span>' + cat.label + '</span>' +
                '</div>' +
                '<div class="act-cat-sub" data-cat-sub="' + cat.key + '">0 / 0 (0.00%)</div>' +
              '</div>' +
              '<button type="button" class="act-add-btn" data-add-cat="' + cat.key + '">+ Add</button>' +
            '</div>' +
            '<div class="act-items-list" data-cat-list="' + cat.key + '"></div>';

          section.querySelector('.act-add-btn').addEventListener('click', function () {
            const list = state.activities[period][cat.key];
            list.push({
              id: createId(),
              name: cat.defaultPrefix + ' ' + (list.length + 1),
              score: '',
              maxScore: 100,
            });
            saveActivities();
            renderCategoryRows(cat.key);
            updateTermSummary();
          });

          wrap.appendChild(section);
        });

        drawer.querySelector('.reset-act-btn').addEventListener('click', function () {
          state.activities[period] = createDefaultTermActivities();
          saveActivities();
          ACTIVITY_CATEGORIES.forEach(function (cat) { renderCategoryRows(cat.key); });
          updateTermSummary();
          showToast(capitalize(period) + ' activities reset');
        });

        drawer.querySelector('.apply-sub-btn').addEventListener('click', function () {
          const res = Engine.computeTermFromActivities(state.activities[period]);
          if (!res.valid) return;
          const targetInput = document.getElementById(period + 'Input');
          targetInput.value = res.total;
          targetInput.dispatchEvent(new Event('input'));
          drawer.classList.add('hidden');
          if (toggleBtn) toggleBtn.textContent = 'Activities (20% / 40% / 40%) ▾';
          showToast(capitalize(period) + ' set to ' + res.total.toFixed(2) + '%');
        });
      }

      function renderCategoryRows(catKey) {
        const listEl = drawer.querySelector('[data-cat-list="' + catKey + '"]');
        const items = state.activities[period][catKey];
        listEl.innerHTML = '';

        if (!items || items.length === 0) {
          listEl.innerHTML = '<div class="act-empty-hint">No activities yet. Tap + Add.</div>';
          return;
        }

        items.forEach(function (item) {
          const row = document.createElement('div');
          row.className = 'act-item-row';

          const nameInp = document.createElement('input');
          nameInp.type = 'text';
          nameInp.placeholder = 'Activity';
          nameInp.maxLength = 28;
          nameInp.value = item.name || '';
          nameInp.setAttribute('aria-label', 'Activity name');

          const scoreInp = document.createElement('input');
          scoreInp.type = 'number';
          scoreInp.className = 'act-score';
          scoreInp.min = '0';
          scoreInp.step = '0.01';
          scoreInp.inputMode = 'decimal';
          scoreInp.placeholder = 'Score';
          scoreInp.value = item.score === undefined ? '' : item.score;
          scoreInp.setAttribute('aria-label', 'Score earned');

          const slash = document.createElement('span');
          slash.className = 'act-slash';
          slash.textContent = '/';

          const maxInp = document.createElement('input');
          maxInp.type = 'number';
          maxInp.className = 'act-max';
          maxInp.min = '1';
          maxInp.step = '0.01';
          maxInp.inputMode = 'decimal';
          maxInp.placeholder = 'Items';
          maxInp.value = item.maxScore === undefined ? 100 : item.maxScore;
          maxInp.setAttribute('aria-label', 'Total items or max score');

          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'act-del-btn';
          delBtn.textContent = '✕';
          delBtn.setAttribute('aria-label', 'Remove activity');

          nameInp.addEventListener('input', function () {
            item.name = nameInp.value;
            saveActivities();
          });

          scoreInp.addEventListener('input', function () {
            item.score = scoreInp.value;
            saveActivities();
            updateTermSummary();
          });

          maxInp.addEventListener('input', function () {
            item.maxScore = maxInp.value;
            saveActivities();
            updateTermSummary();
          });

          delBtn.addEventListener('click', function () {
            state.activities[period][catKey] = state.activities[period][catKey].filter(function (x) {
              return x.id !== item.id;
            });
            saveActivities();
            renderCategoryRows(catKey);
            updateTermSummary();
          });

          row.appendChild(nameInp);
          row.appendChild(scoreInp);
          row.appendChild(slash);
          row.appendChild(maxInp);
          row.appendChild(delBtn);
          listEl.appendChild(row);
        });
      }

      function updateTermSummary() {
        const res = Engine.computeTermFromActivities(state.activities[period]);
        const preview = drawer.querySelector('.sub-preview');
        const applyBtn = drawer.querySelector('.apply-sub-btn');

        ACTIVITY_CATEGORIES.forEach(function (cat) {
          const catData = res[cat.key];
          const sumEl = drawer.querySelector('[data-sum="' + cat.key + '"]');
          const subEl = drawer.querySelector('[data-cat-sub="' + cat.key + '"]');
          if (sumEl) sumEl.textContent = catData.weighted.toFixed(2) + ' pts';
          if (subEl) {
            subEl.textContent = catData.totalScore + ' / ' + catData.totalMax + ' (' + catData.percentage.toFixed(2) + '%)';
          }
        });

        if (!res.hasAnyItem) {
          preview.textContent = 'Term Grade: -- (enter scores)';
          applyBtn.disabled = true;
          return;
        }
        if (!res.valid) {
          preview.textContent = 'Invalid score or total items';
          applyBtn.disabled = true;
          return;
        }

        preview.textContent = 'Term Grade: ' + res.total + '% (raw: ' + res.rawTotal.toFixed(2) + '%)';
        applyBtn.disabled = false;
      }

      buildDrawerShell();
      ACTIVITY_CATEGORIES.forEach(function (cat) { renderCategoryRows(cat.key); });
      updateTermSummary();
    });

    document.querySelectorAll('.toggle-sub').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const drawer = document.getElementById('sub-' + btn.dataset.period);
        const hidden = drawer.classList.toggle('hidden');
        btn.textContent = hidden
          ? 'Activities (20% / 40% / 40%) ▾'
          : 'Hide activities ▴';
      });
    });
  }

  /* Subjects Tab */
  function bindSubjectsTab() {
    el.addSubjectDirectBtn.addEventListener('click', function () {
      openSubjectModal({});
    });

    el.loadSampleBtn.addEventListener('click', function () {
      state.subjects = [
        { id: createId(), code: 'CS 101 • Intro to Computing', units: 3, prelim: 88, midterm: 91, final: 93 },
        { id: createId(), code: 'MATH 102 • Calculus I', units: 4, prelim: 80, midterm: 83, final: 86 },
        { id: createId(), code: 'ENG 101 • Purposive Comm', units: 3, prelim: 90, midterm: 89, final: 92 },
      ];
      saveSubjects();
      renderSubjects();
      showToast('Sample semester courses loaded');
    });
  }

  function renderSubjects() {
    const gwa = Engine.computeSemesterGWA(state.subjects, state.settings.passingGrade);

    if (gwa.subjectCount === 0) {
      el.gwaPhValue.textContent = '--';
      el.gwaPercentSub.textContent = '0.00% Avg • 0 Units';
      el.gwaPassedCount.textContent = '0';
      el.gwaFailedCount.textContent = '0';
      el.subjectsList.innerHTML =
        '<div class="empty-state">No courses saved yet.<br>Compute a grade and tap <strong>Save to Subjects</strong>, or tap <strong>+ Add Course</strong>.</div>';
      return;
    }

    el.gwaPhValue.textContent = gwa.weightedPhGwa.toFixed(2);
    el.gwaPercentSub.textContent = gwa.weightedPercentage.toFixed(2) + '% Avg • ' + gwa.totalUnits + ' Units';
    el.gwaPassedCount.textContent = String(gwa.passedCount);
    el.gwaFailedCount.textContent = String(gwa.failedCount);

    el.subjectsList.innerHTML = '';
    state.subjects.forEach(function (sub) {
      const res = Engine.computeSemestralGrade(sub.prelim, sub.midterm, sub.final, state.settings.passingGrade);
      const card = document.createElement('article');
      card.className = 'subject-card';

      const statusClass = res.passed ? 'pass' : 'fail';
      const eqLabel = 'CCC ' + res.equivalent.eq;

      card.innerHTML =
        '<div class="sub-top">' +
          '<div>' +
            '<h3 class="sub-name"></h3>' +
            '<span class="sub-units">' + Number(sub.units) + ' Units</span>' +
          '</div>' +
          '<div class="sub-grade-badge">' +
            '<span class="sub-pct ' + statusClass + '">' + res.total + '%</span>' +
            '<span class="sub-eq">' + eqLabel + ' (' + res.equivalent.label + ')</span>' +
          '</div>' +
        '</div>' +
        '<div class="sub-chips">' +
          '<span class="mini-chip">Prelim (30%): <strong>' + res.prelim + '</strong></span>' +
          '<span class="mini-chip">Midterm (30%): <strong>' + res.midterm + '</strong></span>' +
          '<span class="mini-chip">Final (40%): <strong>' + res.final + '</strong></span>' +
        '</div>' +
        '<div class="sub-actions">' +
          '<button type="button" class="btn btn-ghost btn-sm edit-sub-btn">Edit</button>' +
          '<button type="button" class="btn btn-secondary btn-sm delete-sub-btn">Delete</button>' +
        '</div>';

      card.querySelector('.sub-name').textContent = sub.code;
      card.querySelector('.edit-sub-btn').addEventListener('click', function () {
        openSubjectModal(sub);
      });
      card.querySelector('.delete-sub-btn').addEventListener('click', function () {
        state.subjects = state.subjects.filter(function (item) { return item.id !== sub.id; });
        saveSubjects();
        renderSubjects();
        showToast('Course removed');
      });

      el.subjectsList.appendChild(card);
    });
  }

  /* What-If Tab */
  function bindWhatIfTab() {
    [el.wiPrelim, el.wiMidterm, el.wiTarget].forEach(function (inp) {
      inp.addEventListener('input', renderWhatIf);
    });

    el.targetPresets.querySelectorAll('.preset-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        el.wiTarget.value = chip.dataset.target;
        el.targetPresets.querySelectorAll('.preset-chip').forEach(function (c) {
          c.classList.toggle('active', c === chip);
        });
        renderWhatIf();
      });
    });

    el.wiTarget.addEventListener('input', function () {
      const val = Number(el.wiTarget.value);
      el.targetPresets.querySelectorAll('.preset-chip').forEach(function (c) {
        c.classList.toggle('active', Number(c.dataset.target) === val);
      });
    });

    el.syncFromComputeBtn.addEventListener('click', function () {
      if (el.prelimInput.value !== '') el.wiPrelim.value = el.prelimInput.value;
      if (el.midtermInput.value !== '') el.wiMidterm.value = el.midtermInput.value;
      renderWhatIf();
      showToast('Copied Prelim & Midterm from Compute');
    });
  }

  function renderWhatIf() {
    const res = Engine.computeRequiredFinal(el.wiPrelim.value, el.wiMidterm.value, el.wiTarget.value);
    el.whatifResultCard.className = 'whatif-result-card';

    if (!res.valid) {
      el.wiRequiredScore.textContent = '--';
      el.wiMessage.textContent = 'Enter your Prelim and Midterm grades above to calculate.';
      el.wiStanding.textContent = '0.00 / 60';
      el.wiMaxPossible.textContent = '--';
      return;
    }

    el.wiStanding.textContent = res.currentStanding.toFixed(2) + ' / 60';
    el.wiMaxPossible.textContent = res.maxPossible.toFixed(2) + '%';

    if (res.status === 'secured') {
      el.whatifResultCard.classList.add('secured');
      el.wiRequiredScore.textContent = '0.00%';
      el.wiMessage.textContent =
        'Target secured! Even with 0% on Finals, your minimum semestral grade is ' +
        res.minPossible.toFixed(2) + '% (target: ' + res.target.toFixed(2) + '%).';
    } else if (res.status === 'impossible') {
      el.whatifResultCard.classList.add('impossible');
      el.wiRequiredScore.textContent = res.requiredFinal.toFixed(2) + '%';
      el.wiMessage.textContent =
        'Target exceeds 100% on Finals. Scoring 100% on Finals yields a maximum semestral grade of ' +
        res.maxPossible.toFixed(2) + '%.';
    } else {
      el.whatifResultCard.classList.add('achievable');
      el.wiRequiredScore.textContent = res.requiredFinal.toFixed(2) + '%';
      el.wiMessage.textContent =
        'You need at least ' + res.requiredFinal.toFixed(2) + '% in your Final Grade (40%) to reach ' +
        res.target.toFixed(2) + '%.';
    }
  }

  /* Scale Tab */
  function renderScaleTable() {
    el.scaleTableBody.innerHTML = '';
    Engine.CCC_SCALE.forEach(function (row) {
      const tr = document.createElement('tr');
      const rangeText = row.min + '% – ' + row.max + '%';
      tr.innerHTML =
        '<td>' + rangeText + '</td>' +
        '<td><strong>' + row.eq + '</strong></td>' +
        '<td>' + row.label + '</td>';
      el.scaleTableBody.appendChild(tr);
    });
  }

  /* Subject Bottom Sheet Modal */
  function bindModal() {
    el.closeModalBtn.addEventListener('click', closeSubjectModal);
    el.subjectModalBackdrop.addEventListener('click', function (e) {
      if (e.target === el.subjectModalBackdrop) closeSubjectModal();
    });

    [el.subPrelimInput, el.subMidtermInput, el.subFinalInput].forEach(function (inp) {
      inp.addEventListener('input', updateModalPreview);
    });

    el.subjectForm.addEventListener('submit', function (e) {
      e.preventDefault();
      const code = el.subCodeInput.value.trim();
      const units = Number(el.subUnitsInput.value);
      const prelim = Number(el.subPrelimInput.value);
      const midterm = Number(el.subMidtermInput.value);
      const finalGrade = Number(el.subFinalInput.value);

      if (!code || !Number.isFinite(units) || units <= 0) return;
      if (!Engine.isValidGrade(prelim) || !Engine.isValidGrade(midterm) || !Engine.isValidGrade(finalGrade)) return;

      const editId = el.editSubjectId.value;
      if (editId) {
        const idx = state.subjects.findIndex(function (s) { return s.id === editId; });
        if (idx !== -1) {
          state.subjects[idx] = { id: editId, code: code, units: units, prelim: prelim, midterm: midterm, final: finalGrade };
        }
        showToast('Course updated');
      } else {
        state.subjects.unshift({
          id: createId(),
          code: code,
          units: units,
          prelim: prelim,
          midterm: midterm,
          final: finalGrade,
        });
        showToast('Course saved to Subjects');
      }

      saveSubjects();
      renderSubjects();
      closeSubjectModal();
      switchTab('subjects');
    });
  }

  function openSubjectModal(sub) {
    el.editSubjectId.value = sub.id || '';
    el.modalTitle.textContent = sub.id ? 'Edit Course Grade' : 'Save Course Grade';
    el.subCodeInput.value = sub.code || '';
    el.subUnitsInput.value = sub.units || 3;
    el.subPrelimInput.value = sub.prelim !== undefined ? sub.prelim : '';
    el.subMidtermInput.value = sub.midterm !== undefined ? sub.midterm : '';
    el.subFinalInput.value = sub.final !== undefined ? sub.final : '';
    updateModalPreview();
    el.subjectModalBackdrop.classList.remove('hidden');
  }

  function closeSubjectModal() {
    el.subjectModalBackdrop.classList.add('hidden');
  }

  function updateModalPreview() {
    const res = Engine.computeSemestralGrade(
      el.subPrelimInput.value,
      el.subMidtermInput.value,
      el.subFinalInput.value,
      state.settings.passingGrade
    );
    if (!res.valid) {
      el.modalPreview.textContent = 'Computed Grade: --';
      return;
    }
    el.modalPreview.textContent =
      'Computed Grade: ' + res.total + '% (exact ' + res.exactTotal.toFixed(2) + '%) • CCC ' + res.equivalent.eq +
      ' (' + res.equivalent.label + ')';
  }

  /* Helpers */
  let toastTimer = null;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.toast.classList.add('hidden');
    }, 2400);
  }

  function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  function createId() {
    return 'sub_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    }
  }

  init();
})();
