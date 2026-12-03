const styleProperties = [
  'font-size', 'line-height', 'font-family', 'font-weight',
  'padding-left', 'padding-right', 'padding-top', 'padding-bottom',
];

function px(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return typeof value === 'string' && /^-?[\d.]+px$/.test(value) ? parseFloat(value) : null;
}

function measure(platform, selectors, context, scope) {
  const { windowWidth: width, windowHeight: height, pixelRatio: dpr } = platform.getWindowInfo();
  const query = platform.createSelectorQuery();
  if (scope) query.in(scope);
  const entries = Object.entries(selectors);
  for (const [, selector] of entries) {
    query.select(selector).fields({ rect: true, size: true, computedStyle: styleProperties });
  }
  return new Promise(resolve => query.exec(results => {
    const nodes = { viewport: { width, height } };
    entries.forEach(([id], index) => {
      const result = results?.[index];
      if (!result) return;
      const { left, right, top, bottom, width, height } = result;
      nodes[id] = { left, right, top, bottom, width, height };
      for (const name of styleProperties) {
        const field = name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
        const value = result[name] ?? result[field];
        nodes[id][field] = name === 'font-family' || name === 'font-weight' ? value : px(value);
      }
    });
    resolve({ version: 1, unit: 'css-px', context: { ...context, width, height, dpr }, nodes });
  }));
}

module.exports = { measure };
