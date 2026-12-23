/**
 * How everything around the picture looks. It lives in a shadow root, so the page's own styles stay
 * out and these stay in. The colours come from the world. To restyle it, set --townlet-font,
 * --townlet-digits or --townlet-size on any element around the town.
 */
export const css = /* css */ `
:host {
  --size: var(--townlet-size, clamp(12px, 0.42cqw + 6.6px, 22px));
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 320px;
  overflow: hidden;
  container-type: size;
  background: var(--haze);
  color: var(--ink);
  font-family: var(--townlet-font, ui-rounded, 'SF Pro Rounded', 'Nunito', system-ui, sans-serif);
  -webkit-font-smoothing: antialiased;
}
* { box-sizing: border-box; margin: 0; }
[hidden] { display: none !important; }
ul, ol { list-style: none; padding: 0; }
button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }
:focus-visible { outline: 2px solid var(--glow); outline-offset: 2px; }
:host(.still) * { transition: none !important; animation: none !important; }

.stage { position: relative; min-height: 0; overflow: hidden; font-size: var(--size); touch-action: pan-y; cursor: grab; }
.stage:active { cursor: grabbing; }
canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.stage::after {
  content: ''; position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(120% 100% at 50% 46%, transparent 58%, rgb(0 8 20 / 0.34));
}
.sorry { position: absolute; inset: 0; display: grid; place-content: center; padding: 2em; text-align: center; background: var(--panel); }

.labels { position: absolute; inset: 0; z-index: 1; pointer-events: none; }
.label {
  position: absolute; left: 0; top: 0; max-width: max(13em, calc(var(--room) * 1.05));
  padding: 0.32em 0.7em 0.4em; border-radius: 0.6em; pointer-events: auto; cursor: pointer;
  background: color-mix(in srgb, var(--panel) 86%, transparent); color: var(--ink);
  line-height: 1.22; white-space: nowrap; transition: opacity 0.5s, background-color 0.8s, color 0.8s;
  will-change: transform; user-select: none;
}
.label b { display: block; font-weight: 650; overflow: hidden; text-overflow: ellipsis; }
.label p { display: flex; align-items: center; gap: 0.42em; font-size: 0.86em; opacity: 0.86; }
.label p::before { content: ''; flex: none; width: 0.6em; height: 0.6em; border-radius: 50%; background: var(--tone); }
.label i { display: flex; gap: 0.2em; margin-left: 0.15em; }
.label u { width: 0.5em; height: 0.5em; border-radius: 50%; }
.label.hidden { opacity: 0; pointer-events: none; }
.label.loud { background: var(--tone); color: #1a0f02; font-size: 1.12em; box-shadow: 0 0 0 0.22em color-mix(in srgb, var(--tone) 32%, transparent); }
.label.loud p { opacity: 1; font-weight: 600; }
.label.loud p::before { background: #1a0f02; }
.label.quiet { opacity: 0.72; }
.label.quiet.hidden { opacity: 0; }
.label.picked { outline: 2px solid var(--ink); outline-offset: 1px; z-index: 2; }
.label.title { background: none; text-align: center; font-size: 1.12em; cursor: default; paint-order: stroke fill; -webkit-text-stroke: 0.26em var(--panel); stroke-linejoin: round; }
.label.title p { justify-content: center; }
.label.title p::before, .label.title i { display: none; }
.labels.small .label { font-size: 0.86em; padding: 0.2em 0.55em 0.28em; max-width: max(8em, calc(var(--room) * 0.95)); }
.labels.small .label.loud { font-size: 0.96em; }
.labels.small .label:not(.loud, .picked, .title) p { display: none; }
.labels.small .label:not(.loud, .picked, .title) { border-left: 0.3em solid var(--tone); }

.board { position: relative; z-index: 2; background: var(--panel); font-size: var(--size); transition: background-color 1.5s, color 1.5s; min-width: 0; }
.figures { display: flex; flex-wrap: wrap; margin-left: -1px; }
.figures > div { flex: 1 1 0; min-width: min-content; padding: 0.85em 1.25em 0.8em; border: solid var(--line); border-width: 1px 0 0 1px; }
.figures > .charted { flex-grow: 1.75; }
h3 { font-size: 0.86em; font-weight: 500; color: var(--muted); display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 1; word-break: break-all; overflow: hidden; }
.figure { display: flex; gap: 1.1em; align-items: stretch; }
.figure p { display: flex; align-items: baseline; gap: 0.6em; margin-top: 0.1em; }
.figure strong, .bars b, .figure em { font-family: var(--townlet-digits, ui-monospace, 'SF Mono', 'Cascadia Mono', Menlo, Consolas, monospace); font-variant-numeric: tabular-nums; }
.figure strong { display: flex; font-size: 2.35em; font-weight: 600; line-height: 1.12; letter-spacing: -0.03em; color: var(--glow); }
.figure em { font-size: 0.86em; font-style: normal; white-space: nowrap; }
.up { color: var(--up); }
.down { color: var(--down); }
.digit { display: inline-block; height: 1.12em; overflow: hidden; }
.digit span { display: block; width: 1ch; white-space: normal; word-break: break-all; transform: translateY(calc(var(--n) * -10%)); transition: transform 1.1s cubic-bezier(0.2, 0.9, 0.25, 1); }
.chart { position: relative; flex: 1; min-width: 0; margin: 0.35em 0 0.1em; display: none; container-type: inline-size; }
.charted .chart { display: block; }
@container (max-width: 3em) { .chart > * { display: none; } }
.chart svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.chart path { fill: none; stroke: var(--up); stroke-width: 2; vector-effect: non-scaling-stroke; stroke-linejoin: round; }
.chart .area { fill: color-mix(in srgb, var(--up) 17%, transparent); stroke: none; }
.chart u { position: absolute; right: -0.22em; width: 0.46em; height: 0.46em; margin-top: -0.23em; border-radius: 50%; background: var(--glow); }
.figures > .bars { flex-grow: 1.9; min-width: 13em; }
.bars ol { margin-top: 0.45em; display: grid; gap: 0.24em; }
.bars li { display: grid; grid-template-columns: minmax(4em, 34%) 1fr 2.6em; gap: 0.7em; align-items: center; font-size: 0.88em; line-height: 1.2; }
.bars li span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bars i { height: 0.62em; border-radius: 0.2em; background: var(--up); transform-origin: left; transform: scaleX(var(--share)); transition: transform 1.2s cubic-bezier(0.2, 0.8, 0.3, 1); }
.bars b { text-align: right; font-weight: 500; }

.strip { display: flex; align-items: stretch; border-top: 1px solid var(--line); height: 2.5em; font-size: var(--size); background: color-mix(in srgb, var(--panel) 82%, #000); position: relative; z-index: 2; }
.ticker { position: relative; flex: 1; min-width: 0; overflow: hidden; }
.ticker div { position: absolute; left: 0; top: 0; height: 100%; display: flex; align-items: center; gap: 0.6em; white-space: nowrap; will-change: transform; }
.ticker b { font-weight: 600; }
.ticker b:empty { display: none; }
.ticker span { color: var(--tone); }
:host(.still) .ticker div { left: 1.25em; }
.strip button { padding: 0 1.1em; border-left: 1px solid var(--line); color: var(--muted); white-space: nowrap; transition: color 0.2s, background-color 0.2s; }
.strip button:hover, .strip button[aria-expanded='true'] { color: var(--ink); background: color-mix(in srgb, var(--ink) 9%, transparent); }
.strip button:focus-visible { outline-offset: -3px; }

.details {
  position: absolute; z-index: 3; top: 0.9em; right: 0.9em; bottom: 0.9em; width: min(25em, calc(100% - 1.8em)); font-size: calc(var(--size) * 1.02);
  display: flex; flex-direction: column; border-radius: 0.9em; overflow: hidden; cursor: default;
  background: var(--panel); box-shadow: 0 1em 3em rgb(0 8 20 / 0.4); animation: arrive 0.35s cubic-bezier(0.2, 0.9, 0.3, 1);
}
@keyframes arrive { from { opacity: 0; transform: translateX(1.5em); } }
.details header { position: relative; padding: 1em 1.2em 0.8em; border-bottom: 1px solid var(--line); }
h2 { font-size: 1.2em; font-weight: 650; }
.details header p, .empty { font-size: 0.9em; color: var(--muted); }
.empty { padding: 1.4em 1.2em; }
.finished { margin-top: auto; padding: 0.8em 1.2em 1em; border-top: 1px solid var(--line); font-size: 0.9em; color: var(--muted); }
.close { position: absolute; top: 0.55em; right: 0.6em; width: 1.7em; height: 1.7em; border-radius: 50%; font-size: 1.25em; line-height: 1; color: var(--muted); }
.close:hover { color: var(--ink); background: color-mix(in srgb, var(--ink) 10%, transparent); }
.details > ul { overflow-y: auto; padding: 0.4em; overscroll-behavior: contain; }
.details > ul > li { border-radius: 0.6em; }
.details > ul > li > button { display: grid; grid-template-columns: 1fr auto; gap: 0 0.8em; align-items: baseline; width: 100%; padding: 0.55em 0.8em; text-align: left; border-radius: 0.6em; }
.details > ul > li > button:hover { background: color-mix(in srgb, var(--ink) 7%, transparent); }
.details > ul > li > button:focus-visible { outline-offset: -2px; }
.details button b { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.details button span { font-size: 0.88em; color: var(--tone); white-space: nowrap; }
.details .bar { grid-column: 1 / -1; height: 3px; margin-top: 0.42em; border-radius: 2px; background: linear-gradient(90deg, var(--tone) calc(var(--progress) * 100%), var(--line) 0); }
.details li > div { padding: 0.1em 0.8em 0.9em; font-size: 0.94em; display: grid; gap: 0.6em; }
.details li ul { display: grid; gap: 0.3em; }
.details li ul li { display: grid; grid-template-columns: auto auto 1fr; gap: 0.55em; align-items: baseline; }
.details li ul u { width: 0.62em; height: 0.62em; border-radius: 50%; }
.details small { font-size: 0.9em; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.asleep { opacity: 0.6; }
dl { display: grid; gap: 0.2em; }
dl div { display: flex; justify-content: space-between; gap: 1em; }
dt { color: var(--muted); }
dd { font-variant-numeric: tabular-nums; }
.details a { color: var(--glow); justify-self: start; }

.said { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

@container (max-width: 760px) {
  .figures > .figure { flex: 1 1 7.2em; padding: 0.55em 0.3em 0.55em 0.9em; }
  .figures > .bars { flex-basis: 100%; padding: 0.55em 0.9em; }
  .figure strong { font-size: 1.7em; }
  .figure .chart, .figure em { display: none; }
}
@container (max-width: 760px) and (max-height: 620px) {
  .figures > .bars { display: none; }
}
`;
