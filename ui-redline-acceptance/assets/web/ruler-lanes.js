// One document-space coordinate per related chain, independently of axis.
function rulerLanes(){
  const entries=new Map();
  return {
    define(group,axis,cross,ids){
      for(const id of ids){
        if(entries.has(id))throw Error('Repeated ruler lane assignment: '+id);
        entries.set(id,{group,axis,cross});
      }
    },
    get(id,axis){
      const entry=entries.get(id);
      if(!entry||entry.axis!==axis||!Number.isFinite(entry.cross))throw Error('Invalid ruler lane: '+id);
      return entry;
    },
    audit(rendered,tolerance=1){
      return Array.from(entries,([id,entry])=>{
        const cross=rendered.get(id);
        const delta=Number.isFinite(cross)?Math.abs(cross-entry.cross):null;
        return {id,...entry,actual:cross,delta,passed:delta!==null && delta<=tolerance};
      });
    }
  };
}
if(typeof module!=='undefined' && module.exports)module.exports={rulerLanes};
else globalThis.rulerLanes=rulerLanes;
