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
