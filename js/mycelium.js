(function () {
  const canvas = document.getElementById('mycelium-canvas');
  if (!canvas) return;
  const ctx    = canvas.getContext('2d');
  const hint   = document.getElementById('hero-hint');
  const pulse  = document.getElementById('dot-pulse');

  // ── Spatial density grid (nutrient map) ──────────────────
  // Simulates nutrient availability: dense areas = rich, sparse = poor
  const CELL = 32; // px per grid cell
  let nutrientGrid = {};   // total branch density per cell
  let colorGrids   = {};   // density per color (for threat detection)

  function gKey(x, y) { return `${(x/CELL)|0},${(y/CELL)|0}`; }

  function gAdd(x, y, color) {
    const k = gKey(x, y);
    nutrientGrid[k] = (nutrientGrid[k] || 0) + 1;
    if (color) {
      if (!colorGrids[color]) colorGrids[color] = {};
      colorGrids[color][k] = (colorGrids[color][k] || 0) + 1;
    }
  }

  function gSample(grid, x, y, r = 1) {
    let v = 0;
    const gx = (x/CELL)|0, gy = (y/CELL)|0;
    for (let dx = -r; dx <= r; dx++)
      for (let dy = -r; dy <= r; dy++)
        v += grid[`${gx+dx},${gy+dy}`] || 0;
    return v;
  }

  // How much foreign-color material is near (x, y)?
  function foreignLoad(x, y, myColor) {
    if (!myColor) return 0;
    let f = 0;
    for (const [c, g] of Object.entries(colorGrids))
      if (c !== myColor) f += gSample(g, x, y, 1);
    return f;
  }

  function resetGrids() { nutrientGrid = {}; colorGrids = {}; signals = []; }

  let W, H, cx, cy;
  let showCenterDot = false;
  let frameCount    = 0;
  let fillWaveFired = false;
  let tips      = [];
  let allSegs   = [];
  let labels    = [];
  let nutrients = [];   // white client dots scattered around the canvas
  let pulses    = [];   // expanding ripple rings on nutrient consumption
  let signals   = [];   // { x, y, color, strength } — nutrient-find broadcasts between siblings
  let tipDots   = [];   // { x, y, r, alpha, color } — small glowing terminal dots at strand ends
  let animating = false;
  let started   = false;

  const DIVISIONS = [
    { text: 'Brand Identity',  color: '#E8854A' },
    { text: 'Photography',     color: '#4A82C4' },
    { text: 'Motion & Video',  color: '#8B5FAF' },
    { text: 'Personal',        color: '#C4A832' },
    { text: 'Environmental',   color: '#4A9E6A' },
    { text: 'Web & Digital',   color: '#3AABB0' },
  ];

  // ── Resize ──────────────────────────────────────────────
  function resize() {
    const dpr  = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width  = rect.width  * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    W  = rect.width;
    H  = rect.height;
    cx = W / 2;
    cy = H / 2;
    resetGrids();
    showCenterDot = true;
    draw();
  }

  // ── Draw ─────────────────────────────────────────────────
  function draw() {
    const dark = document.documentElement.classList.contains('dark');

    // Fill background explicitly so canvas matches body bg on mode switch
    ctx.fillStyle = dark ? '#080810' : '#f5f4f0';
    ctx.fillRect(0, 0, W, H);
    ctx.lineCap  = 'round';
    ctx.lineJoin = 'round';

    // First pass: draw all segments sharp (no blur), age-faded
    for (const s of allSegs) {
      const age      = frameCount - (s.born ?? frameCount);
      // Fade more aggressively near center to prevent solid blob — older segments
      // near origin become very faint, revealing the fine thread structure.
      const distFromCenter = Math.hypot(((s.x1+s.x2)/2) - cx, ((s.y1+s.y2)/2) - cy);
      const centerPenalty  = Math.max(0, 1 - distFromCenter / (Math.min(W,H) * 0.12));
      const ageFade  = Math.max(0.06, (1 - age / 700) - centerPenalty * 0.55);
      const baseA    = s.a ?? 0.75;
      const drawA    = baseA * ageFade;

      // Hierarchical line weight: depth 0 trunk → thicker; deeper laterals → thinner
      const depthThin = s.depth !== undefined ? Math.max(0.18, (s.w ?? 0.75) - s.depth * 0.02) : (s.w ?? 0.75);

      if (dark) {
        if (s.color) {
          const r = parseInt(s.color.slice(1,3),16);
          const g = parseInt(s.color.slice(3,5),16);
          const b = parseInt(s.color.slice(5,7),16);
          ctx.strokeStyle = `rgba(${r},${g},${b},${drawA * 0.9})`;
        } else {
          ctx.strokeStyle = `rgba(180,210,255,${drawA})`;
        }
      } else {
        if (s.color) {
          const r = parseInt(s.color.slice(1,3),16);
          const g = parseInt(s.color.slice(3,5),16);
          const b = parseInt(s.color.slice(5,7),16);
          ctx.strokeStyle = `rgba(${r},${g},${b},${drawA})`;
        } else {
          ctx.strokeStyle = `rgba(26,26,26,${drawA})`;
        }
      }
      ctx.lineWidth = depthThin;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();

      // Round joint dot at the growth end — softens each segment into a
      // continuous beaded/rounded stem rather than sharp straight joins.
      ctx.beginPath();
      ctx.arc(s.x2, s.y2, depthThin * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fill();
    }


    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    for (const lb of labels) {
      if (lb.alpha <= 0) continue;
      ctx.globalAlpha = lb.alpha;
      // arrival dot in division color
      ctx.beginPath();
      ctx.arc(lb.ax, lb.ay, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = lb.color;
      ctx.fill();
      // label text in division color
      ctx.font      = '9px "DM Sans", system-ui, sans-serif';
      ctx.fillStyle = lb.color;
      ctx.fillText(lb.text.toUpperCase(), lb.tx, lb.ty);
    }
    ctx.globalAlpha = 1;

    // Nutrient dots: white while waiting, coloured node once colonised
    for (const n of nutrients) {
      if (n.colonised) {
        n.nodeAlpha = Math.min(1, (n.nodeAlpha || 0) + 0.04);
        ctx.globalAlpha = n.nodeAlpha;
        if (dark) {
          ctx.shadowColor = n.color || 'rgba(180,210,255,0.8)';
          ctx.shadowBlur  = 6;
        }
        ctx.beginPath();
        ctx.arc(n.x, n.y, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = n.color || (dark ? '#b4d2ff' : '#1a1a1a');
        ctx.fill();
        ctx.shadowBlur = 0;
      } else {
        ctx.globalAlpha = n.alpha * 0.9;
        if (dark) {
          ctx.shadowColor = 'rgba(200,220,255,0.7)';
          ctx.shadowBlur  = 7;
        }
        ctx.beginPath();
        ctx.arc(n.x, n.y, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = dark ? 'rgba(200,220,255,0.85)' : '#ffffff';
        ctx.fill();
        if (!dark) {
          ctx.strokeStyle = 'rgba(26,26,26,0.18)';
          ctx.lineWidth   = 0.8;
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
      }
    }
    ctx.globalAlpha = 1;

    // Terminal tip dots — small glowing nodes marking each strand's end,
    // like the bright tips in the bioluminescent reference illustration.
    for (const d of tipDots) {
      if (d.alpha <= 0) continue;
      const dotColor = d.color
        ? d.color
        : (dark ? 'rgba(200,220,255,1)' : 'rgba(26,26,26,1)');
      ctx.globalAlpha = d.alpha;
      const glowR = d.r * 3;
      const grad = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, glowR);
      grad.addColorStop(0, dotColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(d.x, d.y, glowR, 0, Math.PI * 2);
      ctx.fill();
      // Bright core
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fillStyle = dotColor;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Consumption pulse rings
    for (const p of pulses) {
      ctx.globalAlpha = p.alpha * 0.55;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      if (p.color && p.color !== 'rgba(180,180,180,1)') {
        ctx.strokeStyle = p.color;
      } else {
        ctx.strokeStyle = dark ? 'rgba(140,185,255,0.8)' : 'rgba(26,26,26,0.7)';
      }
      if (dark) { ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 5; }
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;

    // Centre dot — hidden while logo intro plays
    if (showCenterDot) {
      if (dark) { ctx.shadowColor = 'rgba(160,200,255,0.8)'; ctx.shadowBlur = 10; }
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fillStyle = dark ? '#c8dcff' : '#1a1a1a';
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  // ── Tip ──────────────────────────────────────────────────
  class Tip {
    constructor(x, y, angle, energy, depth, targetIdx, color) {
      this.x         = x;
      this.y         = y;
      this.angle     = angle;
      this.energy    = energy;
      this.depth     = depth;
      this.dead      = false;
      this.wobble    = 0;
      this.baseSpeed = Math.max(0.7, 2.4 - depth * 0.22); // intrinsic speed
      this.lw        = Math.max(0.28, 0.88 - depth * 0.08);
      this.la        = Math.max(0.32, 0.92 - depth * 0.07);
      this.targetIdx = (targetIdx !== undefined) ? targetIdx : -1;
      this.color     = color || null;
      this.grace     = 0; // steps immune to anastomosis (used by secondary node tips)
    }

    step() {
      if (this.dead || this.energy <= 0) {
        // Natural end-of-growth (energy depletion, not anastomosis/boundary
        // kill) — mark the terminal point with a small glowing dot, like the
        // bright tip nodes in the reference illustration.
        if (!this.dead && this.depth >= 2) {
          tipDots.push({ x: this.x, y: this.y,
            r: Math.max(0.9, this.lw * 1.6),
            alpha: 0, targetAlpha: 0.85 + Math.random() * 0.15,
            color: this.color });
        }
        this.dead = true;
        return [];
      }

      // ── NUTRIENT SENSING ─────────────────────────────────
      // Sample local branch density as a proxy for nutrient richness.
      // Rich zone → slow + branch more (exploitation).
      // Poor zone → fast + sparse (exploration).
      // Guided tips (on a mission to reach a division) are unaffected —
      // they behave like primary hyphae with priority growth.
      const localDensity = gSample(nutrientGrid, this.x, this.y, 1);
      const richFactor   = Math.min(localDensity / 12, 1); // 0→1
      const stepSpeed    = this.targetIdx >= 0
        ? this.baseSpeed                                      // guided: always full speed
        : this.baseSpeed * (1.45 - richFactor * 0.85);       // free: nutrient-driven

      // ── ANASTOMOSIS ──────────────────────────────────────
      // Free tips entering a very dense network fuse and stop,
      // creating loops rather than endless redundant growth.
      if (this.grace > 0) { this.grace--; }
      else if (this.targetIdx < 0 && localDensity > 55) {
        this.dead = true;
        return [];
      }

      // ── ORGANIC WOBBLE ───────────────────────────────────
      this.wobble += (Math.random() - 0.5) * 0.13;
      this.wobble *= 0.80;
      this.angle  += this.wobble;

      // ── APICAL GUIDANCE ──────────────────────────────────
      if (this.targetIdx >= 0) {
        // Guided tip navigates toward its division label (apical extension)
        const lb   = labels[this.targetIdx];
        const dist = Math.hypot(lb.ax - this.x, lb.ay - this.y);
        if (dist < 10) {
          allSegs.push({ x1: this.x, y1: this.y, x2: lb.ax, y2: lb.ay, w: this.lw, a: this.la, color: this.color, born: frameCount });
          gAdd(lb.ax, lb.ay, this.color);
          lb.arrived = true;
          this.dead  = true;
          // Auto-sprout secondary growth from the node without waiting for a click
          growFromNode(lb);
          return [];
        }
        const toTarget = Math.atan2(lb.ay - this.y, lb.ax - this.x);
        let diff = toTarget - this.angle;
        while (diff >  Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.angle += diff * Math.min(0.16, 6 / dist);
      } else {
        // ── FREE TIP PRIORITY HIERARCHY ───────────────────
        // 1. Hard nutrient target (unconsumed dot nearby)
        // 2. Sibling signal (same-species colonisation broadcast)
        // 3. Same-species bridge-seeking (anastomosis loop formation)
        // 4. Outward exploration bias

        let nearestDist = Infinity, nearestN = null;
        for (const n of nutrients) {
          if (n.alpha <= 0) continue;
          const d = Math.hypot(n.x - this.x, n.y - this.y);
          if (d < 220 && d < nearestDist) { nearestDist = d; nearestN = n; }
        }

        if (nearestN) {
          // 1. Steer toward unconsumed nutrient
          const toN = Math.atan2(nearestN.y - this.y, nearestN.x - this.x);
          let diff = toN - this.angle;
          while (diff >  Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.angle += diff * Math.min(0.07, 3 / nearestDist);
        } else {
          // 2. Same-species chemical signal: a sibling found food, drift toward it
          if (this.color) {
            let bestSig = null, bestSD = Infinity;
            for (const s of signals) {
              if (s.color !== this.color) continue;
              const d = Math.hypot(s.x - this.x, s.y - this.y);
              if (d < 280 && d > 25 && d < bestSD) { bestSD = d; bestSig = s; }
            }
            if (bestSig) {
              const toS = Math.atan2(bestSig.y - this.y, bestSig.x - this.x);
              let diff = toS - this.angle;
              while (diff >  Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              this.angle += diff * 0.04 * bestSig.strength;
            }
          }

          // 3. Same-species bridge-seeking: scan ahead and steer toward sibling
          //    material at medium range to close gaps and form anastomotic loops.
          //    Bias toward the THINNER side so the tip bridges gaps rather than
          //    piling onto already-dense areas.
          if (this.color) {
            const myGrid = colorGrids[this.color];
            if (myGrid) {
              const probeR = 96; // ~3 cells ahead
              let leftDensity  = gSample(myGrid, this.x + Math.cos(this.angle - 0.55) * probeR,
                                                  this.y + Math.sin(this.angle - 0.55) * probeR, 1);
              let rightDensity = gSample(myGrid, this.x + Math.cos(this.angle + 0.55) * probeR,
                                                  this.y + Math.sin(this.angle + 0.55) * probeR, 1);
              const diff = rightDensity - leftDensity;
              if (Math.abs(diff) > 2) {
                // Steer toward the side with more sibling material (bridge to it)
                this.angle += Math.sign(diff) * 0.055;
              }
            }
          }

          // 4. Lateral wandering bias — tips meander sideways rather than
          //    racing outward, which fills the space between main strands.
          this.angle += (Math.random() - 0.5) * 0.18;
        }
      }

      // ── BOUNDARY SENSING ─────────────────────────────────
      const em = 70;
      const repX = Math.max(0, em - this.x) - Math.max(0, this.x - (W - em));
      const repY = Math.max(0, em - this.y) - Math.max(0, this.y - (H - em));
      if (repX !== 0 || repY !== 0) {
        const repAngle = Math.atan2(repY, repX);
        let diff = repAngle - this.angle;
        while (diff >  Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const str = Math.hypot(repX, repY) / em;
        this.angle += diff * str * 0.20;
      }

      // ── COMPETITION / THREAT SENSING ─────────────────────
      // Compute the actual direction of rival material and steer cleanly away,
      // rather than a random jolt — creates cleaner territorial boundaries.
      if (this.color) {
        const threat = foreignLoad(this.x, this.y, this.color);
        if (threat > 5) {
          let maxThreat = 0, threatDir = this.angle;
          for (let da = 0; da < Math.PI * 2; da += Math.PI / 4) {
            const tx = this.x + Math.cos(da) * 48;
            const ty = this.y + Math.sin(da) * 48;
            const t  = foreignLoad(tx, ty, this.color);
            if (t > maxThreat) { maxThreat = t; threatDir = da; }
          }
          const awayDir = threatDir + Math.PI;
          let diff = awayDir - this.angle;
          while (diff >  Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.angle += diff * 0.18;
          this.energy *= 0.92;
        }
      }

      // ── MOVE ─────────────────────────────────────────────
      const nx = this.x + Math.cos(this.angle) * stepSpeed;
      const ny = this.y + Math.sin(this.angle) * stepSpeed;

      // Hard kill only well outside canvas
      if (nx < -80 || nx > W + 80 || ny < -80 || ny > H + 80) {
        this.dead = true; return [];
      }

      allSegs.push({ x1: this.x, y1: this.y, x2: nx, y2: ny, w: this.lw, a: this.la, color: this.color, born: frameCount, depth: this.depth });
      gAdd(nx, ny, this.color); // register new material in the nutrient map
      this.x = nx;
      this.y = ny;
      // Guided tips never run out of energy — they always reach their target.
      // Free tips deplete normally.
      if (this.targetIdx < 0) this.energy -= stepSpeed / this.baseSpeed;

      // ── BRANCHING ─────────────────────────────────────────
      const born = [];
      const depthBoost = Math.max(0, 1 - this.depth / 6);
      // Branch more in sparse areas (fill gaps), less where already dense.
      // sparseFactor is 1 in empty space, 0 in packed zones.
      const sparseFactor = 1 - richFactor;
      const baseForkP  = this.targetIdx >= 0 ? 0.065 : 0.072;
      // Extra boost for shallow tips (depth 1–3) escaping a cluster burst —
      // more fractal sub-branching before the arm thins into a single strand.
      const escapeBoost = this.depth >= 1 && this.depth <= 3 ? 1.25 : 1;
      const forkP      = baseForkP * (0.7 + sparseFactor * 1.8) * (1 + depthBoost * 0.9) * escapeBoost;
      if (this.depth < 18 && Math.random() < forkP) {
        const maxSpread = 0.7 + depthBoost * 0.9;
        const spread    = (0.25 + Math.random() * maxSpread) * (Math.random() < 0.5 ? 1 : -1);
        const childE = this.targetIdx >= 0
          ? Math.min(W, H) * (0.1 + Math.random() * 0.14)
          : this.energy * (0.42 + Math.random() * 0.2);
        born.push(new Tip(this.x, this.y, this.angle + spread,
          childE, this.depth + 1, -1, this.color));
        if (this.targetIdx < 0) this.energy *= (0.52 + Math.random() * 0.16);

        // Second branch — fires frequently at shallow depths, occasionally deeper
        const fork2P = this.depth < 4 ? 0.58 : this.depth < 8 ? 0.28 : 0.12;
        if (Math.random() < fork2P) {
          const spread2 = (0.4 + Math.random() * 0.9) * (Math.random() < 0.5 ? 1 : -1);
          const child2E = this.targetIdx >= 0
            ? Math.min(W, H) * (0.07 + Math.random() * 0.1)
            : this.energy * (0.38 + Math.random() * 0.2);
          born.push(new Tip(this.x, this.y, this.angle + spread2,
            child2E, this.depth + 1, -1, this.color));
          if (this.targetIdx < 0) this.energy *= 0.62;
        }
      }

      // ── NUTRIENT UPTAKE ───────────────────────────────────
      // When a tip reaches a white client dot, the dot becomes a new growth
      // node: a radial burst of new tips colonises outward from that point.
      for (const n of nutrients) {
        if (n.alpha > 0 && Math.hypot(this.x - n.x, this.y - n.y) < 22) {
          n.alpha = 0; n.colonised = true; n.nodeAlpha = 0; n.color = this.color;
          // Broadcast a chemical signal so same-species siblings can navigate here
          if (this.color) signals.push({ x: n.x, y: n.y, color: this.color, strength: 1.0 });
          // Pulse ripple radiating outward from the consumption point
          pulses.push({ x: n.x, y: n.y, r: 0, alpha: 0.8,
                        color: this.color || 'rgba(180,180,180,1)' });
          // Irregular organic burst — bias toward 2 dominant directions with
          // clustered spread, rather than evenly-spaced spokes (avoids the
          // "spider leg" look). Energy is uneven so arms read as branching
          // fractal growth, not a symmetric radial burst.
          const shoots    = 9 + Math.floor(Math.random() * 6);
          const dom1      = Math.random() * Math.PI * 2;
          const dom2      = dom1 + Math.PI * (0.35 + Math.random() * 0.9);
          const shootE    = Math.min(W, H) * 0.15;
          for (let i = 0; i < shoots; i++) {
            const base = Math.random() < 0.6 ? dom1 : dom2;
            const ang  = base + (Math.random() - 0.5) * (0.8 + Math.random() * 0.9);
            const eScale = Math.random() < 0.3 ? (0.5 + Math.random() * 0.5) : (0.15 + Math.random() * 0.3);
            const t   = new Tip(n.x, n.y, ang, shootE * eScale, 1, -1, this.color);
            t.grace = 31;
            born.push(t);
          }
        }
      }

      return born;
    }
  }

  // ── Build label objects with random well-spread positions ──
  function spawnLabels() {
    // Generate 6 angles, each at least 40° from its neighbours,
    // by shuffling evenly-spaced slots with per-slot jitter.
    const slotSize = (Math.PI * 2) / DIVISIONS.length;
    const offset   = Math.random() * Math.PI * 2; // random global rotation
    const angles   = DIVISIONS.map((_, i) =>
      offset + i * slotSize + (Math.random() - 0.5) * slotSize * 0.7
    );

    labels = DIVISIONS.map((d, i) => {
      const angle = angles[i];
      // Variable radius: 28–42% of the shorter canvas dimension
      const r  = Math.min(W, H) * (0.28 + Math.random() * 0.14);
      const ax = cx + Math.cos(angle) * r;
      const ay = cy + Math.sin(angle) * r;
      const tr = r + 22;
      return {
        text:    d.text,
        color:   d.color,
        ax, ay,
        tx:      cx + Math.cos(angle) * tr,
        ty:      cy + Math.sin(angle) * tr + 10,
        alpha:   0,
        arrived: false,
        index:   i,
      };
    });
  }

  // ── Scatter nutrient dots (white "client" dots) ──────────
  function spawnNutrients() {
    nutrients = [];
    const count  = 28 + Math.floor(Math.random() * 14); // 28–41 dots
    const margin = 60;
    const minDistCenter = 90; // keep away from the busy centre
    let attempts = 0;
    while (nutrients.length < count && attempts < 500) {
      attempts++;
      const x = margin + Math.random() * (W - margin * 2);
      const y = margin + Math.random() * (H - margin * 2);
      if (Math.hypot(x - cx, y - cy) < minDistCenter) continue;
      // keep nutrients away from each other
      if (nutrients.some(n => Math.hypot(x - n.x, y - n.y) < 45)) continue;
      nutrients.push({ x, y, alpha: 1 });
    }
  }

  // ── Animation loop ───────────────────────────────────────
  function animate() {
    frameCount++;
    const born = [];
    for (const t of tips) born.push(...t.step());
    tips.push(...born);
    tips = tips.filter(t => !t.dead);
    // Enforce tip cap; always preserve guided tips so all nodes are guaranteed to arrive
    const MAX_TIPS = 600;
    if (tips.length > MAX_TIPS) {
      const guidedTips = tips.filter(t => t.targetIdx >= 0);
      const freeTips   = tips.filter(t => t.targetIdx < 0);
      tips = [...guidedTips, ...freeTips.slice(0, Math.max(0, MAX_TIPS - guidedTips.length))];
    }

    // Each label fades in independently as its guided tip arrives
    for (const lb of labels) {
      if (lb.arrived) lb.alpha = Math.min(1, lb.alpha + 0.022);
    }

    // Advance pulse rings
    for (const p of pulses) { p.r += 2.2; p.alpha -= 0.022; }
    pulses = pulses.filter(p => p.alpha > 0);

    // Fade in terminal tip dots
    for (const d of tipDots) {
      if (d.alpha < d.targetAlpha) d.alpha = Math.min(d.targetAlpha, d.alpha + 0.05);
    }

    // Decay inter-species signals
    for (const s of signals) s.strength -= 0.006;
    signals = signals.filter(s => s.strength > 0);

    // Once all nodes have arrived, fire one fill wave to weave the gaps
    if (!fillWaveFired && started && labels.length > 0 && labels.every(l => l.arrived)) {
      fillWaveFired = true;
      spawnFillWave();
    }

    draw();

    const dotsFading = tipDots.some(d => d.alpha < d.targetAlpha);
    if (tips.length > 0 || pulses.length > 0 || dotsFading || labels.some(l => l.arrived && l.alpha < 1) || (!fillWaveFired && started && labels.length > 0 && labels.every(l => l.arrived))) {
      requestAnimationFrame(animate);
    } else {
      animating = false;
    }
  }

  // ── Hit-test: is a point near a label's arrival dot? ────
  function labelAtPoint(x, y) {
    for (const lb of labels) {
      if (lb.arrived && Math.hypot(x - lb.ax, y - lb.ay) < 18) return lb;
    }
    return null;
  }

  // ── Grow from center ─────────────────────────────────────
  function growFromCenter() {
    const energy = Math.min(W, H) * 0.32;

    for (let i = 0; i < labels.length; i++) {
      if (!labels[i].arrived) {
        const lb = labels[i];
        const dist = Math.hypot(lb.ax - cx, lb.ay - cy);
        const baseAngle = Math.atan2(lb.ay - cy, lb.ax - cx);
        // Give enough energy to always reach the target regardless of distance
        const tipEnergy = dist * (3.2 + Math.random() * 0.4);
        tips.push(new Tip(cx, cy, baseAngle + (Math.random() - 0.5) * 0.5,
          tipEnergy, 0, i));
      }
    }

    // Dense free tips that fill the space between main strands.
    const numFree = 40 + Math.floor(Math.random() * 10);
    for (let i = 0; i < numFree; i++) {
      const rangeBias = Math.random();
      const energyScale = rangeBias < 0.45 ? (0.44 + Math.random() * 0.56)  // short — 2x bigger center cluster
                        : rangeBias < 0.80 ? (0.3  + Math.random() * 0.35)  // medium
                        :                    (0.55 + Math.random() * 0.4);   // long
      const t = new Tip(cx, cy, Math.random() * Math.PI * 2,
        energy * energyScale, 0, -1);
      t.grace = 38;
      tips.push(t);
    }
  }

  // ── Grow from a secondary node ────────────────────────────
  function growFromNode(lb) {
    const energy = Math.min(W, H) * 0.18;

    // Aim toward 3 closest neighbours to weave inter-node connections
    const neighbors = labels
      .filter(l => l !== lb)
      .sort((a, b) => Math.hypot(a.ax - lb.ax, a.ay - lb.ay) - Math.hypot(b.ax - lb.ax, b.ay - lb.ay))
      .slice(0, 3);
    for (const nb of neighbors) {
      const toNb = Math.atan2(nb.ay - lb.ay, nb.ax - lb.ax);
      // 2 tips per neighbour for redundancy and lateral fill
      for (let k = 0; k < 2; k++) {
        const t = new Tip(lb.ax, lb.ay, toNb + (Math.random() - 0.5) * 0.8,
          energy * (0.45 + Math.random() * 0.45), 0, -1, lb.color);
        t.grace = 50;
        tips.push(t);
      }
    }
    // Asymmetric local burst — bias toward 1-2 dominant directions, irregular spread
    const numLocal  = 6 + Math.floor(Math.random() * 4);
    const dominant1 = Math.random() * Math.PI * 2;
    const dominant2 = dominant1 + Math.PI * (0.4 + Math.random() * 0.8);
    for (let i = 0; i < numLocal; i++) {
      // Cluster angles around the two dominant directions with spread
      const base  = Math.random() < 0.6 ? dominant1 : dominant2;
      const angle = base + (Math.random() - 0.5) * (0.9 + Math.random() * 0.8);
      // Irregular energy — a couple of long arms, rest short
      const eScale = Math.random() < 0.25 ? (0.35 + Math.random() * 0.3) : (0.1 + Math.random() * 0.2);
      const t = new Tip(lb.ax, lb.ay, angle, energy * eScale, 1, -1, lb.color);
      t.grace = 50;
      tips.push(t);
    }
  }

  // ── Fill wave: fires once all nodes have arrived ─────────
  // Spawns dense short-to-medium tips from center and each node aimed at
  // empty inter-node corridors to weave the full neural web.
  function spawnFillWave() {
    const energy = Math.min(W, H) * 0.28;

    // From center: many medium tips aimed between node angles
    const nodeAngles = labels.map(l => Math.atan2(l.ay - cy, l.ax - cx));
    nodeAngles.sort((a, b) => a - b);

    for (let i = 0; i < nodeAngles.length; i++) {
      const a1 = nodeAngles[i];
      const a2 = nodeAngles[(i + 1) % nodeAngles.length];
      const gap = ((a2 - a1) + Math.PI * 2) % (Math.PI * 2);
      // Fire 6-10 tips into each gap between nodes
      const inGap = 6 + Math.floor(gap / 0.45);
      for (let j = 0; j < inGap; j++) {
        const ang = a1 + gap * ((j + 0.5 + (Math.random() - 0.5) * 0.4) / inGap);
        const t = new Tip(cx, cy, ang,
          energy * (0.35 + Math.random() * 0.55), 0, -1);
        t.grace = 38;
        tips.push(t);
      }
    }

    // From each node: bridge toward center
    for (const lb of labels) {
      const toCenter = Math.atan2(cy - lb.ay, cx - lb.ax);
      for (let k = 0; k < 4; k++) {
        const t = new Tip(lb.ax, lb.ay, toCenter + (Math.random() - 0.5) * 1.0,
          energy * (0.25 + Math.random() * 0.45), 0, -1, lb.color);
        t.grace = 50;
        tips.push(t);
      }
    }

    // Direct node-to-node bridges — every pair within 60% of canvas diagonal
    const maxBridgeDist = Math.hypot(W, H) * 0.6;
    for (let i = 0; i < labels.length; i++) {
      for (let j = i + 1; j < labels.length; j++) {
        const la = labels[i], lb = labels[j];
        const d  = Math.hypot(la.ax - lb.ax, la.ay - lb.ay);
        if (d > maxBridgeDist) continue;
        const distFactor = 1 - d / maxBridgeDist;
        // More tips for closer pairs; use both endpoint colours
        const numBridge = 2 + Math.round(distFactor * 3);
        for (let k = 0; k < numBridge; k++) {
          const ang = Math.atan2(lb.ay - la.ay, lb.ax - la.ax) + (Math.random() - 0.5) * 0.7;
          const t = new Tip(la.ax, la.ay, ang, d * (0.55 + Math.random() * 0.35), 1, -1, la.color);
          t.grace = 55;
          tips.push(t);
          // Mirror from the other end
          const ang2 = Math.atan2(la.ay - lb.ay, la.ax - lb.ax) + (Math.random() - 0.5) * 0.7;
          const t2 = new Tip(lb.ax, lb.ay, ang2, d * (0.55 + Math.random() * 0.35), 1, -1, lb.color);
          t2.grace = 55;
          tips.push(t2);
        }
      }
    }

    if (!animating) { animating = true; requestAnimationFrame(animate); }
  }

  // ── Click handler ─────────────────────────────────────────
  function onHeroClick(e) {
    const rect = canvas.getBoundingClientRect();
    const mx   = e.clientX - rect.left;
    const my   = e.clientY - rect.top;

    if (!started) {
      started = true;
      fillWaveFired = false;
      hint.classList.add('fade');
      pulse.classList.add('stop');
      spawnLabels();
      spawnNutrients();
      growFromCenter();
    } else {
      const hit = labelAtPoint(mx, my);
      if (hit) {
        growFromNode(hit);
      } else {
        // Check colonised nutrient nodes
        const nutrientHit = nutrients.find(
          n => n.colonised && Math.hypot(mx - n.x, my - n.y) < 18
        );
        if (nutrientHit) {
          const shoots = 9 + Math.floor(Math.random() * 6);
          const dom1   = Math.random() * Math.PI * 2;
          const dom2   = dom1 + Math.PI * (0.35 + Math.random() * 0.9);
          const energy = Math.min(W, H) * 0.15;
          for (let i = 0; i < shoots; i++) {
            const base   = Math.random() < 0.6 ? dom1 : dom2;
            const ang    = base + (Math.random() - 0.5) * (0.8 + Math.random() * 0.9);
            const eScale = Math.random() < 0.3 ? (0.5 + Math.random() * 0.5) : (0.15 + Math.random() * 0.3);
            const t = new Tip(nutrientHit.x, nutrientHit.y, ang,
              energy * eScale, 1, -1, nutrientHit.color);
            t.grace = 38;
            tips.push(t);
          }
        } else {
          growFromCenter();
        }
      }
    }

    if (!animating) { animating = true; requestAnimationFrame(animate); }
  }

  // ── Cursor: pointer over node dots ───────────────────────
  let logoAnimating = false;
  let logoPlayed    = false;
  const logoEl = document.getElementById('logo-intro');

  logoEl.addEventListener('animationend', () => {
    logoEl.classList.remove('playing');
    logoAnimating = false;
    showCenterDot = true;
    if (!animating) draw();
  });

  document.getElementById('hero').addEventListener('mousemove', e => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    const onLabel    = labelAtPoint(mx, my);
    const onNutrient = !onLabel && nutrients.some(
      n => n.colonised && Math.hypot(mx - n.x, my - n.y) < 18
    );
    const onCenter = showCenterDot && Math.hypot(mx - cx, my - cy) < 14;
    canvas.style.cursor = (onLabel || onNutrient || onCenter) ? 'pointer' : 'crosshair';

    if (onCenter && !logoAnimating && !logoPlayed) {
      logoAnimating = true;
      logoPlayed    = true;
      showCenterDot = false;
      logoEl.classList.remove('playing');
      void logoEl.offsetWidth; // force reflow to restart animation
      logoEl.classList.add('playing');
      if (!animating) draw();
    }
  });

  window.addEventListener('resize', resize);
  document.getElementById('hero').addEventListener('click', onHeroClick);

  document.addEventListener('themechange', () => {
    if (!animating) draw();
  });

  resize();
})();
