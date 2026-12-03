import { measure } from '../../ui-redline-acceptance/assets/web/runtime.mjs';

const plan = await (await fetch('./plan.json')).json();
const panels = [...document.querySelectorAll('.panel')];
const toggle = document.querySelector('#show-guides');
toggle.checked = new URLSearchParams(location.search).get('guides') !== '0';
const template = document.querySelector('#table');

for (const panel of panels) {
  panel.querySelector('.scroll').append(template.content.cloneNode(true));
}

function drawGuides(cell, boxes) {
  const { cell: frame, slot, pill } = boxes;
  const layer = document.createElement('div');
  layer.className = 'guide-layer';
  layer.hidden = !toggle.checked;
  layer.setAttribute('aria-hidden', 'true');

  function guide(kind, style) {
    const element = document.createElement('i');
    element.className = 'guide ' + kind;
    Object.assign(element.style, style);
    layer.append(element);
  }

  guide('cell');
  guide('slot-end', {
    left: slot.right - frame.left + 'px',
    top: pill.top - frame.top - 4 + 'px',
    height: pill.height + 8 + 'px',
  });
  guide('pill-box', {
    left: pill.left - frame.left + 'px',
    top: pill.top - frame.top + 'px',
    width: pill.width + 'px',
    height: pill.height + 'px',
  });
  cell.append(layer);
}

function update(panel) {
  const mode = panel.dataset.mode;
  const selectors = {};
  for (const { id } of plan.checks) {
    const cell = `[data-mode="${mode}"] [data-row="${id}"] [data-column="status"]`;
    selectors[id + '-cell'] = cell;
    selectors[id + '-slot'] = cell + ' .slot';
    selectors[id + '-pill'] = cell + ' .pill';
  }
  const sample = measure(selectors, { route: plan.context.route, mode });
  const measured = new Set();
  const failed = [];
  let maxClip = 0;

  for (const { id, expected, tolerance } of plan.checks) {
    const boxes = {
      cell: sample.nodes[id + '-cell'],
      slot: sample.nodes[id + '-slot'],
      pill: sample.nodes[id + '-pill'],
    };
    if (Object.values(boxes).some(box => !box || box.width <= 0 || box.height <= 0)) {
      failed.push(id);
      continue;
    }
    const { pill, slot } = boxes;
    const clipped = Math.max(0, pill.right - slot.right, slot.left - pill.left);
    sample.nodes[id] = { clipped };
    maxClip = Math.max(maxClip, clipped);
    if (Math.abs(clipped - expected) > tolerance) failed.push(id);
    measured.add(id);
    const cell = document.querySelector(selectors[id + '-cell']);
    cell.querySelector('.guide-layer')?.remove();
    drawGuides(cell, boxes);
  }

  // Read the rendered rows independently of the geometry plan.
  const rows = [...panel.querySelectorAll('tbody tr')].map(row => row.dataset.row);
  const covered = rows.filter(id => measured.has(id));
  const complete = covered.length === rows.length && measured.size === rows.length &&
    new Set(rows).size === rows.length;
  const score = panel.querySelector('.score');
  score.dataset.pass = String(failed.length === 0 && complete);
  score.textContent = complete ? `最大裁切 ${Number(maxClip.toFixed(2))} px` : '有状态格漏测';
  panel.querySelector('.coverage').textContent = `状态格采样 ${covered.length}/${rows.length} · 布局检查 ${plan.checks.length - failed.length}/${plan.checks.length} 通过`;
  const download = document.querySelector('#' + mode + '-sample');
  if (download.href.startsWith('blob:')) URL.revokeObjectURL(download.href);
  download.href = URL.createObjectURL(new Blob(
    [JSON.stringify(sample, null, 2) + '\n'],
    { type: 'application/json' },
  ));
}

await document.fonts.ready;
for (const panel of panels) update(panel);
toggle.addEventListener('change', () => {
  for (const layer of document.querySelectorAll('.guide-layer')) layer.hidden = !toggle.checked;
});
const resize = new ResizeObserver(() => {
  for (const panel of panels) update(panel);
});
for (const panel of panels) resize.observe(panel);
