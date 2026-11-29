/* Shared ordering for tabs and route direction. */
 const keys=['trip','map','spend','convert'];
 const family=view=>view?.tab?(keys.includes(view.tab)?view.tab:'trip'):null;
 function direction(from,to){
  if(!from||!to||from.params?.id!==to.params?.id)return 0;
  const a=keys.indexOf(family(from)),b=keys.indexOf(family(to));return a<0||b<0?0:Math.sign(b-a);
 }
 function windowDirection(from,to){
  if(!from||!to)return 0;
  const tabs=direction(from,to);if(tabs)return tabs;
  if(from.params?.id&&from.params.id===to.params?.id&&from.level!==to.level)return to.level>from.level?1:-1;
  if(!family(from)&&family(to))return 1;
  if(family(from)&&!family(to))return -1;
  if(from.level!==to.level)return to.level>from.level?1:-1;
  const day=view=>Number.isInteger(view.idx)?view.idx:Number(view.params?.n||0)-1;
  const delta=day(to)-day(from);if(delta)return Math.sign(delta);
  return 1;
 }

export { direction, family, keys, windowDirection };
