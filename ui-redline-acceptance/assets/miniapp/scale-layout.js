// All positions are in document CSS pixels. The template applies scrollTop once.
const labelHeight = 11;
const inset = 1;

function overlap(a, b) {
  return Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
    * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
}

function positions(d, labelWidth, cx, cy) {
  const xHalf = labelWidth / 2;
  const yHalf = labelHeight / 2;
  const candidates = [];
  if (d.axis === 'x') {
    const preferred = d.labelBelow ? 1 : -1;
    for (const dy of [8, 15, 23, 33]) {
      for (const side of [preferred, -preferred]) {
        for (const dx of [0, -xHalf, xHalf, -labelWidth, labelWidth]) {
          candidates.push([cx + dx, cy + side * (dy + yHalf - 4)]);
        }
      }
    }
  } else {
    const preferred = d.side === 'before' ? -1 : 1;
    for (const dx of [3, 11, 22, 32]) {
      for (const side of [preferred, -preferred]) {
        for (const dy of [0, -yHalf, yHalf, -labelHeight, labelHeight]) {
          candidates.push([cx + side * (dx + xHalf), cy + dy]);
        }
      }
    }
  }
  return candidates;
}

function endpoint(cx, cy, rect) {
  return {
    x: Math.min(rect.right, Math.max(rect.left, cx)),
    y: Math.min(rect.bottom, Math.max(rect.top, cy)),
  };
}

// input: {id, axis, x, y, length, labelBelow?, side?}. avoid contains actual
// text or control rectangles; excluding parent containers leaves usable whitespace.
function layoutScales(dimensions, {unit, width, contentHeight, avoid = []}) {
  if (!(unit > 0 && width > 0 && contentHeight > 0)) throw new Error('Invalid scale layout bounds or spacing unit');
  const scales = dimensions.filter(d => Number.isFinite(d.length) && d.length > 0);
  const extents = scales.map(d => ({
    left: d.x - (d.axis === 'y' ? 2 : 0),
    right: d.x + (d.axis === 'x' ? d.length : 3),
    top: d.y - (d.axis === 'x' ? 2 : 0),
    bottom: d.y + (d.axis === 'y' ? d.length : 3),
  }));
  const labels = [];
  // Reserve a common reading column for labels on the same vertical ruler chain.
  const reserved=new Map(), chains=new Map();
  const valueOf=d=>String(Number((d.length/unit).toFixed(2)))+'×';
  const widthOf=value=>Math.min(width,Math.ceil(value.length*6.2+1));
  for(const d of scales){
    if(d.axis!=='y'||!d.group||valueOf(d)==='1×')continue;
    if(!chains.has(d.group))chains.set(d.group,[]);
    chains.get(d.group).push(d);
  }
  for(const chain of chains.values()){
    if(chain.length<2)continue;
    let best;
    for(const side of [1,-1]){
      const boxes=chain.map(d=>{
        const w=widthOf(valueOf(d)),cy=d.y+d.length/2;
        const l=side===1?d.x+3:d.x-3-w,t=Math.max(inset,Math.min(contentHeight-labelHeight-inset,cy-labelHeight/2));
        return {left:l,right:l+w,top:t,bottom:t+labelHeight};
      });
      if(boxes.some((b,i)=>b.left<inset||b.right>width-inset||labels.some(r=>overlap(b,r))||boxes.slice(0,i).some(r=>overlap(b,r))))continue;
      const score=boxes.reduce((total,b)=>total+avoid.reduce((v,r)=>v+overlap(b,r),0),0);
      if(!best||score<best.score)best={boxes,score};
    }
    if(!best)continue;
    chain.forEach((d,i)=>{reserved.set(d.id,best.boxes[i]);labels.push(best.boxes[i]);});
  }
  return scales.map(d => {
    if (!Number.isFinite(d.x) || !Number.isFinite(d.y) || !['x','y'].includes(d.axis)) throw new Error('Invalid scale: ' + d.id);
    const label=valueOf(d);
    if(label==='1×')return {...d,label:'',hideValue:true,leaderLength:0};
    const labelWidth=widthOf(label);
    const fixed=reserved.get(d.id);
    if(fixed)return {...d,label,labelWidth,labelLeft:fixed.left-d.x,labelTop:fixed.top-d.y,leaderLength:0};
    const cx = d.x + (d.axis === 'x' ? d.length / 2 : 0);
    const cy = d.y + (d.axis === 'y' ? d.length / 2 : 0);
    let best;
    const options = positions(d, labelWidth, cx, cy);
    // A 4px vertical gap may run across an entire text column. Its label
    // can sit just outside that column, with the leader inside the gap.
    if (d.axis === 'y') {
      for (const r of avoid) {
        if (cy < r.top - labelHeight || cy > r.bottom + labelHeight || cx < r.left - labelWidth || cx > r.right + labelWidth) continue;
        options.push([r.left - labelWidth / 2 - 1, cy], [r.right + labelWidth / 2 + 1, cy]);
      }
    }
    for (const [x,y] of options) {
      const left = Math.max(inset, Math.min(width - labelWidth - inset, x - labelWidth / 2));
      const top = Math.max(inset, Math.min(contentHeight - labelHeight - inset, y - labelHeight / 2));
      const rect = {left, top, right: left + labelWidth, bottom: top + labelHeight};
      const gap = endpoint(cx, cy, rect);
      const distance = Math.hypot(gap.x - cx, gap.y - cy);
      const score = labels.reduce((sum, r) => sum + 500 * overlap(rect,r), 0)
        + avoid.reduce((sum, r) => sum + 6 * overlap(rect,r), 0)
        + extents.reduce((sum, r) => sum + 3 * overlap(rect,r), 0)
        + distance + 0.15 * Math.hypot(left + labelWidth / 2 - cx, top + labelHeight / 2 - cy);
      if (!best || score < best.score) best = {score, rect, gap, distance};
    }
    const {rect,gap,distance} = best;
    labels.push({left:rect.left-1, right:rect.right+1, top:rect.top-1, bottom:rect.bottom+1});
    return {...d, label, labelWidth, labelLeft:rect.left-d.x, labelTop:rect.top-d.y,
      leaderLeft:cx-d.x, leaderTop:cy-d.y, leaderLength:distance>5?distance:0,
      leaderAngle:Math.atan2(gap.y-cy,gap.x-cx)*180/Math.PI};
  });
}

module.exports = {layoutScales};
