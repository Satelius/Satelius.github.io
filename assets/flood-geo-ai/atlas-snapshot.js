(() => {
  const mount = document.getElementById('flood-atlas-snapshot');
  if (!mount || !window.study) return;
  const {events, cells, bands} = window.study;
  const state = { engine: 'ors', cohort: 'natural', metric: 'min' };
  const letters = i => String.fromCharCode(65 + i);
  const median = values => {
    const sorted = values.slice().sort((a, b) => a - b);
    const middle = (sorted.length - 1) * 0.5;
    const lower = Math.floor(middle);
    return sorted[lower] + (sorted[Math.ceil(middle)] - sorted[lower]) * (middle - lower);
  };
  const fmt = value => Math.abs(value) < 0.005 ? '0.00' : `${value >= 0 ? '+' : '−'}${Math.abs(value).toFixed(2)}`;
  const delta = (row, metric) => {
    const value = row[4 + metric] - row[2 + metric];
    return metric ? value / 1000 : value / 60;
  };
  const labels = {
    en: { title: 'Event × distance evidence', subtitle: 'Median late rerouting − early avoidance · 100 paired trips per cell', time: 'min', distance: 'km', unit: 'Unit', engine: 'Engine', cohort: 'Sample', local: 'Local OSM', ors: 'Self-hosted ORS', natural: 'Natural crossing', forced: 'Required crossing', open: 'Open this cell in the atlas ↗', note: 'Each cell is a median of 100 paired route records. Click a cell to inspect the underlying trips.', summary: 'Medians by engine and sample', early: 'Early − baseline', late: 'Late − baseline', timing: 'Late − early' },
    zh: { title: '事件 × 距离证据', subtitle: '途中重规划 − 提前避让的中位数 · 每格 100 条配对行程', time: '分钟', distance: '公里', unit: '单位', engine: '引擎', cohort: '样本', local: '本地 OSM', ors: '自建 ORS', natural: '自然命中', forced: '指定路线', open: '在图集中打开此格 ↗', note: '每格是 100 条配对路线记录的中位数。点击格子可检查底层行程。', summary: '按引擎与样本的中位数', early: '提前 − 基准', late: '途中 − 基准', timing: '途中 − 提前' }
  };
  const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const locale = () => document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
  const text = key => labels[locale()][key];
  const atlasHref = (cell) => {
    const query = new URLSearchParams({ lang: locale(), engine: cell.engine === 'ors' ? 'ors' : 'local', case: cell.cohort === 'forced' ? '2' : '1', measure: 'timing', unit: state.metric === 'km' ? 'km' : 'min', event: events[cell.event].id, band: String(cell.band + 5) });
    return `../../flood-mobility/#${query}`;
  };
  const selectedCells = () => cells.filter(cell => cell.engine === state.engine && cell.cohort === state.cohort);
  const render = () => {
    const current = selectedCells();
    const metricIndex = state.metric === 'km' ? 1 : 0;
    const byKey = new Map(current.map(cell => [`${cell.event}-${cell.band}`, cell]));
    const unit = state.metric === 'km' ? text('distance') : text('time');
    const rows = events.map((event, eventIndex) => `<tr><th scope="row"><span class="atlas-letter">${letters(eventIndex)}</span>${escape(event.road)}</th>${bands.map((_, bandIndex) => {
      const cell = byKey.get(`${eventIndex}-${bandIndex}`);
      const value = median(cell.values.map(row => delta(row, metricIndex)));
      return `<td><a href="${escape(atlasHref(cell))}" aria-label="${escape(`${event.road} ${bands[bandIndex]} km ${fmt(value)} ${unit}`)}" title="${escape(text('open'))}">${fmt(value)}</a></td>`;
    }).join('')}</tr>`).join('');
    const summaryRows = ['local', 'ors'].flatMap(engine => ['natural', 'forced'].map(cohort => {
      const values = cells.filter(cell => cell.engine === engine && cell.cohort === cohort).flatMap(cell => cell.values.map(row => delta(row, metricIndex)));
      const early = median(cells.filter(cell => cell.engine === engine && cell.cohort === cohort).flatMap(cell => cell.values.map(row => (row[2 + metricIndex] - row[metricIndex]) / (metricIndex ? 1000 : 60))));
      const late = median(cells.filter(cell => cell.engine === engine && cell.cohort === cohort).flatMap(cell => cell.values.map(row => (row[4 + metricIndex] - row[metricIndex]) / (metricIndex ? 1000 : 60))));
      return `<tr><th scope="row">${text(engine)} · ${text(cohort)}</th><td>${fmt(early)}</td><td>${fmt(late)}</td><td>${fmt(median(values))}</td></tr>`;
    })).join('');
    mount.innerHTML = `<div class="atlas-snapshot-head"><div><p class="atlas-snapshot-kicker">PUBLIC ATLAS / 7 × 5 CELLS</p><h2>${text('title')}</h2><p>${text('subtitle')}</p></div><div class="atlas-snapshot-controls"><label>${text('engine')}<select data-atlas-setting="engine"><option value="ors"${state.engine === 'ors' ? ' selected' : ''}>${text('ors')}</option><option value="local"${state.engine === 'local' ? ' selected' : ''}>${text('local')}</option></select></label><label>${text('cohort')}<select data-atlas-setting="cohort"><option value="natural"${state.cohort === 'natural' ? ' selected' : ''}>${text('natural')}</option><option value="forced"${state.cohort === 'forced' ? ' selected' : ''}>${text('forced')}</option></select></label><label>Unit<select data-atlas-setting="metric"><option value="min"${state.metric === 'min' ? ' selected' : ''}>${text('time')}</option><option value="km"${state.metric === 'km' ? ' selected' : ''}>${text('distance')}</option></select></label></div></div><div class="atlas-table-wrap"><table class="atlas-snapshot-table"><caption>${text('subtitle')}</caption><thead><tr><th scope="col">Event</th>${bands.map(band => `<th scope="col">${band} km</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div><div class="atlas-snapshot-summary"><h3>${text('summary')}</h3><table><thead><tr><th scope="col">${text('engine')} · ${text('cohort')}</th><th scope="col">${text('early')}</th><th scope="col">${text('late')}</th><th scope="col">${text('timing')}</th></tr></thead><tbody>${summaryRows}</tbody></table></div><p class="atlas-snapshot-note">${text('note')} <a href="../../flood-mobility/">${locale() === 'zh' ? '打开完整交互图集 ↗' : 'Open the full interactive atlas ↗'}</a></p>`;
    mount.querySelectorAll('[data-atlas-setting]').forEach(control => control.addEventListener('change', event => { state[event.target.dataset.atlasSetting] = event.target.value; render(); }));
  };
  document.addEventListener('DOMContentLoaded', render);
  document.addEventListener('site-language-change', render);
})();
