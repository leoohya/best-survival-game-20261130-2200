// Everything the eye meets: the hollow's ground, ponds and plants,
// the wanderer and the wolves, campfires and shelters, night falling
// with warm light pooling around every flame, and the HUD — health,
// hunger and warmth, the day dial, the pack and the build menu — all
// in one hand-drawn palette. Screens: title, play, paused, game over.
import { BUILD, PLAYER, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';
const FULL_CIRCLE = Math.PI * 2;

// A meter's fill: green while healthy, amber while low, red when dire.
function meterColor(fraction, good, warn) {
  if (fraction > 0.5) {
    return good;
  }
  if (fraction > 0.25) {
    return warn;
  }
  return '#e5484d';
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let viewWidth = 0;
  let viewHeight = 0;
  let scale = 1;
  let lastCamera = { x: 0, y: 0 };

  function resize() {
    const box = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    scale = Math.min(ratio, 2);
    viewWidth = Math.max(320, box.width);
    viewHeight = Math.max(240, box.height);
    canvas.width = Math.floor(viewWidth * scale);
    canvas.height = Math.floor(viewHeight * scale);
  }

  // The camera trails the wanderer, clamped so it never shows past
  // the hollow's edge.
  function cameraFor(hero) {
    const maxX = Math.max(0, WORLD.width - viewWidth);
    const maxY = Math.max(0, WORLD.height - viewHeight);
    const cx = Math.min(Math.max(hero.x - viewWidth / 2, 0), maxX);
    const cy = Math.min(Math.max(hero.y - viewHeight / 2, 0), maxY);
    lastCamera = { x: cx, y: cy };
    return lastCamera;
  }

  // Turn a point on the screen (CSS pixels) into a point in the world.
  function screenToWorld(screenX, screenY) {
    return { x: screenX + lastCamera.x, y: screenY + lastCamera.y };
  }

  function paintGround(camera, daylightValue) {
    const bright = daylightValue > 0.5;
    ctx.fillStyle = bright ? '#5d8a4a' : '#1d2f33';
    ctx.fillRect(0, 0, viewWidth, viewHeight);
    // Soft mottling: broad translucent patches so the grass never
    // looks flat.
    for (let gx = 0; gx < WORLD.width; gx += 260) {
      for (let gy = 0; gy < WORLD.height; gy += 260) {
        const shade = ((gx * 7 + gy * 13) % 5) / 5;
        const patch = bright
          ? `rgba(70, 110, 52, ${0.12 + shade * 0.12})`
          : `rgba(10, 18, 26, ${0.15 + shade * 0.1})`;
        ctx.fillStyle = patch;
        ctx.fillRect(gx - camera.x, gy - camera.y, 260, 260);
      }
    }
    // World edge: dark pines ring the hollow.
    ctx.strokeStyle = bright ? '#2f5230' : '#0e1a20';
    ctx.lineWidth = 26;
    const edge = 13;
    ctx.strokeRect(edge - camera.x, edge - camera.y, WORLD.width - 26, WORLD.height - 26);
  }

  function paintPond(pond, camera) {
    const x = pond.x - camera.x;
    const y = pond.y - camera.y;
    ctx.fillStyle = '#3f7d8c';
    ctx.beginPath();
    ctx.ellipse(x, y, pond.radius, pond.radius * 0.62, 0, 0, FULL_CIRCLE);
    ctx.fill();
    ctx.fillStyle = 'rgba(180, 220, 230, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x - pond.radius * 0.25, y - pond.radius * 0.18, pond.radius * 0.4, pond.radius * 0.16, -0.3, 0, FULL_CIRCLE);
    ctx.fill();
  }

  function paintResource(resource, camera, elapsed) {
    const x = resource.x - camera.x;
    const y = resource.y - camera.y;
    const offscreen = x < -80 || y < -80 || x > viewWidth + 80 || y > viewHeight + 80;
    if (offscreen) {
      return;
    }
    const sway = Math.sin(elapsed * 1.2 + resource.sway) * 3;
    if (resource.kind === 'tree') {
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(x - 5, y - 6, 10, 34);
      ctx.fillStyle = '#2e6b34';
      ctx.beginPath();
      ctx.arc(x + sway, y - 26, 30, 0, FULL_CIRCLE);
      ctx.fill();
      ctx.fillStyle = '#3a7d40';
      ctx.beginPath();
      ctx.arc(x + sway - 12, y - 14, 20, 0, FULL_CIRCLE);
      ctx.arc(x + sway + 12, y - 14, 20, 0, FULL_CIRCLE);
      ctx.fill();
    } else if (resource.kind === 'rock') {
      ctx.fillStyle = '#8a8f96';
      ctx.beginPath();
      ctx.moveTo(x - 22, y + 10);
      ctx.lineTo(x - 12, y - 14);
      ctx.lineTo(x + 10, y - 16);
      ctx.lineTo(x + 22, y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a9adb3';
      ctx.beginPath();
      ctx.moveTo(x - 12, y - 14);
      ctx.lineTo(x + 10, y - 16);
      ctx.lineTo(x + 4, y - 2);
      ctx.lineTo(x - 8, y - 2);
      ctx.closePath();
      ctx.fill();
    } else if (resource.kind === 'bush') {
      ctx.fillStyle = '#2f6b2f';
      ctx.beginPath();
      ctx.arc(x - 10, y, 14, 0, FULL_CIRCLE);
      ctx.arc(x + 10, y, 14, 0, FULL_CIRCLE);
      ctx.arc(x, y - 10, 15, 0, FULL_CIRCLE);
      ctx.fill();
      ctx.fillStyle = '#d6455a';
      const berries = resource.amount + 1;
      for (let i = 0; i < berries; i += 1) {
        const bx = x - 12 + i * 9;
        const by = y - 6 + (i % 2) * 8;
        ctx.beginPath();
        ctx.arc(bx, by, 3.5, 0, FULL_CIRCLE);
        ctx.fill();
      }
    } else if (resource.kind === 'grass') {
      ctx.strokeStyle = '#c9b458';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 10, y + 8);
      ctx.quadraticCurveTo(x - 12 + sway, y - 8, x - 8 + sway, y - 16);
      ctx.moveTo(x, y + 8);
      ctx.quadraticCurveTo(x + sway, y - 10, x + 2 + sway, y - 20);
      ctx.moveTo(x + 10, y + 8);
      ctx.quadraticCurveTo(x + 12 + sway, y - 8, x + 8 + sway, y - 15);
      ctx.stroke();
    } else if (resource.kind === 'shroom') {
      ctx.fillStyle = '#e8dcc3';
      ctx.fillRect(x - 4, y - 4, 8, 14);
      ctx.fillStyle = '#c94f43';
      ctx.beginPath();
      ctx.arc(x, y - 4, 12, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#f5ead2';
      ctx.beginPath();
      ctx.arc(x - 5, y - 9, 2, 0, FULL_CIRCLE);
      ctx.arc(x + 4, y - 12, 2, 0, FULL_CIRCLE);
      ctx.fill();
    }
  }

  function paintStructure(structure, camera, elapsed) {
    const x = structure.x - camera.x;
    const y = structure.y - camera.y;
    if (structure.kind === 'campfire') {
      // A ring of stones, crossed logs, and a flickering flame.
      ctx.fillStyle = '#7d838a';
      for (let i = 0; i < 6; i += 1) {
        const angle = (i / 6) * FULL_CIRCLE;
        const sx = x + Math.cos(angle) * 20;
        const sy = y + Math.sin(angle) * 14;
        ctx.beginPath();
        ctx.arc(sx, sy, 6, 0, FULL_CIRCLE);
        ctx.fill();
      }
      ctx.strokeStyle = '#5d3a22';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x - 12, y - 4);
      ctx.lineTo(x + 12, y + 4);
      ctx.moveTo(x + 12, y - 4);
      ctx.lineTo(x - 12, y + 4);
      ctx.stroke();
      const flicker = 1 + Math.sin(elapsed * 9 + structure.flame) * 0.18;
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath();
      ctx.moveTo(x, y - 26 * flicker);
      ctx.quadraticCurveTo(x + 11, y - 6, x, y + 4);
      ctx.quadraticCurveTo(x - 11, y - 6, x, y - 26 * flicker);
      ctx.fill();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.moveTo(x, y - 16 * flicker);
      ctx.quadraticCurveTo(x + 6, y - 2, x, y + 4);
      ctx.quadraticCurveTo(x - 6, y - 2, x, y - 16 * flicker);
      ctx.fill();
    } else {
      // A lean-to: a thatched triangle with a dark doorway.
      ctx.fillStyle = '#a9804f';
      ctx.beginPath();
      ctx.moveTo(x - 34, y + 16);
      ctx.lineTo(x, y - 30);
      ctx.lineTo(x + 34, y + 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#7a5a33';
      ctx.beginPath();
      ctx.moveTo(x - 12, y + 16);
      ctx.lineTo(x, y - 8);
      ctx.lineTo(x + 12, y + 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#5d3a22';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 34, y + 16);
      ctx.lineTo(x + 34, y + 16);
      ctx.stroke();
    }
  }

  function paintWolf(wolf, camera) {
    const x = wolf.x - camera.x;
    const y = wolf.y - camera.y;
    const offscreen = x < -60 || y < -60 || x > viewWidth + 60 || y > viewHeight + 60;
    if (offscreen) {
      return;
    }
    const bob = Math.sin(wolf.phase) * 2;
    ctx.fillStyle = '#5c6470';
    // Body, then head, ear and tail.
    ctx.beginPath();
    ctx.ellipse(x, y + bob, 24, 13, 0, 0, FULL_CIRCLE);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 20, y - 6 + bob, 11, 0, FULL_CIRCLE);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 14, y - 15 + bob);
    ctx.lineTo(x + 18, y - 24 + bob);
    ctx.lineTo(x + 22, y - 14 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5c6470';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 22, y + bob);
    ctx.quadraticCurveTo(x - 32, y - 8 + bob, x - 28, y - 14 + bob);
    ctx.stroke();
    // One amber eye, catching the light.
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(x + 23, y - 8 + bob, 2.4, 0, FULL_CIRCLE);
    ctx.fill();
  }

  function paintPlayer(hero, camera, elapsed) {
    const x = hero.x - camera.x;
    const y = hero.y - camera.y;
    const hurtFlash = hero.hurtCooldown > 0.55;
    // Swing arc.
    if (hero.swinging > 0) {
      ctx.strokeStyle = 'rgba(255, 230, 160, 0.85)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, y, PLAYER.reach - 18, hero.swingAngle - 0.9, hero.swingAngle + 0.9);
      ctx.stroke();
    }
    // Harvest progress ring while the wanderer works on this one.
    if (hero.harvestTarget !== null && hero.harvestProgress > 0) {
      const ringEnd = -Math.PI / 2 + (hero.harvestProgress / 0.9) * FULL_CIRCLE;
      ctx.strokeStyle = '#ffe9a8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, 26, -Math.PI / 2, ringEnd);
      ctx.stroke();
    }
    // The cloak flashes red while the hurt grace is fresh.
    const blinking = hurtFlash && Math.floor(elapsed * 12) % 2 === 0;
    ctx.fillStyle = blinking ? '#c94f43' : '#3f6d8e';
    ctx.beginPath();
    ctx.moveTo(x, y - 22);
    ctx.quadraticCurveTo(x + 15, y - 6, x + 12, y + 14);
    ctx.lineTo(x - 12, y + 14);
    ctx.quadraticCurveTo(x - 15, y - 6, x, y - 22);
    ctx.fill();
    ctx.fillStyle = '#2c4f68';
    ctx.beginPath();
    ctx.arc(x, y - 12, 10, 0, FULL_CIRCLE);
    ctx.fill();
    const faceX = x + Math.cos(hero.facing) * 3;
    const faceY = y - 12 + Math.sin(hero.facing) * 3;
    ctx.fillStyle = '#f2d5a0';
    ctx.beginPath();
    ctx.arc(faceX, faceY, 5.5, 0, FULL_CIRCLE);
    ctx.fill();
    // Lantern in hand, swinging a little ahead of the wanderer.
    const lanternX = x + Math.cos(hero.facing) * 18;
    const lanternY = y + 6 + Math.sin(hero.facing) * 8;
    ctx.strokeStyle = '#8a6d2f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 2);
    ctx.lineTo(lanternX, lanternY);
    ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(lanternX, lanternY, 5, 0, FULL_CIRCLE);
    ctx.fill();
  }

  // The dark, then warm pools of light cut out of it around every flame.
  function paintNightGlow(world, camera, daylightValue) {
    const darkness = (1 - daylightValue) * 0.66;
    if (darkness <= 0.01) {
      return;
    }
    ctx.fillStyle = `rgba(7, 11, 38, ${darkness})`;
    ctx.fillRect(0, 0, viewWidth, viewHeight);
    ctx.globalCompositeOperation = 'lighter';
    const glow = (x, y, radius, strength) => {
      const gradient = ctx.createRadialGradient(x, y, 8, x, y, radius);
      gradient.addColorStop(0, `rgba(255, 170, 60, ${strength})`);
      gradient.addColorStop(1, 'rgba(255, 170, 60, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, FULL_CIRCLE);
      ctx.fill();
    };
    for (const structure of world.state.structures) {
      if (structure.kind === 'campfire') {
        glow(structure.x - camera.x, structure.y - camera.y, BUILD.campfire.light, 0.5);
      }
    }
    const hero = world.state.player;
    const torchRadius = hero.hasTorch ? BUILD.torch.light + 60 : 110;
    glow(hero.x - camera.x, hero.y - camera.y, torchRadius, 0.34);
    ctx.globalCompositeOperation = 'source-over';
  }

  function paintMeter(label, fraction, x, y, width) {
    ctx.fillStyle = 'rgba(10, 16, 20, 0.55)';
    ctx.fillRect(x, y, width, 20);
    const fillWidth = Math.max(0, (width - 4) * fraction);
    ctx.fillStyle = meterColor(fraction, '#69b455', '#e0a13c');
    ctx.fillRect(x + 2, y + 2, fillWidth, 16);
    ctx.fillStyle = '#f5ead2';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 8, y + 11);
    const percent = `${Math.round(fraction * 100)}`;
    ctx.textAlign = 'right';
    ctx.fillText(percent, x + width - 8, y + 11);
    ctx.textAlign = 'left';
  }

  function paintHud(world, screen) {
    const state = world.state;
    const hero = state.player;
    const daylightValue = world.daylight();
    ctx.textBaseline = 'alphabetic';
    // Top-left vitals.
    paintMeter('HEALTH', hero.health / PLAYER.maxHealth, 16, 14, 210);
    paintMeter('HUNGER', hero.hunger / PLAYER.maxHunger, 16, 40, 210);
    paintMeter('WARMTH', hero.warmth / PLAYER.maxWarmth, 16, 66, 210);
    // Top-centre day dial, with a sun or moon marker riding its rim.
    const dialX = viewWidth / 2;
    const dialY = 34;
    ctx.fillStyle = 'rgba(10, 16, 20, 0.55)';
    ctx.beginPath();
    ctx.arc(dialX, dialY, 26, 0, FULL_CIRCLE);
    ctx.fill();
    ctx.strokeStyle = '#f5ead2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(dialX, dialY, 26, 0, FULL_CIRCLE);
    ctx.stroke();
    const dialAngle = -Math.PI / 2 + state.time * FULL_CIRCLE;
    const markerX = dialX + Math.cos(dialAngle) * 19;
    const markerY = dialY + Math.sin(dialAngle) * 19;
    const markerColor = daylightValue > 0.4 ? '#ffd23e' : '#dfe8ff';
    ctx.fillStyle = markerColor;
    ctx.beginPath();
    ctx.arc(markerX, markerY, 7, 0, FULL_CIRCLE);
    ctx.fill();
    ctx.fillStyle = '#f5ead2';
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    const phase = world.isNight() ? 'NIGHT' : daylightValue < 0.75 ? 'DUSK' : 'DAY';
    ctx.fillText(`DAY ${state.day}`, dialX, dialY + 48);
    ctx.font = `13px ${FONT}`;
    const bestDays = Math.max(0, state.bestDays ?? 0);
    const phaseLine = `${phase}   •   Score ${state.score}   •   Best ${bestDays} days`;
    ctx.fillText(phaseLine, dialX, dialY + 66);
    ctx.textAlign = 'left';
    // Objective line, changing with the hour and the day.
    ctx.fillStyle = 'rgba(10, 16, 20, 0.45)';
    let objective;
    if (state.day === 1 && state.built === 0) {
      objective = 'Gather wood + stone (hold E) — build a campfire (1) before dark';
    } else if (world.isNight()) {
      objective = 'Night: stay by the fire — wolves hunt in the dark';
    } else {
      objective = 'Gather, craft, cook at the fire (F) — survive the night';
    }
    ctx.font = `13px ${FONT}`;
    const objectiveWidth = ctx.measureText(objective).width;
    const objectiveX = dialX - objectiveWidth / 2 - 10;
    ctx.fillRect(objectiveX, dialY + 76, objectiveWidth + 20, 22);
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(objective, dialX, dialY + 92);
    ctx.textAlign = 'left';
    // Bottom inventory bar.
    const inv = state.inventory;
    const slots = [
      ['Wood', inv.wood, '#8a6d2f'],
      ['Stone', inv.stone, '#8a8f96'],
      ['Berry', inv.berry, '#d6455a'],
      ['Fiber', inv.fiber, '#c9b458'],
      ['Shroom', inv.shroom, '#c94f43'],
    ];
    const slotWidth = 92;
    const barWidth = slots.length * slotWidth + 16;
    const barX = (viewWidth - barWidth) / 2;
    const barY = viewHeight - 58;
    ctx.fillStyle = 'rgba(10, 16, 20, 0.6)';
    ctx.fillRect(barX, barY, barWidth, 46);
    slots.forEach(([name, count, color], index) => {
      const slotX = barX + 8 + index * slotWidth;
      ctx.fillStyle = color;
      ctx.fillRect(slotX, barY + 8, 14, 14);
      ctx.fillStyle = '#f5ead2';
      ctx.font = `bold 13px ${FONT}`;
      ctx.fillText(`${name} ${count}`, slotX + 20, barY + 20);
    });
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = '#ffe9a8';
    const torchLine = hero.hasTorch ? 'Torch lit' : 'Torch (key 3): 2 wood + 1 fiber';
    ctx.fillText(torchLine, barX + 8, barY + 38);
    // Build menu, bottom-right.
    const menuX = viewWidth - 268;
    const menuY = viewHeight - 118;
    ctx.fillStyle = 'rgba(10, 16, 20, 0.6)';
    ctx.fillRect(menuX, menuY, 252, 104);
    ctx.fillStyle = '#f5ead2';
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('BUILD', menuX + 12, menuY + 18);
    ctx.font = `12px ${FONT}`;
    ctx.fillText('1 Campfire — 5 wood, 3 stone', menuX + 12, menuY + 38);
    ctx.fillText('2 Shelter — 8 wood, 4 fiber', menuX + 12, menuY + 56);
    ctx.fillText('3 Torch — 2 wood, 1 fiber', menuX + 12, menuY + 74);
    ctx.fillText('E gather • Q eat berry • F use / cook', menuX + 12, menuY + 92);
    // Toast message.
    if (state.messageTimer > 0 && state.message !== '') {
      ctx.font = `bold 14px ${FONT}`;
      const messageWidth = ctx.measureText(state.message).width;
      const toastX = (viewWidth - messageWidth) / 2 - 12;
      ctx.fillStyle = 'rgba(10, 16, 20, 0.65)';
      ctx.fillRect(toastX, viewHeight - 118, messageWidth + 24, 26);
      ctx.fillStyle = '#ffe9a8';
      ctx.textAlign = 'center';
      ctx.fillText(state.message, viewWidth / 2, viewHeight - 100);
      ctx.textAlign = 'left';
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(7, 11, 20, 0.6)';
      ctx.fillRect(0, 0, viewWidth, viewHeight);
      ctx.fillStyle = '#f5ead2';
      ctx.font = `bold 34px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', viewWidth / 2, viewHeight / 2);
      ctx.font = `15px ${FONT}`;
      ctx.fillText('Press P or Esc to carry on', viewWidth / 2, viewHeight / 2 + 30);
      ctx.textAlign = 'left';
    }
  }

  function paintTitle(world, best) {
    const state = world.state;
    ctx.fillStyle = 'rgba(7, 11, 20, 0.45)';
    ctx.fillRect(0, 0, viewWidth, viewHeight);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = `bold 58px ${FONT}`;
    ctx.textAlign = 'center';
    const titleY = viewHeight * 0.3;
    ctx.fillText('EMBER HOLLOW', viewWidth / 2, titleY);
    ctx.fillStyle = '#f5ead2';
    ctx.font = `italic 20px ${FONT}`;
    const tagline = 'A survival tale in one hollow — gather by day, fear the dark';
    ctx.fillText(tagline, viewWidth / 2, titleY + 34);
    ctx.font = `15px ${FONT}`;
    const bestWord = best === 1 ? ' day' : ' days';
    const lines = [
      'WASD / arrows — walk    •    Mouse — aim & swing    •    Hold E — gather wood, stone, berries',
      '1 campfire   •   2 shelter   •   3 torch      Q eat a berry      F cook a stew / sleep at the shelter',
      'Hunger drains. Night is cold, and wolves hunt. A campfire gives light, warmth and a place to cook.',
      'Survive as many days as you can. Your best so far: ' + best + bestWord + '.',
    ];
    const linesTop = viewHeight * 0.46;
    lines.forEach((line, index) => {
      ctx.fillText(line, viewWidth / 2, linesTop + index * 26);
    });
    ctx.fillStyle = '#ffd23e';
    ctx.font = `bold 22px ${FONT}`;
    const pulse = 0.7 + Math.sin(state.elapsed * 3) * 0.3;
    ctx.globalAlpha = pulse;
    const promptY = linesTop + lines.length * 26 + 26;
    ctx.fillText('Press Enter or click to begin', viewWidth / 2, promptY);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  function paintGameOver(world, best) {
    const state = world.state;
    ctx.fillStyle = 'rgba(7, 11, 20, 0.72)';
    ctx.fillRect(0, 0, viewWidth, viewHeight);
    ctx.fillStyle = '#f5ead2';
    ctx.font = `bold 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('THE HOLLOW CLAIMS YOU', viewWidth / 2, viewHeight * 0.34);
    ctx.font = `19px ${FONT}`;
    const bestRun = Math.max(best, state.day);
    const dayWord = state.day === 1 ? 'day' : 'days';
    const bestWord = bestRun === 1 ? 'day' : 'days';
    const lines = [
      `You survived ${state.day} ${dayWord} — score ${state.score}.`,
      `Gathered ${state.gathered} times, built ${state.built} things, drove off ${state.wolvesBeaten} wolves, cooked ${state.stewsCooked} stews.`,
      `Best run: ${bestRun} ${bestWord}.`,
      'Press Enter to wander the hollow again.',
    ];
    const linesTop = viewHeight * 0.46;
    lines.forEach((line, index) => {
      ctx.fillText(line, viewWidth / 2, linesTop + index * 30);
    });
    ctx.textAlign = 'left';
  }

  function draw(world, screen, best) {
    resize();
    const state = world.state;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const camera = cameraFor(state.player);
    const daylightValue = world.daylight();
    const elapsed = state.elapsed;
    paintGround(camera, daylightValue);
    for (const pond of state.decor) {
      if (pond.kind === 'pond') {
        paintPond(pond, camera);
      }
    }
    for (const item of state.decor) {
      if (item.kind === 'pond') {
        continue;
      }
      const x = item.x - camera.x;
      const y = item.y - camera.y;
      const offscreen = x < -20 || y < -20 || x > viewWidth + 20 || y > viewHeight + 20;
      if (offscreen) {
        continue;
      }
      if (item.kind === 'flower') {
        ctx.fillStyle = item.hue < 0.5 ? '#d67ba8' : '#e8e3c8';
        ctx.beginPath();
        ctx.arc(x, y, 3.5, 0, FULL_CIRCLE);
        ctx.fill();
      } else {
        const tuftDay = daylightValue > 0.5;
        ctx.strokeStyle = tuftDay ? '#4a7a3a' : '#1d3230';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 3, y - 9);
        ctx.moveTo(x + 3, y);
        ctx.lineTo(x + 5, y - 8);
        ctx.stroke();
      }
    }
    // Everything that stands in the hollow, painted back to front.
    const drawables = [];
    for (const resource of state.resources) {
      const item = resource;
      drawables.push({ y: item.y, draw: () => paintResource(item, camera, elapsed) });
    }
    for (const structure of state.structures) {
      const item = structure;
      drawables.push({ y: item.y, draw: () => paintStructure(item, camera, elapsed) });
    }
    for (const wolf of state.wolves) {
      if (wolf.active) {
        const item = wolf;
        drawables.push({ y: item.y, draw: () => paintWolf(item, camera) });
      }
    }
    const hero = state.player;
    drawables.push({ y: hero.y, draw: () => paintPlayer(hero, camera, elapsed) });
    drawables.sort((a, b) => a.y - b.y);
    for (const item of drawables) {
      item.draw();
    }
    paintNightGlow(world, camera, daylightValue);
    if (screen === SCREEN_TITLE) {
      paintHud(world, screen);
      paintTitle(world, best);
    } else if (screen === SCREEN_OVER) {
      paintHud(world, screen);
      paintGameOver(world, best);
    } else {
      paintHud(world, screen);
    }
  }

  return { draw, resize, screenToWorld };
}
