import {drawStudent} from './assets.js';
import {paintEnvironment} from './environment.js';
export function makeCampusArt(WORLD,rooms,walls,furniture){return paintEnvironment('ground',WORLD.w,WORLD.h,rooms,walls,furniture);}
export const drawAvatar=drawStudent;
