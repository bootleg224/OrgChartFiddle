(function () {
  'use strict';

  var STORAGE_KEY = 'orgchartfiddle_data';
  var EXPANDED_KEY = 'orgchartfiddle_expanded';

  var chartInput = document.getElementById('chartInput');
  var chartStatus = document.getElementById('chartStatus');
  var orgChartEl = document.getElementById('orgChart');
  var chartError = document.getElementById('chartError');
  var editorPanel = document.getElementById('editorPanel');
  var btnTogglePanel = document.getElementById('btnTogglePanel');
  var btnShowPanel = document.getElementById('btnShowPanel');
  var btnRefresh = document.getElementById('btnRefresh');
  var btnReset = document.getElementById('btnReset');
  var tabBar = document.getElementById('tabBar');
  var chartPanel = document.querySelector('.panel-chart');

  var chart = null;
  var expandedKeys = {};

  var defaultExample =
    'CEO (Alex Morgan)\n' +
    '- VP of Engineering (Jordan Lee)\n' +
    '-- Director of Backend (Sam Chen)\n' +
    '--- Sr Software Engineer (Taylor Kim)\n' +
    '--- Sr Software Engineer (Casey Park)\n' +
    '--- Software Engineer (Riley Adams)\n' +
    '--- Software Engineer (Jamie Torres)\n' +
    '-- Director of Frontend (Drew Patel)\n' +
    '--- Sr Software Engineer (Morgan Blake)\n' +
    '--- Software Engineer (Avery Quinn)\n' +
    '--- Software Engineer (Dakota Reeves)\n' +
    '-- QA Manager (Robin Sato)\n' +
    '--- Sr QA Engineer (Jesse Cruz)\n' +
    '--- QA Engineer (Skyler Dunn)\n' +
    '- VP of Product (Cameron Brooks)\n' +
    '-- Sr Product Manager (Peyton Hale)\n' +
    '-- Product Manager (Hayden Liu)\n' +
    '-- UX Designer (Finley Grant)\n' +
    '- VP of Operations (Reese Walker)\n' +
    '-- Director of IT (Quinn Novak)\n' +
    '--- Systems Administrator (Emerson Cole)\n' +
    '--- IT Support Specialist (Rowan Ellis)\n' +
    '-- Director of HR (Blair Fischer)\n' +
    '--- HR Manager (Sage Holloway)\n' +
    '--- Recruiter (Charlie Ito)\n' +
    '- CFO (Jordan Marsh)\n' +
    '-- Controller (Alex Kemp)\n' +
    '-- Financial Analyst (Logan Price)';

  // ---- Expand state persistence ----

  function loadExpandedState() {
    try {
      var raw = localStorage.getItem(EXPANDED_KEY);
      if (raw) expandedKeys = JSON.parse(raw);
    } catch (e) { expandedKeys = {}; }
  }

  function saveExpandedState() {
    try { localStorage.setItem(EXPANDED_KEY, JSON.stringify(expandedKeys)); } catch (e) { /* ignore */ }
  }

  function captureExpandedFromChart() {
    if (!chart) return;
    try {
      var state = chart.getChartState();
      if (!state || !state.allNodes) return;
      expandedKeys = {};
      state.allNodes.forEach(function (node) {
        var key = node.data._stableKey;
        if (key && node.data._expanded === true) {
          expandedKeys[key] = true;
        }
      });
      saveExpandedState();
    } catch (e) { /* ignore */ }
  }

  // ---- Helpers ----

  function setStatus(ok, message) {
    chartStatus.textContent = message || (ok ? 'Valid' : 'Invalid');
    chartStatus.className = 'status ' + (ok ? 'ok' : 'error');
  }

  function showChartError(message) {
    chartError.textContent = message;
    chartError.classList.remove('hidden');
    orgChartEl.style.display = 'none';
  }

  function hideChartError() {
    chartError.classList.add('hidden');
    orgChartEl.style.display = 'block';
  }

  function escapeHtml(text) {
    var div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function stableHash(str) {
    var h = 0;
    for (var i = 0; i < str.length; i++) {
      h = ((h << 5) - h) + str.charCodeAt(i);
      h |= 0;
    }
    return 'n' + Math.abs(h).toString(36);
  }

  // ---- Parser ----

  function parseLine(line) {
    var trimmed = line.trim();
    if (!trimmed) return null;
    var dashMatch = trimmed.match(/^(-*)\s*(.*)$/);
    if (!dashMatch) return null;
    var depth = dashMatch[1].length;
    var rest = dashMatch[2].trim();
    var openParen = rest.lastIndexOf(' (');
    if (openParen === -1 || !rest.endsWith(')')) return null;
    var title = rest.substring(0, openParen).trim();
    var name = rest.substring(openParen + 2, rest.length - 1).trim();
    return { depth: depth, title: title, name: name };
  }

  function parseToFlatArray(text) {
    var lines = text.split(/\r?\n/);
    var entries = [];
    for (var i = 0; i < lines.length; i++) {
      var parsed = parseLine(lines[i]);
      if (parsed) entries.push(parsed);
    }
    if (entries.length === 0) return null;
    if (entries[0].depth !== 0) return null;

    var nodes = [];
    var pathStack = [];
    var idCounts = {};
    for (var j = 0; j < entries.length; j++) {
      var e = entries[j];
      while (pathStack.length > e.depth) pathStack.pop();

      var nodeKey = e.title + '/' + e.name;
      var pathParts = pathStack.map(function (p) { return p.key; });
      pathParts.push(nodeKey);
      var stableKey = pathParts.join('::');

      idCounts[stableKey] = (idCounts[stableKey] || 0) + 1;
      if (idCounts[stableKey] > 1) stableKey += '_' + idCounts[stableKey];

      var id = stableHash(stableKey);
      var parentId = pathStack.length > 0 ? pathStack[pathStack.length - 1].id : '';

      var nodeData = {
        id: id,
        parentNodeId: parentId,
        name: e.name,
        title: e.title,
        _stableKey: stableKey
      };
      nodes.push(nodeData);
      pathStack.push({ key: nodeKey, id: id, stableKey: stableKey });
    }
    return nodes;
  }

  // ---- Render ----

  function renderChart(flatData) {
    hideChartError();
    captureExpandedFromChart();
    orgChartEl.innerHTML = '';

    var hasExpandedState = Object.keys(expandedKeys).length > 0;
    if (hasExpandedState) {
      flatData.forEach(function (node) {
        if (expandedKeys[node._stableKey]) {
          node._expanded = true;
        }
      });
    }

    chart = new d3.OrgChart()
      .container('#orgChart')
      .data(flatData)
      .nodeWidth(function () { return 220; })
      .nodeHeight(function () { return 100; })
      .compactMarginBetween(function () { return 25; })
      .compactMarginPair(function () { return 50; })
      .childrenMargin(function () { return 40; })
      .siblingsMargin(function () { return 25; })
      .neighbourMargin(function () { return 50; })
      .compact(true)
      .pagingStep(200)
      .initialZoom(0.9)
      .initialExpandLevel(1)
      .onExpandOrCollapse(function () {
        setTimeout(captureExpandedFromChart, 50);
      })
      .nodeContent(function (d) {
        var data = d.data;
        var title = data.title ? escapeHtml(data.title) : '';
        var name = data.name ? escapeHtml(data.name) : '';
        var depth = d.depth || 0;
        var borderColor = depth === 0 ? '#0f766e' : depth === 1 ? '#2563eb' : '#94a3b8';

        return '<div style="' +
          'width:' + d.width + 'px;' +
          'height:' + d.height + 'px;' +
          'display:flex;flex-direction:column;' +
          'border:2px solid ' + borderColor + ';' +
          'border-radius:8px;' +
          'background:#fff;' +
          'box-shadow:0 1px 3px rgba(0,0,0,0.08);' +
          'overflow:hidden;' +
          '">' +
          '<div style="' +
            'background:' + borderColor + ';' +
            'color:#fff;' +
            'padding:6px 10px;' +
            'font-size:12px;font-weight:600;' +
            'line-height:1.3;' +
            'overflow:hidden;text-overflow:ellipsis;' +
            'display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;' +
          '">' + title + '</div>' +
          '<div style="' +
            'flex:1;display:flex;align-items:center;justify-content:center;' +
            'padding:4px 10px;' +
            'font-size:13px;color:#334155;' +
            'text-align:center;' +
            'overflow:hidden;text-overflow:ellipsis;' +
          '">' + name + '</div>' +
        '</div>';
      })
      .render();
  }

  // ---- Auto-save + update ----

  function autoSave() {
    try { localStorage.setItem(STORAGE_KEY, chartInput.value); } catch (e) { /* ignore */ }
  }

  function tryUpdateChart() {
    var currentText = chartInput.value;
    autoSave();
    if (currentText === lastRenderedText) return;
    var raw = currentText.trim();
    if (!raw) {
      setStatus(false, 'Empty');
      showChartError('Enter your org chart. Use the format: Job Title (Person Name), with leading dashes for depth.');
      return;
    }
    if (typeof d3 === 'undefined' || typeof d3.OrgChart === 'undefined') {
      setStatus(false, 'Loading...');
      showChartError('Libraries are still loading. Please wait a moment and try again.');
      return;
    }
    var flatData = parseToFlatArray(raw);
    if (!flatData) {
      setStatus(false, 'Invalid format');
      showChartError('Use one line per person: "Title (Name)" for the root, "- Title (Name)" for direct reports, "-- Title (Name)" for the next level, and so on.');
      return;
    }
    lastRenderedText = currentText;
    setStatus(true, 'Saved');
    renderChart(flatData);
  }

  // ---- Panel toggle ----

  function showPanel() {
    editorPanel.classList.remove('collapsed');
    btnShowPanel.classList.add('hidden');
    setTimeout(function () { if (chart) chart.render(); }, 250);
  }

  function hidePanel() {
    editorPanel.classList.add('collapsed');
    btnShowPanel.classList.remove('hidden');
    setTimeout(function () { if (chart) chart.render(); }, 250);
  }

  // ---- Reset ----

  function resetToExample() {
    chartInput.value = defaultExample;
    expandedKeys = {};
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(EXPANDED_KEY);
    } catch (e) { /* ignore */ }
    tryUpdateChart();
  }

  // ---- Init ----

  function init() {
    var saved = null;
    try { saved = localStorage.getItem(STORAGE_KEY); } catch (e) { /* ignore */ }
    if (saved && saved.trim()) {
      chartInput.value = saved;
      setTimeout(tryUpdateChart, 0);
    } else {
      fetch('example.txt')
        .then(function (res) {
          if (!res.ok) throw new Error(res.statusText);
          return res.text();
        })
        .then(function (text) {
          chartInput.value = text.trim();
          setTimeout(tryUpdateChart, 0);
        })
        .catch(function () {
          chartInput.value = defaultExample;
          setTimeout(tryUpdateChart, 0);
        });
    }
  }

  // ---- Events ----

  var lastRenderedText = '';

  chartInput.addEventListener('input', function () {
    if (chartInput.value !== lastRenderedText) {
      setStatus(false, 'Unsaved');
    }
  });
  chartInput.addEventListener('blur', tryUpdateChart);
  btnRefresh.addEventListener('click', function () { chartInput.blur(); });
  btnTogglePanel.addEventListener('click', hidePanel);
  btnShowPanel.addEventListener('click', showPanel);
  btnReset.addEventListener('click', resetToExample);

  // ---- Mobile tabs ----

  function isMobile() {
    return window.getComputedStyle(tabBar).display !== 'none';
  }

  function switchTab(tab) {
    var btns = tabBar.querySelectorAll('.tab-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('active', btns[i].getAttribute('data-tab') === tab);
    }
    if (tab === 'text') {
      editorPanel.classList.remove('mobile-hidden');
      chartPanel.classList.add('mobile-hidden');
    } else {
      chartInput.blur();
      editorPanel.classList.add('mobile-hidden');
      chartPanel.classList.remove('mobile-hidden');
      setTimeout(function () { if (chart) chart.render(); }, 50);
    }
  }

  tabBar.addEventListener('click', function (e) {
    var btn = e.target.closest('.tab-btn');
    if (!btn) return;
    switchTab(btn.getAttribute('data-tab'));
  });

  function applyMobileDefaults() {
    if (isMobile()) {
      editorPanel.classList.remove('collapsed');
      chartPanel.classList.add('mobile-hidden');
    } else {
      editorPanel.classList.remove('mobile-hidden');
      chartPanel.classList.remove('mobile-hidden');
    }
  }

  window.addEventListener('resize', applyMobileDefaults);

  // ---- Boot ----

  orgChartEl.innerHTML = '';
  chartError.classList.add('hidden');
  loadExpandedState();
  applyMobileDefaults();
  init();
})();
