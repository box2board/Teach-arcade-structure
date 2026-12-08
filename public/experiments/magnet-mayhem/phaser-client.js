import { WEBGL, CANVAS, Game, Scene, Scale } from './phaser.esm.min.js';
import { mount as mountControls } from '../../multiplayer/mini-games/multiplayer/magnet-mayhem/client.js';
import * as park from '../../multiplayer/mini-games/multiplayer/magnet-mayhem/fairgrounds.js';
import { prizeCrates, attendantsAt } from '../../multiplayer/mini-games/multiplayer/magnet-mayhem/hazards.js';
import { buildBackdrop, ticket, steelBall, drawPrizeCrate, drawAttendant, teamColors } from '../../multiplayer/mini-games/multiplayer/magnet-mayhem/park-view.js';
import { drawCharacterToken } from '../../multiplayer/lib/character-tokens.js';

class Fairground extends Scene {
  preload() {
    this.load.image('art', '/multiplayer/mini-games/multiplayer/magnet-mayhem/fairgrounds-art.png');
  }
  texture(key, size, paint) {
    const surface = document.createElement('canvas');
    surface.width = surface.height = size;
    const ctx = surface.getContext('2d');
    ctx.translate(size / 2, size / 2);
    ctx.textAlign = 'center';
    paint(ctx);
    this.textures.addCanvas(key, surface);
  }
  create() {
    const art = this.textures.exists('art') ? this.textures.get('art').getSourceImage() : null;
    this.textures.addCanvas('board', buildBackdrop(document, art));
    this.add.image(0, 0, 'board').setOrigin(0);
    const center = { x: 0, y: 0 };
    this.texture('ticket', 48, ctx => ticket(ctx, center));
    this.texture('gold', 48, ctx => ticket(ctx, center, true));
    this.texture('ball', 48, ctx => steelBall(ctx, 0, 0));
    this.texture('crate', 72, ctx => drawPrizeCrate(ctx, { ...center, r: 25 }));
    this.texture('attendant', 96, ctx => drawAttendant(ctx, { ...center, r: 21, vx: 1 }));
    this.tokens = park.tickets.map(p => this.add.image(p.x, p.y, 'ticket'));
    this.gold = this.add.image(park.golden.x, park.golden.y, 'gold');
    this.tweens.add({ targets: this.gold, scale: 1.2, yoyo: true, repeat: -1, duration: 600 });
    this.crates = prizeCrates.map(p => this.add.image(p.x, p.y, 'crate'));
    this.carts = prizeCrates.map(() => this.add.image(0, 0, 'attendant'));
    this.bumpers = park.districts.map(() => this.add.circle(0, 0, 21, 0xc35e64).setStrokeStyle(4, 0xffce94));
    this.avatars = new Map();
    this.beams = this.add.graphics();
    this.ball = this.add.image(0, 0, 'ball').setDepth(3);
    this.you = this.add.text(0, 0, 'YOU', {font: 'bold 11px sans-serif', backgroundColor:'#152b40'}).setOrigin(.5,1).setDepth(4);
    this.guide = this.add.image(0,0,'ball').setScale(.7).setDepth(7);
    this.hud = this.add.graphics().setDepth(6);
    this.popups = new Map();
    this.game.canvas.dataset.backend = this.game.renderer.type === CANVAS ? 'Phaser Canvas' : 'Phaser WebGL';
  }
  avatar(m) {
    let sprite = this.avatars.get(m.id);
    if (!sprite) {
      const key = 'portrait-' + m.characterId + '-' + m.team;
      if (!this.textures.exists(key)) this.texture(key, 72, ctx =>
        drawCharacterToken(ctx, { ...m, x:0, y:0 }, teamColors[m.team % 8] || '#ace'));
      const base = this.add.circle(0, 0, 20, 0x397997).setStrokeStyle(2, 0x182f43);
      sprite = this.add.container(0, 0, [base, this.add.image(0, 0, key)]).setDepth(2);
      this.avatars.set(m.id, sprite);
    }
    sprite.setPosition(m.x, m.y);
    sprite.first.setFillStyle(m.input.attract ? 0xc25977 : 0x397997);
  }
  draw(w, h, s, players, id) {
    if (this.scale.width !== w || this.scale.height !== h) this.scale.resize(w,h);
    const me = players.find(p => p.id === id);
    const view = park.cameraFor(me, w/h);
    this.cameras.main.setZoom(w/view.w).centerOn(view.x + view.w/2, view.y + view.h/2);
    this.beams.clear().lineStyle(2, 0x9dfff0, .8);
    for (const m of players) {
      this.avatar(m);
      if (m.input.attract && Math.hypot(m.x-s.ball.x,m.y-s.ball.y)<350)
        this.beams.lineBetween(m.x,m.y,s.ball.x,s.ball.y);
    }
    this.you.setVisible(!!me);
    if (me) this.you.setPosition(me.x,me.y-32);
    this.ball.setPosition(s.ball.x,s.ball.y);
    this.tokens.forEach((obj,i) => obj.setVisible(s.ticketReady[i] <= s.elapsed));
    this.gold.setVisible(!s.goldTaken && s.elapsed>=20);
    this.crates.forEach(obj => obj.setVisible(!!s.fairgroundHazards));
    attendantsAt(s.elapsed).forEach((p,i) => this.carts[i].setVisible(!!s.fairgroundHazards).setPosition(p.x,p.y).setFlipX(p.vx<0));
    s.barriers.forEach((b,i) => this.bumpers[i].setPosition(b.x,b.y));
    for (const e of s.effects) {
      const key = [e.at,e.x,e.y,e.text].join('/');
      if (this.popups.has(key)) continue;
      const label = this.add.text(e.x,e.y-22,e.text,{font:'bold 20px Georgia',color:'#fff1a0',stroke:'#342333',strokeThickness:3}).setOrigin(.5).setDepth(5);
      this.popups.set(key,e.at);
      this.tweens.add({targets:label,y:label.y-35,alpha:0,duration:850,onComplete:()=>label.destroy()});
    }
    for (const [key,time] of this.popups) if(s.elapsed-time>1.5)this.popups.delete(key);
    this.hud.clear();
    this.guide.setVisible(false);
    if (me) {
      const dx=s.ball.x-view.x-view.w/2, dy=s.ball.y-view.y-view.h/2;
      if(Math.abs(dx)>view.w/2 || Math.abs(dy)>view.h/2){
        const edge=Math.min((view.w/2-20)/Math.abs(dx),(view.h/2-20)/Math.abs(dy));
        const x=view.x+view.w/2+dx*edge, y=view.y+view.h/2+dy*edge;
        this.guide.setVisible(true).setPosition(x,y);
        const angle=Math.atan2(dy,dx);
        this.hud.fillStyle(0xffdf87).fillTriangle(x+19*Math.cos(angle),y+19*Math.sin(angle),
          x+12*Math.cos(angle+.6),y+12*Math.sin(angle+.6),x+12*Math.cos(angle-.6),y+12*Math.sin(angle-.6));
      }
      const span = view.w * .17, k = span/park.width;
      const x = view.x+view.w-span-8, y=view.y+8;
      this.hud.fillStyle(0x102334,.95).fillRect(x,y,span,k*park.height);
      for(const ring of park.rings)this.hud.fillStyle(0xffcb69).fillCircle(x+ring.x*k,y+ring.y*k,2);
      this.hud.lineStyle(1,0x9fe5c6).strokeRect(x+view.x*k,y+view.y*k,view.w*k,view.h*k);
      this.hud.fillStyle(0xffffff).fillCircle(x+s.ball.x*k,y+s.ball.y*k,2.8);
      this.hud.fillStyle(0x63ffbf).fillCircle(x+me.x*k,y+me.y*k,2.5);
    }
    return view;
  }
}

export function mount(options) {
  if (!options.initial.snapshot?.park) return mountControls(options);
  return mountControls({...options, createScene(canvas, frame) {
    const scene = new Fairground();
    scene.update = frame;
    const gl = !new URLSearchParams(location.search).has('canvasFallback') && canvas.getContext('webgl', {alpha:false,stencil:true,antialias:true});
    const game = new Game({
      type: gl ? WEBGL : CANVAS, context:gl || undefined,
      canvas, parent:null, width:600,height:400,scene,
      scale:{mode:Scale.NONE,autoRound:true},backgroundColor:'#152235',
      audio:{noAudio:true},input:{keyboard:false,mouse:false,touch:false,gamepad:false},
      banner:false, transparent:false
    });
    return {draw:scene.draw.bind(scene),destroy:()=>game.destroy(true)};
  }});
}
