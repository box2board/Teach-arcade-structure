export const GREENHOUSE = {
  id:'greenhouse',name:'Greenhouse',x:1090,y:245,w:390,h:244,
  door:1285,side:'bottom',viewWidth:365
};
const center = GREENHOUSE.door;
export const PLANTING_BENCH = {
  id:'planting-bench',name:'Planting bench',station:'greenhouse',x:center,y:374
};
export const GREENHOUSE_PROPS = [
  {type:'potting-bench',x:center-135,y:307,w:270,h:42},
  {type:'garden',x:GREENHOUSE.x+23,y:375,w:52,h:57},
  {type:'garden',x:GREENHOUSE.x+GREENHOUSE.w-75,y:375,w:52,h:57}
];
export const CROPS = [
  {id:'sunflower',name:'Sunflower',color:'#f8c658',detail:'A tall flower with a golden head.'},
  {id:'coneflower',name:'Purple coneflower',color:'#f39bc3',detail:'A wildflower with pink-purple petals.'},
  {id:'basil',name:'Basil',color:'#8fd27b',detail:'A kitchen herb with broad green leaves.'}
];

export function cropFor(planter) {
  return CROPS.find(crop=>crop.id===planter?.crop);
}

export function initPlanter(planter) {
  const crop = cropFor(planter);
  return {crop:crop?.id??null,grown:Boolean(crop&&planter.grown===true)};
}

export function plant(state,id) {
  if(!cropFor({crop:id})||state.planter.crop===id) return state;
  return {...state,planter:{crop:id,grown:false}};
}

export function water(state) {
  if(!cropFor(state.planter)||state.planter.grown) return state;
  return {...state,planter:{...state.planter,grown:true}};
}

export function paintPlanter(ctx, planter) {
  ctx.save();
  ctx.translate(center,330);
  const box=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
  box(-78,-15,156,27,'#462d27');
  box(-75,-12,150,19,'#654032');
  box(-78,8,156,10,'#975a43');
  box(-73,9,146,2,'#d68a5d');
  const crop=cropFor(planter);
  if(crop){
    for(const [x,offset] of [[-47,4],[0,0],[47,6]]){
      const y=offset-6;
      const height=planter.grown?(crop.id==='sunflower'?31:23):9;
      box(x-1,y-height,3,height+4,'#4c8149');
      box(x-8,y-7,9,4,'#719f57');
      box(x+2,y-10,7,4,'#96bf70');
      if(!planter.grown)continue;
      const top=y-height;
      if(crop.id==='basil'){
        box(x-10,top+2,12,8,'#4f9a58');
        box(x-1,top+7,12,7,'#5fac63');
        box(x-4,top-3,9,8,crop.color);
        box(x-8,top+2,8,2,'#abd98b');
      }else{
        box(x-9,top-4,19,8,crop.color);
        box(x-5,top-9,11,18,crop.color);
        box(x-4,top-4,9,9,crop.id==='sunflower'?'#774829':'#ad593e');
        box(x-2,top-3,4,3,'#e99f53');
      }
    }
  }
  ctx.restore();
}
