import assert from 'node:assert/strict';
import {initialState} from '../public/dev/beyond-the-bell/campus.js';
import {initWorld,ZONES,visitObject} from '../public/dev/beyond-the-bell/world.js';
import {chartObjective,recordChartClue,restoreChart} from '../public/dev/beyond-the-bell/star-chart.js';

const start=initWorld(initialState());
assert.equal(start.starChart.seen,false);
assert.equal(recordChartClue(start.starChart,'library-bookshelf','yearbook'),start.starChart);
assert.equal(recordChartClue(start.starChart,'lens-bench','concave'),start.starChart);
const clues=[['library-bookshelf','sky'],['lens-bench','convex']];
for(const order of [clues,[...clues].reverse()]){
  const first=recordChartClue(start.starChart,...order[0]);
  assert.equal(restoreChart(first,'orion'),first);
  const both=recordChartClue(first,...order[1]);
  assert.match(chartObjective(both),/observatory display/);
  assert.equal(restoreChart(both,'north-star'),both);
  assert.equal(restoreChart(both,'moon'),both);
  const restored=restoreChart(both,'orion');
  assert.equal(restored.restored,true);
  assert.equal(restoreChart(restored,'orion'),restored);
  assert.deepEqual(initWorld(JSON.parse(JSON.stringify({...start,starChart:restored}))).starChart,restored);
}
const display=ZONES.upper.objects.find(object=>object.id==='science-display');
assert.equal(display.station,'star-chart');
assert.ok(visitObject(start,display).zoneDiscoveries.includes(display.id));
console.log('Both clue orders, wrong choices, restored save and existing observatory discovery passed.');
