import assert from 'node:assert/strict';
import {initialState,advance} from '../public/dev/beyond-the-bell/campus.js';
import {initProfile,appearance,editProfile,SKINS,HAIR,buy,levelFor} from '../public/dev/beyond-the-bell/profile.js';
import {styles,head} from '../public/dev/beyond-the-bell/character.js';
import {initWorld,chapterAction} from '../public/dev/beyond-the-bell/world.js';
let s=initProfile({...initialState(),profile:{name:'West',created:true,owned:['red'],shirt:'red'}});
assert.equal(s.profile.style,0);
assert.equal(s.profile.shirt,'red');
for(const id of ['principal','jordan','slip','principal'])s=initWorld(advance(s,id));
assert.equal(s.chapter,1);
assert.equal(s.xp,100);
for(let i=0;i<styles.length;i++){
  s=initProfile(JSON.parse(JSON.stringify(editProfile(s,{style:i,hair:HAIR[i],skin:SKINS[i]}))));
  const actor=appearance(s);
  assert.equal(actor.style,i);
  assert.equal(actor.skin,SKINS[i]);
  assert.equal(actor.hair,HAIR[i]);
  assert.equal(s.profile.name,'West');
  assert.equal(s.profile.shirt,'red');
  assert.ok(s.inventory.includes('Mysterious key'));
  for(const dir of ['up','down','left','right']){
    let pixels=0;
    head({fillRect(x,y){assert.ok(x>=0&&x<24&&y>=0&&y<18);assert.ok(this.fillStyle);pixels++}},actor,dir,v=>v);
    assert.ok(pixels>100);
  }
}
for(const id of ['archive-door','founders-journal','principal','principal'])s=chapterAction(s,id).state;
assert.deepEqual([s.chapter,s.credits,s.xp],[4,125,225]);
const purchased=buy(s,'green').state;
assert.equal(purchased.credits,110);
assert.equal(levelFor(purchased.xp),levelFor(s.xp));
console.log('Legacy save, all styles and directions, chapter rewards and shop passed.');
