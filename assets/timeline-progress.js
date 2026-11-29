// One accent segment starts at each completed stop. A segment cannot
// carry the accent past the first uncompleted stop or the final marker.
function timelineProgress(markers,tail=0){
 const lines=[];
 for(let i=0;i<markers.length;i++){
  const current=markers[i],next=markers[i+1];
  if(!current.visited)continue;
  const length=next?next.y-current.y:tail;
  if(length>0)lines.push({start:current.y,length,fade:!next?.visited});
 }
 return lines;
}
export { timelineProgress };
