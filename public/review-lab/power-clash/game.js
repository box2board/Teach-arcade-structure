import {abilities,resetPowers,reward,activate,tickPowers,drawPowers} from "./powers.js";
import {answerIndices,isCorrectAnswer,answerText,selectedIndices} from '../answers.js';
import {bindAnswerChoices} from '../answer-picker.js';
import {setsForGame,loadQuestionSet} from "../catalog.js";
import {enhanceTopicPicker} from "../topic-picker.js";

(() => {
  "use strict";

  const canvas = document.getElementById("arena");
  const ctx = canvas.getContext("2d");
  const $ = (id) => document.getElementById(id);
  const topics = [];
  const keys = new Set();
  const state = { mode: "welcome", gameMode: "cpu", topic: topics[0], topicLoadVersion: 0, sound: false, roundQuestion: 0, openingQuestionTotal: 5, usedQuestions: [], activePlayer: 1, feedbackLock: false, lastTime: 0, toastTimer: 0, winner: 0 };
  const fighters = [
    null,
    { id: 1, x: 245, y: 326, vx: 0, vy: 0, w: 58, h: 112, face: 1, hp: 100, juice: 0, color: "#57d7ff", dark: "#17688b", attack: 0, attackKind: "", attackCooldown: 0, hitFlash: 0, invuln: 0, grounded: false },
    { id: 2, x: 655, y: 326, vx: 0, vy: 0, w: 58, h: 112, face: -1, hp: 100, juice: 0, color: "#ff7099", dark: "#91385f", attack: 0, attackKind: "", attackCooldown: 0, hitFlash: 0, invuln: 0, grounded: false, cpuDirection: 0, cpuThink: 0 }
  ];
  const floorY = 438;
  const GRAVITY = 1900;
  const PUNCH_JUICE_COST = 3;
  const KICK_JUICE_COST = 6;
  const config = {
    1: { left: ["KeyA"], right: ["KeyD"], jump: ["KeyW"], punch: ["KeyF"], kick: ["KeyG"], dash: ["KeyQ"] },
    2: { left: ["ArrowLeft"], right: ["ArrowRight"], jump: ["ArrowUp"], punch: ["Slash"], kick: ["Period"], dash: ["ShiftRight", "ShiftLeft"] }
  };

  const powerButtons = [null,[],[]];
  function setupPowers(){
    for(const p of fighters.slice(1)){
      const bar=$("powers-"+p.id);
      abilities.forEach(({name,keys,hint},i)=>{
        const b=document.createElement("button");
        b.type="button";
        b.title=hint;
        b.innerHTML='<kbd>'+keys[p.id-1]+'</kbd> '+name+'<small></small>';
        b.addEventListener("click",()=>usePower(p,i));
        bar.append(b);
        powerButtons[p.id].push(b);
      });
    }
  }

  function usePower(p,i){
    if(state.mode!=="fight" || performance.now()>=state.deadline || (p.id===2 && state.gameMode==="cpu"))return;
    if(activate(p,i)){playTone([720,520,230][i]);syncHud();}
  }

  function strike(p,other,damage,direction,label){
    if(state.mode!=="fight" || other.invuln>0)return;
    if(other.shield>0){toast("Shield blocked "+label);return;}
    other.hp=Math.max(0,other.hp-damage);
    other.vx=direction*(damage===9?310:430);
    other.vy=damage===9?-125:-225;
    other.grounded=false;
    other.invuln=.38;
    other.hitFlash=.18;
    toast(label+"  −"+damage+" HP");
    playTone(damage===9?340:480);
    syncHud();
    if(!other.hp)finishGame(p.id);
  }

  function checkClock(){
    if(state.mode!=="fight")return false;
    const remaining=Math.ceil((state.deadline-performance.now())/1000);
    if(remaining<=0){
      const diff=fighters[1].hp-fighters[2].hp;
      finishGame(diff===0?0:diff>0?1:2);
      return false;
    }
    if(state.seconds!==remaining){
      state.seconds=remaining;
      $("round-state").textContent=remaining+"s";
    }
    return true;
  }

  function init() {
    setupPowers();
    const select = $("topic-select");
    const sets = setsForGame("power-clash");
    select.replaceChildren(...sets.map((set) => {
      const option = document.createElement("option");
      option.value = set.id;
      option.textContent = set.title;
      return option;
    }));
    const preset = new URLSearchParams(location.search).get("set");
    if (sets.some((set) => set.id === preset)) select.value = preset;
    enhanceTopicPicker(select, sets);
    $("topic-tools").append(document.querySelector(".bank-filters"));
    select.addEventListener("change", loadSelectedTopic);
    $("start-button").disabled = true;
    $("start-button").addEventListener("click", startGame);
    $("rematch-button").addEventListener("click", startGame);
    $("change-topic-button").addEventListener("click", () => showScreen("welcome-screen"));
    $("sound-toggle").addEventListener("click", toggleSound);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", (event) => keys.delete(event.code));
    window.addEventListener("blur", () => keys.clear());
    document.querySelectorAll(".touch-button").forEach((button) => {
      button.addEventListener("pointerdown", (event) => startTouchAction(event, button));
      ["pointerup", "pointercancel", "lostpointercapture"].forEach((type) => button.addEventListener(type, () => endTouchAction(button)));
    });
    loadSelectedTopic();
    requestAnimationFrame(frame);
  }

  async function loadSelectedTopic() {
    const version = ++state.topicLoadVersion;
    const select = $("topic-select");
    const startButton = $("start-button");
    state.topic = null;
    startButton.disabled = true;
    try {
      const bank = await loadQuestionSet(select.value);
      if (version !== state.topicLoadVersion) return;
      const set = setsForGame("power-clash").find((item) => item.id === bank.id);
      if (!set) throw new Error("That review topic is not available for Power Clash.");
      state.topic = {
        id: bank.id,
        title: bank.title,
        shortTitle: bank.title.length > 14 ? bank.title.slice(0, 12) + "…" : bank.title.toUpperCase(),
        arena: { sky: "#1d3452", glow: "#c99a65", floor: "#554638", accent: "#e1b46a" },
        questions: bank.questions.map((question) => ({
          prompt: question.question,
          choices: [...question.choices],
          answer: question.answer,
          explanation: question.explanation || ""
        }))
      };
      topics.splice(0, topics.length, state.topic);
      $("topic-label").textContent = state.topic.shortTitle;
      const url = new URL(location.href);
      url.searchParams.set("set", bank.id);
      history.replaceState(null, "", url);
      startButton.disabled = false;
    } catch (_) {
      if (version !== state.topicLoadVersion) return;
      $("question-prompt").textContent = "This topic could not be loaded. Choose another topic to try again.";
    }
  }

  function startGame() {
    if (!state.topic) return;
    state.gameMode = $("game-mode-select").value;
    // The CPU never answers questions. Only local two-player mode has a second quiz set.
    state.openingQuestionTotal = state.gameMode === "local" ? 10 : 5;
    keys.clear(); state.seconds=null; $("round-state").textContent="POWER UP";
    state.mode = "opening";
    state.roundQuestion = 0;
    state.usedQuestions = [];
    state.winner = 0;
    for (const player of fighters.slice(1)) Object.assign(player, { x: player.id === 1 ? 245 : 655, y: floorY - 112, vx: 0, vy: 0, face: player.id === 1 ? 1 : -1, hp: 100, juice: 0, attack: 0, attackKind: "", attackCooldown: 0, hitFlash: 0, invuln: 0, grounded: true, cpuDirection: 0, cpuThink: .5 });
    for(const p of fighters.slice(1))resetPowers(p);
    if(state.gameMode==="cpu"){fighters[2].juice=55;fighters[2].cpuThink=.8;}
    $("topic-label").textContent = state.topic.shortTitle;
    $("p1-name").textContent = state.gameMode === "cpu" ? "YOU" : "PLAYER 1";
    $("p2-name").textContent = state.gameMode === "cpu" ? "CPU" : "PLAYER 2";
    $("p2-controls").hidden = state.gameMode === "cpu";
    $("mode-note").textContent="Move freely · Juice refills automatically · Each power works once";

    $("controls-bar").classList.toggle("controls-bar--cpu", state.gameMode === "cpu");
    applyArenaTheme();
    $("hud").hidden = false;

    $("hud").scrollIntoView({block:"start"});
    showScreen("question-screen");
    askOpeningQuestion();
    syncHud();
  }

  function applyArenaTheme() {
    document.documentElement.style.setProperty("--arena-sky", state.topic.arena.sky);
    document.documentElement.style.setProperty("--arena-glow", state.topic.arena.glow);
    document.documentElement.style.setProperty("--arena-floor", state.topic.arena.floor);
    document.documentElement.style.setProperty("--arena-accent", state.topic.arena.accent);
  }

  function showScreen(id) {
    for (const screen of ["welcome-screen", "question-screen", "end-screen"]) $(screen).hidden = screen !== id;
    $("touch-controls").hidden = state.mode !== "fight";
    $("controls-bar").hidden = state.mode !== "fight" && state.mode !== "countdown";
    if (id === "welcome-screen") { $("hud").hidden = true; $("controls-bar").hidden = true; state.mode = "welcome"; }
  }

  function askOpeningQuestion() {
    if (state.roundQuestion >= state.openingQuestionTotal) {
      state.mode="countdown";
      showScreen("");
      state.begin=performance.now()+3000;
      $("round-state").textContent="GET READY";
      syncHud();
      return;

    }
    state.activePlayer = state.gameMode === "local" && state.roundQuestion >= 5 ? 2 : 1;

    presentQuestion();
  }

  function pickQuestion() {
    const list = state.topic.questions;
    if (!list.length) return null;
    let available = list.map((_, index) => index).filter((index) => !state.usedQuestions.includes(index));
    if (!available.length) { state.usedQuestions = []; available = list.map((_, index) => index); }
    const index = available[Math.floor(Math.random() * available.length)];
    state.usedQuestions.push(index);
    return list[index];
  }

  function presentQuestion() {
    state.currentQuestion = pickQuestion();
    if (!state.currentQuestion) return;
    const displayedChoices = state.currentQuestion.choices.map((text, sourceIndex) => ({ text, isCorrect: answerIndices(state.currentQuestion).includes(sourceIndex) }));
    for (let i = displayedChoices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [displayedChoices[i], displayedChoices[j]] = [displayedChoices[j], displayedChoices[i]];
    }
    state.displayedChoices = displayedChoices;
    state.displayQuestion={choices:displayedChoices.map(c=>c.text),answer:displayedChoices.map((c,i)=>c.isCorrect?i:-1).filter(i=>i>=0)};
    state.feedbackLock = false;
    const p = fighters[state.activePlayer];
    $("question-phase").textContent="POWER UP";
    $("question-screen").scrollTop=0;
    $("question-count").textContent="QUESTION "+(state.roundQuestion%5+1)+" OF 5";
    $("question-player").textContent=(state.gameMode==="cpu"?"YOU":"PLAYER "+p.id)+" · "+p.correct+" CORRECT";

    $("question-prompt").textContent = state.currentQuestion.prompt;
    $("question-feedback").textContent = "";
    const grid = $("answer-grid");
    grid.replaceChildren();
    displayedChoices.forEach((choice, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "answer-button";
      button.textContent = `${String.fromCharCode(65 + index)}. ${choice.text}`;

      grid.append(button);
    });
    bindAnswerChoices(grid,state.displayQuestion,answerQuestion);
  }

  function answerQuestion(index) {
    if (state.feedbackLock) return;
    state.feedbackLock = true;
    const correct = isCorrectAnswer(state.displayQuestion,index);
    const buttons = [...$("answer-grid").querySelectorAll("button")];
    buttons.forEach((button, i) => {
      button.disabled = true;
      if(answerIndices(state.displayQuestion).includes(i))button.classList.add("correct");
      else if(selectedIndices(index).includes(i))button.classList.add("incorrect");
    });

    const player = fighters[state.activePlayer];
    if (correct) {
      const unlocked=reward(player);
      $("question-feedback").textContent="Correct! +15 juice. "+(unlocked?unlocked+" unlocked! ":"")+state.currentQuestion.explanation;

      playTone(660);
    } else {
      $("question-feedback").textContent = `Not quite. Correct answers: ${answerText(state.displayQuestion)}. ${state.currentQuestion.explanation}`;
      playTone(220);
    }
    syncHud();
    window.setTimeout(() => {
      state.roundQuestion++; askOpeningQuestion();

    }, answerIndices(state.displayQuestion).length>1?3000:1050);
  }

  function startTouchAction(event, button) {
    if (state.mode !== "fight") return;
    event.preventDefault();
    try { button.setPointerCapture(event.pointerId); } catch (_) { /* Pointer capture is optional. */ }
    button.classList.add("is-pressed");
    const action = button.dataset.action;
    const player = fighters[1];
    if (action === "left" || action === "right") keys.add(action === "left" ? "KeyA" : "KeyD");
    if (action === "jump" && player.grounded) { player.vy = -690; player.grounded = false; }
    if (action === "punch" || action === "kick") attack(player, action);
    if (action === "dash") dash(player);
  }

  function endTouchAction(button) {
    button.classList.remove("is-pressed");
    if (button.dataset.action === "left") keys.delete("KeyA");
    if (button.dataset.action === "right") keys.delete("KeyD");
  }

  function onKeyDown(event) {
    const code = event.code;
    if (state.mode === "fight" && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(code)) event.preventDefault();
    if (state.mode !== "fight") return;
    if (event.repeat || keys.has(code)) return;
    keys.add(code);
    for (let id = 1; id <= 2; id++) {
      if (id === 2 && state.gameMode === "cpu") continue;
      const c = config[id];
      const power=abilities.findIndex(a=>code==="Key"+a.keys[id-1]);
      if(power!==-1)usePower(fighters[id],power);
      if (c.punch.includes(code)) attack(fighters[id], "punch");
      if (c.kick.includes(code)) attack(fighters[id], "kick");
      if (c.dash.includes(code)) dash(fighters[id]);
      if (c.jump.includes(code) && fighters[id].grounded) { fighters[id].vy = -690; fighters[id].grounded = false; }
    }
  }

  function spend(player, amount) {
    if (player.juice < amount) {
      if (player.id === 2 && state.gameMode === "cpu") return false;
      toast("Low juice · Recharging automatically");

      return false;
    }
    player.juice = Math.max(0, player.juice - amount);
    syncHud();
    return true;
  }

  function attack(player, kind) {
    if (!checkClock() || player.attackCooldown > 0) return;
    const cost = kind === "punch" ? PUNCH_JUICE_COST : KICK_JUICE_COST;
    if (!spend(player, cost)) return;
    player.attack = kind === "punch" ? .2 : .3;
    player.attackKind = kind;
    player.attackCooldown = kind === "punch" ? .26 : .4;
    const opponent = fighters[player.id === 1 ? 2 : 1];
    const reach = kind === "punch" ? 88 : 105;
    const verticalReach = kind === "punch" ? 68 : 90;
    const distance = (opponent.x + opponent.w / 2) - (player.x + player.w / 2);
    if (Math.abs(distance) < reach && Math.abs((opponent.y + opponent.h / 2) - (player.y + player.h / 2)) < verticalReach && Math.sign(distance) === player.face && opponent.invuln <= 0) {
      strike(player,opponent,kind==="punch"?9:14,player.face,kind==="punch"?"Punch":"Kick");

    }

  }

  function dash(player) {
    if (state.mode !== "fight") return;
    player.vx = player.face * 540;
    player.invuln = Math.max(player.invuln,.13);

  }

  function finishGame(winnerId) {
    state.mode = "end";
    state.winner = winnerId;
    $("round-state").textContent = "MATCH OVER";
    keys.clear();
    $("winner-heading").textContent=winnerId===0?"TIE GAME":$("p"+winnerId+"-name").textContent+(winnerId===1 && state.gameMode==="cpu"?" WIN!":" WINS!");
    $("winner-copy").textContent=fighters[1].hp+" HP  ·  "+fighters[2].hp+" HP  —  "+(winnerId===0?"Equal health. No tiebreaker.":fighters[1].hp && fighters[2].hp?"Time is up.":"Knockout!");
    syncHud();

    showScreen("end-screen");
    playTone(820);
  }

  function update(dt) {
    if(state.mode==="countdown" && performance.now()>=state.begin){
      state.mode="fight";state.deadline=performance.now()+45000;
      showScreen("");syncHud();playTone(780);
    }
    if(!checkClock())return;
    const p1 = fighters[1], p2 = fighters[2];
    if (state.gameMode === "cpu") updateComputer(p2, p1, dt);
    if(state.mode!=="fight")return;
    p1.face = p2.x >= p1.x ? 1 : -1;
    p2.face = p1.x >= p2.x ? 1 : -1;
    for (const p of [p1, p2]) {
      const c = config[p.id];
      let direction = 0;
      if (p.id === 2 && state.gameMode === "cpu") direction = p.cpuDirection;
      else {
        if (c.left.some((key) => keys.has(key))) direction -= 1;
        if (c.right.some((key) => keys.has(key))) direction += 1;
      }
      if (direction) p.vx = direction * (p.id === 2 && state.gameMode === "cpu" ? 215 : 245);
      else if (p.grounded) p.vx *= Math.pow(.0008, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += GRAVITY * dt;
      if (p.y + p.h >= floorY) { p.y = floorY - p.h; p.vy = 0; p.grounded = true; }
      p.x = Math.max(26, Math.min(canvas.width - p.w - 26, p.x));
      p.attack = Math.max(0, p.attack - dt);
      if (p.attack <= 0) p.attackKind = "";
      p.attackCooldown = Math.max(0, p.attackCooldown - dt);
      p.hitFlash = Math.max(0, p.hitFlash - dt);
      p.invuln = Math.max(0, p.invuln - dt);
      const before=Math.floor(p.juice), shield=p.shield;
      tickPowers(p,fighters[3-p.id],dt,strike);
      if(state.mode!=="fight")return;
      if(Math.floor(p.juice)!==before || (shield && !p.shield))syncHud();
    }
  }

  function updateComputer(cpu, human, dt) {
    if (cpu.juice < 4) {
      cpu.cpuDirection = 0;
      cpu.vx *= Math.pow(.0008, dt);

      return;
    }
    cpu.cpuThink -= dt;
    if (cpu.cpuThink > 0) return;
    const distance = (human.x + human.w / 2) - (cpu.x + cpu.w / 2);
    const gap = Math.abs(distance);
    cpu.cpuDirection = gap > 78 ? Math.sign(distance) : 0;
    // Leave the player short openings to react, especially when using touch controls.
    if (gap <= 98 && cpu.attackCooldown <= 0 && Math.random() < .48) {
      const attackKind = cpu.juice >= 8 && Math.random() < .24 ? "kick" : "punch";
      attack(cpu, attackKind);
    }
    cpu.cpuThink = .5 + Math.random() * .35;
  }

  function frame(time) {
    const dt = Math.min(.032, state.lastTime ? (time - state.lastTime) / 1000 : .016);
    state.lastTime = time;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  function draw() {
    const theme = state.topic ? state.topic.arena : { sky: "#1d3452", glow: "#c99a65", floor: "#554638", accent: "#e1b46a" };
    const w = canvas.width, h = canvas.height;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, theme.sky); sky.addColorStop(.7, "#26314b"); sky.addColorStop(1, "#10192a");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = .24; ctx.fillStyle = theme.glow; ctx.beginPath(); ctx.arc(480, 175, 93, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    drawStars();
    drawRidge(theme.accent);
    ctx.fillStyle = "rgba(5,10,20,.2)"; ctx.fillRect(0, floorY, w, h - floorY);
    ctx.fillStyle = theme.floor; ctx.fillRect(0, floorY, w, 18);
    ctx.fillStyle = theme.accent; ctx.globalAlpha = .7; ctx.fillRect(0, floorY, w, 3); ctx.globalAlpha = 1;
    for (const p of fighters.slice(1)) drawFighter(p);
    if(state.mode==="fight")for(const p of fighters.slice(1))drawPowers(ctx,p);
    if(state.mode==="countdown"){
      ctx.save();ctx.fillStyle="#091225aa";ctx.fillRect(0,0,w,h);
      ctx.textAlign="center";ctx.fillStyle="#9fffe4";ctx.font="bold 22px sans-serif";
      ctx.fillText("45 SECONDS   /   HIGHEST HEALTH WINS",480,120);
      ctx.font="900 100px sans-serif";ctx.fillStyle="white";
      ctx.fillText(Math.max(1,Math.ceil((state.begin-performance.now())/1000)),480,244);
      ctx.font="bold 23px sans-serif";
      ctx.fillText("PULSE   ·   Ranged hit      SHIELD   ·   3s protection      NOVA   ·   Area blast",480,335);
      ctx.fillStyle="#ffd573";ctx.fillText("Use each unlocked power once",480,377);ctx.restore();
    }
    if (state.mode === "welcome") drawWelcomeDecor();
  }

  function drawStars() {
    ctx.fillStyle = "rgba(255,255,255,.52)";
    for (let i = 0; i < 44; i++) { const x = (i * 193 + 53) % 960, y = (i * 79 + 21) % 245; ctx.globalAlpha = .3 + ((i * 7) % 7) / 14; ctx.fillRect(x, y, i % 4 === 0 ? 3 : 2, i % 4 === 0 ? 3 : 2); }
    ctx.globalAlpha = 1;
  }

  function drawRidge(color) {
    ctx.fillStyle = "rgba(7,13,25,.32)"; ctx.beginPath(); ctx.moveTo(0, 359);
    for (let x = 0; x <= 960; x += 80) ctx.lineTo(x, 285 + Math.sin(x * .018) * 38 + Math.cos(x * .041) * 16);
    ctx.lineTo(960, floorY); ctx.lineTo(0, floorY); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = color; ctx.globalAlpha = .15; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 365); ctx.lineTo(960, 365); ctx.stroke(); ctx.globalAlpha = 1;
  }

  function drawFighter(p) {
    const cx = p.x + p.w / 2, y = p.y, facing = p.face;
    ctx.save();
    if (p.invuln > 0 && Math.floor(performance.now() / 60) % 2) ctx.globalAlpha = .45;
    if (p.hitFlash > 0) { ctx.shadowColor = "#fff2a6"; ctx.shadowBlur = 25; }
    ctx.fillStyle = "rgba(0,0,0,.26)"; ctx.beginPath(); ctx.ellipse(cx, floorY + 7, 43, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(cx, 0); ctx.scale(facing, 1); ctx.translate(-cx, 0);
    const punchActive = p.attackKind === "punch" && p.attack > .04;
    const kickActive = p.attackKind === "kick" && p.attack > .04;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    // Original, simple training-bot silhouette: no weapons or injury detail.
    ctx.strokeStyle = p.dark; ctx.lineWidth = 17;
    ctx.beginPath(); ctx.moveTo(cx - 12, y + 76); ctx.lineTo(cx - 18, y + 101); ctx.lineTo(cx - 27, y + 108); ctx.stroke();
    if (kickActive) {
      const progress = 1 - p.attack / .3;
      const extension = Math.sin(Math.min(1, Math.max(0, progress)) * Math.PI) * 46;
      ctx.beginPath(); ctx.moveTo(cx + 12, y + 76); ctx.lineTo(cx + 25 + extension * .55, y + 86); ctx.lineTo(cx + 35 + extension, y + 77); ctx.stroke();
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(cx + 35 + extension, y + 77, 8, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(cx + 12, y + 76); ctx.lineTo(cx + 18, y + 99); ctx.lineTo(cx + 27, y + 105); ctx.stroke();
    }
    ctx.fillStyle = p.color; roundedRect(cx - 23, y + 39, 46, 47, 13); ctx.fill();
    ctx.fillStyle = p.dark; roundedRect(cx - 25, y + 78, 50, 9, 4); ctx.fill();
    ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(cx, y + 23, 23, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#13243b"; roundedRect(cx - 16, y + 17, 33, 12, 6); ctx.fill();
    ctx.fillStyle = "#eaf8ff"; ctx.fillRect(cx + 5, y + 20, 5, 4); ctx.fillRect(cx - 8, y + 20, 5, 4);
    ctx.strokeStyle = p.dark; ctx.lineWidth = 13;
    ctx.beginPath(); ctx.moveTo(cx - 18, y + 49); ctx.lineTo(cx - 31, y + 69); ctx.stroke();
    const armEndX = punchActive ? cx + 49 : cx + 27, armEndY = punchActive ? y + 52 : y + 70;
    ctx.beginPath(); ctx.moveTo(cx + 18, y + 49); ctx.lineTo(armEndX, armEndY); ctx.stroke();
    ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(armEndX, armEndY, 9, 0, Math.PI * 2); ctx.fill();
    if (punchActive) { ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx + 35, y + 44); ctx.lineTo(cx + 61, y + 44); ctx.stroke(); }
    ctx.fillStyle = "rgba(255,255,255,.72)"; ctx.font = "800 10px Inter"; ctx.textAlign = "center"; ctx.fillText(`P${p.id}`, cx, y + 66);
    ctx.restore();
  }

  function roundedRect(x, y, width, height, radius) { ctx.beginPath(); ctx.roundRect(x, y, width, height, radius); }
  function drawWelcomeDecor() { ctx.globalAlpha = .16; drawFighter(fighters[1]); drawFighter(fighters[2]); ctx.globalAlpha = 1; }

  function syncHud() {
    for (const p of fighters.slice(1)) {
      $(`p${p.id}-health`).style.width = `${p.hp}%`;
      $(`p${p.id}-energy`).style.width = `${p.juice}%`;
      $(`p${p.id}-health-label`).textContent = `${p.hp} HP`;
      $(`p${p.id}-energy-label`).textContent = `${Math.floor(p.juice)} / 100`;
      powerButtons[p.id].forEach((button,i)=>{
        const locked=p.correct<i+3, cpu=p.id===2 && state.gameMode==="cpu";
        button.hidden=cpu;
        button.disabled=state.mode!=="fight" || locked || p.used[i] || cpu;
        button.dataset.status=locked?"locked":p.used[i]?"spent":"earned";
        const status=locked?(i+3)+" correct":i===1 && p.shield?"Active":p.used[i]?"Used":"Ready";
        if(button.lastChild.textContent!==status)button.lastChild.textContent=status;
      });
    }
  }

  function toast(message) {
    const node = $("toast"); node.textContent = message; node.classList.add("visible");
    window.clearTimeout(state.toastTimer); state.toastTimer = window.setTimeout(() => node.classList.remove("visible"), 1400);
  }

  function toggleSound() {
    state.sound = !state.sound;
    $("sound-toggle").textContent = state.sound ? "Sound on" : "Sound off";
    $("sound-toggle").setAttribute("aria-pressed", String(state.sound));
    if (state.sound) playTone(520);
  }

  function playTone(frequency) {
    if (!state.sound) return;
    try { const audio = new (window.AudioContext || window.webkitAudioContext)(); const oscillator = audio.createOscillator(); const gain = audio.createGain(); oscillator.frequency.value = frequency; oscillator.type = "sine"; gain.gain.setValueAtTime(.06, audio.currentTime); gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + .12); oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(); oscillator.stop(audio.currentTime + .12); oscillator.onended = () => audio.close(); } catch (_) { /* Sound is optional. */ }
  }

  init();
})();
