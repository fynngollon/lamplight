// Lumi, the firefly companion. Usage:
//   import { mountLumi } from './lumi.js';
//   const lumi = mountLumi(element, { mood: 'calm' });
//   lumi.setMood('happy');  lumi.flutter();
// Set still: true to turn off all motion. prefers-reduced-motion is respected.

export const MOODS = ['calm', 'happy', 'proud', 'concerned', 'comforting'];

const CSS = `
.lumi{display:block;width:100%;height:auto;overflow:visible;
  --up:32deg;--low:62deg;--size:1;--drop:0px;--flap:7deg;--beat:6s;--float:6px;--glow:.6;
  --b1:#fff6a4;--b2:#ffe26c;--b3:#f3ab4b}
.lumi[data-mood=happy]{--up:-38deg;--low:14deg;--size:1.2;--drop:-12px;--flap:13deg;--beat:3.4s;--float:10px;--glow:.85;--b1:#fffbc4;--b2:#ffe873;--b3:#f9b850}
.lumi[data-mood=proud]{--up:-20deg;--low:34deg;--size:1.12;--drop:-8px;--flap:6deg;--beat:5s;--glow:1;--b1:#fffde0;--b2:#fff08a;--b3:#ffc65c}
.lumi[data-mood=concerned]{--up:48deg;--low:70deg;--size:.88;--drop:14px;--flap:3deg;--beat:8s;--float:3px;--glow:.24;--b1:#f3bd72;--b2:#e3a058;--b3:#b9753f}
.lumi[data-mood=comforting]{--up:56deg;--low:78deg;--drop:6px;--flap:3deg;--beat:7s;--float:4px;--glow:.5;--b1:#ffe3a0;--b2:#fbc566;--b3:#dd9145}
.lumi .pose{transform:translateY(var(--drop));transition:transform .7s cubic-bezier(.3,1.3,.5,1)}
.lumi .up,.lumi .low{transition:transform .7s cubic-bezier(.3,1.3,.5,1)}
.lumi .up{transform:rotate(var(--up)) scale(var(--size))}
.lumi .low{transform:rotate(var(--low)) scale(var(--size))}
.lumi .s1{stop-color:var(--b1)}.lumi .s2{stop-color:var(--b2)}.lumi .s3{stop-color:var(--b3)}
.lumi stop{transition:stop-color .7s}
.lumi .glow{opacity:var(--glow);transition:opacity .7s}
.lumi .face,.lumi .spark{opacity:0;transition:opacity .22s}
.lumi[data-mood=calm] .f-calm,.lumi[data-mood=happy] .f-happy,.lumi[data-mood=proud] .f-proud,
.lumi[data-mood=concerned] .f-concerned,.lumi[data-mood=comforting] .f-comforting,
.lumi[data-mood=proud] .spark{opacity:1}
.lumi .floaty{animation:lumi-float 5s ease-in-out infinite}
.lumi .flap{animation:lumi-flap var(--beat) ease-in-out infinite}
.lumi .pulse{transform-origin:240px 350px;animation:lumi-pulse 5s ease-in-out infinite}
.lumi .blink{transform-box:fill-box;transform-origin:center;animation:lumi-blink 5.5s infinite}
.lumi.burst .flap{animation:lumi-burst .2s ease-in-out 5}
.lumi.still *{animation:none!important;transition:none!important}
@keyframes lumi-float{50%{transform:translateY(calc(var(--float)*-1))}}
@keyframes lumi-pulse{50%{transform:scale(1.07)}}
@keyframes lumi-flap{0%,64%,100%{transform:rotate(0)}32%{transform:rotate(calc(var(--flap)*-.4))}
  69%,79%,89%{transform:rotate(calc(var(--flap)*-1))}74%,84%{transform:rotate(calc(var(--flap)*.5))}}
@keyframes lumi-burst{50%{transform:rotate(-15deg)}}
@keyframes lumi-blink{0%,94%,100%{transform:scaleY(1)}97%{transform:scaleY(.08)}}
@media(prefers-reduced-motion:reduce){.lumi *{animation:none!important;transition:none!important}}
`;

const INK = '#432c40';
const line = (d, w = 6) =>
  `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const pair = (fn) => fn(-1) + fn(1);
const cheeks = (o) =>
  pair((s) => `<ellipse cx="${240 + s * 69}" cy="243" rx="17" ry="13" fill="#f58f7c" opacity="${o}"/>`);
const eye = (x, y, rx, ry) =>
  `<g class="blink"><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${INK}"/>` +
  `<circle cx="${x - rx * 0.25}" cy="${y - ry * 0.38}" r="${rx * 0.36}" fill="#fff"/>` +
  `<circle cx="${x + rx * 0.35}" cy="${y + ry * 0.4}" r="${rx * 0.17}" fill="#fff" opacity=".7"/></g>`;

const FACES = {
  calm:
    cheeks(0.22) +
    pair((s) => line(`M${240 + s * 51 - 21} 218q21 20 42 0`, 6.5)) +
    line('M226 240q14 13 28 0', 5),
  happy:
    cheeks(0.7) +
    pair((s) => line(`M${240 + s * 50 - 19} 222q19 -27 38 0`, 6.5)) +
    `<path d="M217 233q23 -5 46 0q-1 31 -23 31t-23 -31z" fill="#7c3040"/>` +
    `<path d="M225 253q15 -11 30 0q-5 11 -15 11t-15 -11z" fill="#f28a78"/>`,
  proud:
    cheeks(0.5) +
    pair((s) => eye(240 + s * 48, 215, 14, 17)) +
    pair((s) => line(`M${240 + s * 48 - 13} 187q13 -8 26 0`, 4.5)) +
    line('M214 239q26 23 52 0', 5.5),
  concerned:
    cheeks(0.2) +
    pair((s) => eye(240 + s * 48, 222, 15, 18)) +
    pair((s) => line(`M${240 + s * 34} 187q${s * 13} 2 ${s * 25} 12`, 5)) +
    line('M229 251q11 -8 22 0', 5),
  comforting:
    cheeks(0.5) +
    pair((s) => eye(240 + s * 48, 219, 14, 16)) +
    pair((s) => line(`M${240 + s * 35} 189q${s * 13} -3 ${s * 26} 5`, 4.5)) +
    line('M219 242q21 18 42 0', 5.5)
};

const wing = (id) => `
  <g class="low"><g class="flap"><path d="M0 0C14 -26 56 -36 80 -20C100 -4 88 26 62 29C36 32 12 20 0 0z" fill="url(#${id}w)"/>
  <path d="M14 0Q42 -4 68 0" stroke="#d9d2f2" stroke-width="2.5" opacity=".5" fill="none" stroke-linecap="round"/></g></g>
  <g class="up"><g class="flap"><path d="M0 0C24 -42 84 -64 128 -47C164 -31 160 22 122 38C80 54 26 34 0 0z" fill="url(#${id}w)"/>
  <path d="M22 0Q72 -10 122 -8M62 -6.1Q86 -22 108 -28M74 -7.1Q94 8 108 20" stroke="#d9d2f2" stroke-width="2.8" opacity=".55" fill="none" stroke-linecap="round"/></g></g>`;

let count = 0;

export function lumiSvg(mood = 'calm', { still = false } = {}) {
  if (!MOODS.includes(mood)) mood = 'calm';
  const id = `lumi${++count}-`;
  return `<svg class="lumi${still ? ' still' : ''}" data-mood="${mood}" viewBox="0 0 480 480" role="img" aria-label="Lumi, ${mood}">
<defs>
  <radialGradient id="${id}g"><stop offset="0" stop-color="#ffc765" stop-opacity=".9"/><stop offset=".4" stop-color="#f9ae58" stop-opacity=".45"/><stop offset=".72" stop-color="#f5a552" stop-opacity=".1"/><stop offset="1" stop-color="#f5a552" stop-opacity="0"/></radialGradient>
  <radialGradient id="${id}l"><stop offset="0" stop-color="#ffe6a0"/><stop offset=".6" stop-color="#ffc268" stop-opacity=".8"/><stop offset="1" stop-color="#ffb055" stop-opacity="0"/></radialGradient>
  <radialGradient id="${id}b" cx=".5" cy=".45" r=".6"><stop class="s1" offset="0"/><stop class="s2" offset=".62"/><stop class="s3" offset="1"/></radialGradient>
  <radialGradient id="${id}h" cx=".42" cy=".2" r=".9"><stop offset="0" stop-color="#7d5a78"/><stop offset=".55" stop-color="#5a3f5e"/><stop offset="1" stop-color="#452f4b"/></radialGradient>
  <linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b3350"/><stop offset="1" stop-color="#a06a50"/></linearGradient>
  <linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0cdb4"/><stop offset="1" stop-color="#ffdfae"/></linearGradient>
  <linearGradient id="${id}w" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a6c9c"/><stop offset=".55" stop-color="#a096c8"/><stop offset="1" stop-color="#bdb2e0"/></linearGradient>
</defs>
<g class="glow"><ellipse cx="240" cy="458" rx="165" ry="22" fill="url(#${id}g)"/><ellipse cx="240" cy="458" rx="125" ry="7" fill="url(#${id}l)"/></g>
<g class="pose"><g class="floaty">
  <g class="glow"><circle class="pulse" cx="240" cy="350" r="215" fill="url(#${id}g)"/></g>
  <g transform="translate(306 322)">${wing(id)}</g>
  <g transform="translate(174 322) scale(-1 1)">${wing(id)}</g>
  <ellipse cx="240" cy="340" rx="87" ry="84" fill="url(#${id}t)"/>
  <ellipse cx="240" cy="361" rx="65" ry="56" fill="url(#${id}b)"/>
  ${pair((s) => `<path d="M${240 + s * 19} 122C${240 + s * 24} 88 ${240 + s * 44} 62 ${240 + s * 74} 54" fill="none" stroke="#6e4c66" stroke-width="7" stroke-linecap="round"/><g class="glow"><circle cx="${240 + s * 78}" cy="52" r="34" fill="url(#${id}g)"/></g><circle cx="${240 + s * 78}" cy="52" r="15" fill="#ffe19a"/>`)}
  <ellipse cx="240" cy="226" rx="117" ry="113" fill="url(#${id}h)"/>
  <path d="M240 149C299 149 338 181 338 228C338 281 296 313 240 313C184 313 142 281 142 228C142 181 181 149 240 149z" fill="url(#${id}f)"/>
  <g transform="translate(0 7)">${MOODS.map((m) => `<g class="face f-${m}">${FACES[m]}</g>`).join('')}</g>
  <g class="spark" fill="#ffd27a"><path d="M68 92q4 24 22 28q-18 4 -22 28q-4 -24 -22 -28q18 -4 22 -28z"/><path d="M414 112q3 18 17 21q-14 3 -17 21q-3 -18 -17 -21q14 -3 17 -21z"/></g>
</g></g></svg>`;
}

export function mountLumi(el, { mood = 'calm', still = false } = {}) {
  if (!document.getElementById('lumi-css')) {
    const style = document.createElement('style');
    style.id = 'lumi-css';
    style.textContent = CSS;
    document.head.append(style);
  }
  el.innerHTML = lumiSvg(mood, { still });
  const svg = el.firstElementChild;
  let timer;
  return {
    svg,
    setMood(next) {
      if (!MOODS.includes(next)) return;
      svg.dataset.mood = next;
      svg.setAttribute('aria-label', `Lumi, ${next}`);
    },
    setStill(value) {
      svg.classList.toggle('still', value);
    },
    flutter() {
      clearTimeout(timer);
      svg.classList.remove('burst');
      void svg.getBoundingClientRect();
      svg.classList.add('burst');
      timer = setTimeout(() => svg.classList.remove('burst'), 1000);
    }
  };
}
