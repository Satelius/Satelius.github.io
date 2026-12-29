(() => {
  const data = window.FLOOD_GEOAI_DATA;
  const root = document.documentElement;
  const map = document.getElementById('flood-case-map');
  if (!data || !map) return;
  const caseButtons = [...document.querySelectorAll('[data-flood-case]')];
  const scenarioButtons = [...document.querySelectorAll('[data-flood-scenario]')];
  const evidence = {
    earlyTime: document.querySelector('[data-flood-metric="early-time"]'),
    lateTime: document.querySelector('[data-flood-metric="late-time"]'),
    deltaTime: document.querySelector('[data-flood-metric="delta-time"]'),
    deltaKm: document.querySelector('[data-flood-metric="delta-km"]'),
    caseLabel: document.querySelector('[data-flood-case-label]'),
    scenarioLabel: document.querySelector('[data-flood-scenario-label]')
  };
  let currentCase = data.cases[0].id;
  let currentScenario = 'early';
  const bounds = data.bounds;
  const width = 760;
  const height = 430;
  const project = ([x, y]) => [((x - bounds[0]) / (bounds[2] - bounds[0])) * width, height - ((y - bounds[1]) / (bounds[3] - bounds[1])) * height];
  const linePath = points => points.map((point, i) => { const [x, y] = project(point); return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; }).join(' ');
  const formatMinutes = seconds => (seconds / 60).toFixed(2);
  const formatDeltaSeconds = seconds => `${seconds >= 0 ? '+' : ''}${seconds.toFixed(1)} s`;
  const formatDeltaKm = km => `${km >= 0 ? '+' : ''}${km.toFixed(2)} km`;
  const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function renderRoads() {
    return data.roads.map(road => `<path class="flood-road ${road.cat >= 3 ? 'express' : road.cat === 2 ? 'major' : ''}" d="${linePath(road.points)}"/>`).join('');
  }
  function renderLabels() {
    return data.labels.filter(label => label.cat >= 1).map(label => {
      const [x, y] = project([label.x, label.y]);
      const klass = label.cat >= 2 ? 'flood-map-label road' : 'flood-map-label';
      return `<text class="${klass}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" transform="rotate(${-label.rotation} ${x.toFixed(1)} ${y.toFixed(1)})">${esc(label.name)}</text>`;
    }).join('');
  }
  function renderClosure() {
    const d = data.closure.map(linePath).join(' ');
    return `<path class="flood-closure-halo" d="${d}"/><path class="flood-closure" d="${d}"/>`;
  }
  function renderRoute(route, klass) {
    return `<path class="flood-route ${klass}" d="${linePath(route.points)}"/>`;
  }
  function renderMap(record) {
    const early = record.early;
    const late = record.late;
    const selected = currentScenario === 'early' ? early : late;
    const decision = project(record.decision);
    const title = root.lang.startsWith('zh') ? `Jurong Town Hall Road，${currentScenario === 'early' ? '提前避让' : '途中重规划'}模拟路线` : `Jurong Town Hall Road, ${currentScenario === 'early' ? 'early avoidance' : 'late rerouting'} simulated route`;
    const scaleWidth = 100;
    return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}" data-en-label="${esc('Local OSM road context with a simulated route, assumed closure and rerouting decision point')}" data-zh-label="${esc('本地 OSM 道路背景、模拟路线、假定封路和重规划决策点')}" xmlns="http://www.w3.org/2000/svg">
      <title>${esc(title)}</title><defs><clipPath id="flood-map-clip"><rect width="${width}" height="${height}"/></clipPath></defs>
      <rect width="${width}" height="${height}" fill="var(--site-surface)"/><g clip-path="url(#flood-map-clip)">${renderRoads()}${renderLabels()}${renderClosure()}${renderRoute(early, `early ${currentScenario === 'early' ? '' : 'ghost'}`)}${renderRoute(late, `late ${currentScenario === 'late' ? '' : 'ghost'}`)}<circle class="flood-decision" cx="${decision[0].toFixed(1)}" cy="${decision[1].toFixed(1)}" r="6"/><text class="flood-marker-label" x="${(decision[0] + 10).toFixed(1)}" y="${(decision[1] - 10).toFixed(1)}">decision point</text></g>
      <g transform="translate(20 ${height - 24})"><rect x="-8" y="-22" width="${scaleWidth + 55}" height="34" rx="3" fill="var(--site-surface)" opacity=".92"/><path d="M0 0H${scaleWidth}" stroke="var(--site-ink)" stroke-width="3"/><path d="M0 -4V4M${scaleWidth} -4V4" stroke="var(--site-ink)"/><text x="${scaleWidth / 2}" y="-8" text-anchor="middle" fill="var(--site-ink)" font-size="12">500 m</text></g>
      <text x="${width - 18}" y="${height - 16}" text-anchor="end" fill="var(--site-muted)" font-size="11">© OpenStreetMap contributors · local SVG</text>
    </svg>`;
    }
  function render() {
    const record = data.cases.find(item => item.id === currentCase) || data.cases[0];
    map.innerHTML = renderMap(record);
    const selected = record[currentScenario];
    evidence.earlyTime.textContent = `${formatMinutes(record.early.seconds)} min`;
    evidence.lateTime.textContent = `${formatMinutes(record.late.seconds)} min`;
    evidence.deltaTime.textContent = record.id.endsWith('000658') ? '+9.79 min' : formatDeltaSeconds(record.delta.seconds);
    evidence.deltaKm.textContent = record.id.endsWith('000658') ? '+6.42 km' : formatDeltaKm(record.delta.km);
    evidence.caseLabel.textContent = record.id.endsWith('000658') ? 'Case 000658 · ≤5 km' : 'Case 004103 · 8–9 km';
    evidence.scenarioLabel.textContent = currentScenario === 'early' ? 'Early avoidance' : 'Late rerouting';
    for (const button of caseButtons) button.setAttribute('aria-pressed', String(button.dataset.floodCase === currentCase));
    for (const button of scenarioButtons) button.setAttribute('aria-pressed', String(button.dataset.floodScenario === currentScenario));
    const svg = map.querySelector('svg');
    if (svg) {
      const isZh = root.lang.startsWith('zh');
      svg.setAttribute('aria-label', isZh ? '本地 OSM 道路背景、模拟路线、假定封路和重规划决策点' : 'Local OSM road context with a simulated route, assumed closure and rerouting decision point');
    }
  }
  for (const button of caseButtons) button.addEventListener('click', () => { currentCase = button.dataset.floodCase; render(); });
  for (const button of scenarioButtons) button.addEventListener('click', () => { currentScenario = button.dataset.floodScenario; render(); });
  document.addEventListener('site-language-change', render);
  render();
})();

