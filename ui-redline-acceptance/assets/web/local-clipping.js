({scope, row, key, keyNode, target, boundary, guides = false}) => {
  const viewport = {width: innerWidth, height: innerHeight, dpr: devicePixelRatio, x: scrollX, y: scrollY};
  const roots = [...document.querySelectorAll(scope)];
  if (roots.length !== 1) return {viewport, rows:[], issues:[{reason:'scope-match-count', count:roots.length}]};
  const instances = [...roots[0].querySelectorAll(row)];
  const rows = [], issues = [], seen = new Set();
  if (!instances.length) issues.push({reason:'no-rows'});

  const one = (root, selector) => {
    const candidates = [...root.querySelectorAll(selector)];
    return candidates.length === 1 ? candidates[0] : null;
  };
  const box = element => element.getBoundingClientRect().toJSON();
  const clips = mode => ['hidden','clip','scroll','auto'].includes(mode);
  const scrollport = element => {
    const b = box(element);
    const left = b.left + element.clientLeft, top = b.top + element.clientTop;
    return {left, top, right:left+element.clientWidth, bottom:top+element.clientHeight};
  };
  const distances = (inside, limit, x, y) => ({
    left: x ? Math.max(0,limit.left-inside.left) : 0,
    right: x ? Math.max(0,inside.right-limit.right) : 0,
    top: y ? Math.max(0,limit.top-inside.top) : 0,
    bottom: y ? Math.max(0,inside.bottom-limit.bottom) : 0,
  });

  instances.forEach((item,index) => {
    const id = (keyNode ? one(item,keyNode) : item)?.getAttribute(key)?.trim();
    if (!id || seen.has(id)) {
      issues.push({id:id||null, index, reason:id?'duplicate-key':'missing-key'});
      return;
    }
    seen.add(id);
    const outer = one(item,boundary), element = one(item,target);
    if (!outer || !element || !outer.contains(element) || !element.getClientRects().length ||
        getComputedStyle(element).visibility !== 'visible') {
      issues.push({id,reason:'visible-target-or-boundary-unavailable'});
      return;
    }
    const actual = box(element), limit = box(outer);
    if (!actual.width || !actual.height || !limit.width || !limit.height) {
      issues.push({id,reason:'empty-geometry'});
      return;
    }
    const limits = [{kind:'boundary',box:limit,x:true,y:true}];
    for (let parent=element.parentElement; parent && item.contains(parent); parent=parent.parentElement) {
      const style = getComputedStyle(parent);
      const x = clips(style.overflowX), y = clips(style.overflowY);
      if (x || y) limits.push({kind:'clipping-ancestor',box:scrollport(parent),x,y});
    }
    const overflow = {left:0,right:0,top:0,bottom:0};
    const restricting = {left:null,right:null,top:null,bottom:null};
    for (const candidate of limits) {
      const difference = distances(actual,candidate.box,candidate.x,candidate.y);
      for (const edge of Object.keys(overflow)) {
        if (difference[edge] <= overflow[edge]) continue;
        overflow[edge] = difference[edge];
        restricting[edge] = candidate;
      }
    }
    rows.push({id,actual,boundary:limit,overflow,restricting,maxOverflow:Math.max(...Object.values(overflow))});
  });

  if (guides) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns,'svg');
    svg.setAttribute('aria-hidden','true');
    Object.assign(svg.style,{position:'fixed',inset:'0',width:'100vw',height:'100vh',
      overflow:'hidden',pointerEvents:'none',zIndex:'2147483647'});
    const rect = (b,color,dash) => {
      const node = document.createElementNS(ns,'rect');
      for (const [name,value] of Object.entries({
        x:b.left,y:b.top,width:b.right-b.left,height:b.bottom-b.top,fill:'none',
        stroke:color,'stroke-width':1,'stroke-dasharray':dash,
      })) node.setAttribute(name,value);
      svg.append(node);
    };
    for (const result of rows) {
      rect(result.boundary,'#b74d69','none');
      const limitingBoxes = new Set(Object.values(result.restricting).filter(Boolean));
      for (const limit of limitingBoxes) rect(limit.box,'#926816','3 2');
      rect(result.actual,'#31669b','4 2');
    }
    document.body.append(svg);
  }
  return {viewport,rows,issues,expected:instances.length};
}
