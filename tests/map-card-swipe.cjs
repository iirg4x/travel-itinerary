'use strict';
const assert=require('node:assert/strict');
(async()=>{
 const {mapSwipeDirection:direction}=await import('../assets/map-card-swipe.js');
 assert.equal(direction(-100,0,340,300),1);
 assert.equal(direction(100,12,340,300),-1);
 assert.equal(direction(-10,1,340,20),0);
 assert.equal(direction(105,98,340,100),0);
 assert.equal(direction(-33,3,340,50),1);
 assert.equal(direction(-33,3,340,250),0);
 console.log('PASS Map-card swipe distance, fast flick, vertical tolerance and directions');
})().catch(error=>{console.error(error);process.exitCode=1;});
