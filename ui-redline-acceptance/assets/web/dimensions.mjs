const NS='http://www.w3.org/2000/svg';
function element(name,attrs,parent) {
  const node=document.createElementNS(NS,name);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
  parent.append(node);
  return node;
}
// The ratio is attached to the same SVG group as the two measured endpoints.
export function ratioText(distance,unit) {
  return Number((distance/unit).toFixed(2))+'×';
}
function textBounds() {
  const result=[];
  const walker=document.createTreeWalker(document.querySelector('main'),NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
    if(!walker.currentNode.textContent.trim())continue;
    const range=new Range();
    range.selectNodeContents(walker.currentNode);
    for(const r of range.getClientRects()){
      result.push({x:r.left+scrollX,y:r.top+scrollY,w:r.width,h:r.height});
    }
  }
  return result;
}
const overlap=(a,b)=>a.x<b.x+b.w && b.x<a.x+a.w && a.y<b.y+b.h && b.y<a.y+a.h;
function positionLabel(label,group,axis,x,y,width,height,obstacles) {
  // Place using actual font metrics. Clamped positions keep the entire number inside the page.
  const box=label.getBBox(),w=box.width,h=box.height;
  const vert=axis==='y';
  let best=null;
  for(const side of [1,-1]){
    for(const away of [3,8,14,22,32,44]){
      for(const along of [0,-8,8,-14,14,-22,22,-32,32]){
        const dx=vert?side*(w/2+away):along,dy=vert?along:-side*(h/2+away);
        const left=Math.max(1,Math.min(width-w-1,x+dx-w/2));
        const top=Math.max(1,Math.min(height-h-1,y+dy-h/2));
        const bounds={x:left-0.5,y:top-0.5,w:w+1,h:h+1};
        const score=10000*obstacles.filter(r=>overlap(r,bounds)).length+
          (left+w/2-x)**2+(top+h/2-y)**2+away*.1;
        if(!best||score<best.score)best={left,top,bounds,score};
      }
    }
  }
  const {left,top,bounds}=best;
  label.setAttribute('x',left-box.x);
  label.setAttribute('y',top-box.y);
  obstacles.push(bounds);
  const toX=Math.max(left,Math.min(left+w,x)),toY=Math.max(top,Math.min(top+h,y));
  if(Math.hypot(toX-x,toY-y)>7){
    element('line',{x1:x,y1:y,x2:toX,y2:toY,stroke:'#9b927c','stroke-width':.6,'data-part':'leader'},group);
  }
}
export function paintDimensions(layer,measurements,width,height,omit,unit,ratiosVisible=true) {
  const svg=element('svg',{width,height,class:'dimension-sheet'},layer);
  const obstacles=textBounds();
  for(const m of measurements){
    if(m.id===omit || m.id==='flour.icon-copy' && omit==='flour')continue;
    const vert=m.axis==='y',x1=vert?m.cross:m.start,y1=vert?m.start:m.cross;
    const x2=vert?m.cross:m.end,y2=vert?m.end:m.cross;
    const ink=m.ok?(vert?'#236861':'#79561c'):'#af204f';
    const group=element('g',{'data-dimension':m.id,fill:'none',stroke:ink,'stroke-width':.85},svg);
    const line=(x1,y1,x2,y2,role)=>element('line',{x1,y1,x2,y2,'data-part':role},group);
    line(x1,y1,x2,y2,'span');
    for(const [x,y,role] of [[x1,y1,'start'],[x2,y2,'end']]) {
      if(vert)line(x-2.5,y,x+2.5,y,role);
      else line(x,y-2.5,x,y+2.5,role);
    }
    if(ratiosVisible && ratioText(m.actual,unit)!=='1×' && window.reviewOmitRatio!==m.id){
      const label=element('text',{x:0,y:0,'data-ratio':m.id,stroke:'none',fill:ink,
        'font-size':9.5,'font-weight':600,'font-family':'system-ui,sans-serif'},group);
      label.textContent=ratioText(m.actual,unit);
      positionLabel(label,group,m.axis,(x1+x2)/2,(y1+y2)/2,width,height,obstacles);
    }
  }
  return svg;
}// Draw each hierarchy locally so its alignment survives wrapping and scrolling.
export function paintStructure(svg,id,kind,box,edges,ledger) {
  for(const edge of edges){
    const key=id+'.'+edge;
    ledger.expected.push(key);
    if(!box || !(box.w>0 && box.h>0))continue;
    const vertical=edge==='left'||edge==='right';
    const x=edge==='right'?box.right:box.x,y=edge==='bottom'?box.bottom:box.y;
    const x2=vertical?x:box.right,y2=vertical?box.bottom:y;
    ledger.measured.push(key);
    if(window.reviewOmitEdge===key)continue;
    const node=element('line',{x1:x,y1:y,x2,y2,'data-structure':key,class:'edge-'+kind},svg);
    const matrix=node.getScreenCTM();
    if(!matrix || !node.checkVisibility() || node.getTotalLength()<=0)continue;
    const start=node.getPointAtLength(0).matrixTransform(matrix);
    const end=node.getPointAtLength(node.getTotalLength()).matrixTransform(matrix);
    const error=Math.max(Math.abs(start.x+scrollX-x),Math.abs(start.y+scrollY-y),
      Math.abs(end.x+scrollX-x2),Math.abs(end.y+scrollY-y2));
    if(error<=1)ledger.painted.push(key);
  }
}

export function readEndpoints(svg,measurements,tolerance=1){
  const plan=new Map(measurements.map(m=>[m.id,m]));
  const aligned=[],issues=[];
  for(const group of svg.querySelectorAll('[data-dimension]')){
    const id=group.dataset.dimension,m=plan.get(id);
    if(!m){issues.push({id,issue:'unexpected'});continue;}
    const coords=['start','end'].map(part=>{
      const node=group.querySelector('[data-part="'+part+'"]');
      if(!node || !node.getScreenCTM() || !node.checkVisibility())return null;
      const p=node.getPointAtLength(node.getTotalLength()/2).matrixTransform(node.getScreenCTM());
      return {x:p.x+scrollX,y:p.y+scrollY};
    });
    const axis=m.axis,other=axis==='x'?'y':'x';
    const deltas=coords.map((p,i)=>p?Math.max(Math.abs(p[axis]-(i?m.end:m.start)),Math.abs(p[other]-m.cross)):Infinity);
    if(deltas.every(d=>d<=tolerance))aligned.push(id);
    else issues.push({id,issue:'endpoint',coords,deltas});
  }
  return {aligned,issues};
}

export function readRatios(svg,measurements,unit) {
  const expected=new Map(measurements.map(m=>[m.id,ratioText(m.actual,unit)]));
  const painted=[], issues=[];
  for(const node of svg.querySelectorAll('[data-ratio]')){
    const id=node.dataset.ratio, rect=node.getBoundingClientRect();
    const visible=rect.width>0 && rect.height>0 && node.checkVisibility() && node.closest('[data-dimension]')?.dataset.dimension===id;
    if(!visible || node.textContent!==expected.get(id)){issues.push(id);continue;}
    painted.push(id);
  }
  return {painted,issues};
}
