import {prepareQuestionDeck} from '../review-lab/question-decks.js';
import {isCorrectAnswer} from '../review-lab/answers.js';

export const RULES = Object.freeze({correctRequired:10, rewardMs:300_000, maxMs:900_000});
export class Challenge {
  constructor(bank, random=Math.random){
    const deck=prepareQuestionDeck(bank,random);
    if(deck.length<RULES.correctRequired)throw Error('Choose a question set with at least 10 questions.');
    this.queue=deck;
    this.credited=new Set();
    this.attempts=0;
    this.feedback=null;
  }
  get count(){return this.credited.size;}
  get complete(){return this.count>=RULES.correctRequired;}
  get question(){return this.complete?null:this.queue[0];}
  submit(selection){
    if(this.complete||this.feedback||!this.question)return null;
    const q=this.question;
    this.attempts++;
    const correct=isCorrectAnswer(q,selection);
    if(correct)this.credited.add(q.id);
    this.feedback={correct,question:q,selection};
    return this.feedback;
  }
  next(){
    if(!this.feedback)return false;
    const q=this.queue.shift();
    if(!this.feedback.correct)this.queue.push(q);
    this.feedback=null;
    return true;
  }
}

export class TimeBank {
  constructor({storage,now=Date.now,key='teach-arcade.arcade-pass.v1'}={}){
    this.storage=storage;this.now=now;this.key=key;
    this.balance=0;this.deadline=null;
    try{
      const v=JSON.parse(storage?.getItem(key)||'null');
      if(v&&v.version===1){
        this.balance=this.clamp(v.balance);
        if(Number.isFinite(v.deadline))this.balance=this.clamp(Math.min(this.balance,v.deadline-now()));
      }
    }catch{/* storage may be disabled; play still works in memory */}
    this.save();
  }
  clamp(ms){return Number.isFinite(ms)?Math.max(0,Math.min(RULES.maxMs,Math.floor(ms))):0;}
  get remaining(){return this.deadline===null?this.balance:this.clamp(Math.min(this.balance,this.deadline-this.now()));}
  get active(){return this.deadline!==null;}
  get canEarn(){return !this.active&&this.remaining<=RULES.maxMs-RULES.rewardMs;}
  award(){
    if(!this.canEarn)return false;
    this.balance+=RULES.rewardMs;this.save();return true;
  }
  start(){
    if(this.active||this.balance<=0)return false;
    this.deadline=this.now()+this.balance;this.save();return true;
  }
  stop(){this.balance=this.remaining;this.deadline=null;this.save();return this.balance;}
  save(){try{this.storage?.setItem(this.key,JSON.stringify({version:1,balance:this.balance,deadline:this.deadline}));}catch{/* in-memory fallback */}}
}
export function formatTime(ms){
  const seconds=Math.ceil(Math.max(0,ms)/1000);
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}
