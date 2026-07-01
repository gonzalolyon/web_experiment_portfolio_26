# Gonzalo Lyon — Design Portfolio

A single-page portfolio site built around a live canvas simulation of mycelium
(fungal network) growth. Clicking the hero canvas germinates a network that
branches outward from the center dot, colonising six labeled nodes — the
site's work categories — before weaving itself into a complete web.

## Structure

Everything lives in one file:

- **`index.html`** — markup, styles, and the growth simulation, all inline.
  No build step, no dependencies. Open it directly in a browser or serve the
  directory with any static file server.
- **`img/`** — logos, icons, and reference material for the growth simulation
  (including a Wikimedia Commons mycelium growth GIF used as a visual
  reference, not displayed on the site).

## The growth simulation

The hero canvas (`#mycelium-canvas`) runs a tip-based fractal growth model
loosely inspired by real fungal hyphae biology:

- **Tips** extend, wobble organically, and branch — spawning child tips at
  regular intervals along their length (comb branching) and probabilistically
  at forks, with branch angles and density scaled by depth.
- **Six labeled nodes** (Brand Identity, Web & Digital, Motion & Video,
  Photography, Personal, Environmental) sit at fixed radial positions around
  the canvas. Dedicated "guided" tips grow toward each one and, once
  reached, spark a secondary radial burst of local growth.
- **Nutrient dots** scattered across the canvas get colonised when a tip
  passes near them, broadcasting a signal that nearby same-colour tips can
  navigate toward.
- **Anastomosis** (hyphal fusion) lets tips merge with existing strands
  instead of overlapping indefinitely, keeping the network readable.
- Once every node has arrived, a **fill wave** bridges the gaps between
  nodes and the center to complete the web.

Click anywhere on the canvas after it starts to trigger more local growth
from that point.

## Local development

No build tooling is required — this is a static HTML file with everything
inlined. To preview locally:

```bash
# from this directory
python3 -m http.server 4321
# then open http://localhost:4321
```

Or open `index.html` directly in a browser.

## Editing the simulation

All simulation logic lives inside the single `<script>` block in
`index.html`, organized roughly as:

1. **State & setup** — canvas sizing, color divisions, spatial density grid
2. **`Tip` class** — the core growth unit: movement, wobble, branching,
   anastomosis, nutrient sensing
3. **`draw()`** — renders segments, nodes, nutrient dots, and pulses each
   frame
4. **`animate()`** — the main loop: steps every tip, spawns new ones,
   advances fades/pulses, and schedules the next frame
5. **Growth triggers** — `growFromCenter`, `growFromNode`, `spawnFillWave`,
   and the click handler that ties it all together

Tunable parameters (branch probability, wobble amplitude, node radius,
energy budgets, etc.) are documented inline with comments explaining the
biological or visual reasoning behind each value.
