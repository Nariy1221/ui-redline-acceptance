let overlay;

export function clearGuides() {
  overlay?.remove();
  overlay = undefined;
}

export function showGuides(guides) {
  clearGuides();
  overlay = document.createElement('div');
  overlay.dataset.uiRedline = '';
  overlay.setAttribute('aria-hidden', 'true');
  Object.assign(overlay.style, {
    position: 'fixed', inset: '0', zIndex: '2147483647', pointerEvents: 'none', overflow: 'hidden',
  });
  for (const [axis, positions] of Object.entries(guides)) {
    const vertical = axis === 'x';
    for (const position of positions) {
      const line = document.createElement('div');
      Object.assign(line.style, vertical ? {
        position: 'absolute', top: '0', bottom: '0', left: `${position}px`,
        borderLeft: '1px solid #d30053', opacity: '0.72',
      } : {
        position: 'absolute', left: '0', right: '0', top: `${position}px`,
        borderTop: '1px dashed #0064be', opacity: '0.72',
      });
      overlay.append(line);
    }
  }
  const center = document.createElement('div');
  center.dataset.redlineCenter = '';
  Object.assign(center.style, {
    position: 'absolute', top: '0', bottom: '0', left: '50%', width: '1px',
    transform: 'translateX(-50%)', borderLeft: '1px dashed #8524bd', boxSizing: 'border-box', opacity: '0.8',
  });
  overlay.append(center);
  document.body.append(overlay);
}

function px(value) {
  return typeof value === 'string' && /^-?[\d.]+px$/.test(value) ? Number.parseFloat(value) : null;
}

export function measure(selectors, context) {
  const viewport = { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight };
  const nodes = { viewport };
  for (const [id, selector] of Object.entries(selectors)) {
    const element = document.querySelector(selector);
    if (!element) continue;
    const { left, right, top, bottom, width, height } = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    nodes[id] = {
      left, right, top, bottom, width, height, fontSize: px(style.fontSize), lineHeight: px(style.lineHeight),
      fontFamily: style.fontFamily, fontWeight: style.fontWeight,
      paddingLeft: px(style.paddingLeft), paddingRight: px(style.paddingRight),
      paddingTop: px(style.paddingTop), paddingBottom: px(style.paddingBottom),
    };
  }
  return { version: 1, unit: 'css-px', context: { ...context, ...viewport, dpr: devicePixelRatio }, nodes };
}
