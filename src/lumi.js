// Lumi, the firefly companion, drawn as inline SVG. The face and glow follow the day's tone.
const FACES = {
  veryBad: '<circle cx="42" cy="44" r="3"/><circle cx="58" cy="44" r="3"/><path d="M36 37 l8 2 M64 37 l-8 2" stroke="#3a2b45" stroke-width="2" stroke-linecap="round"/><path d="M44 54 q3 -3 6 0 q3 3 6 0" fill="none" stroke="#3a2b45" stroke-width="2" stroke-linecap="round"/>',
  bad: '<circle cx="42" cy="45" r="3"/><circle cx="58" cy="45" r="3"/><path d="M44 54 q3 -3 6 0 q3 3 6 0" fill="none" stroke="#3a2b45" stroke-width="2" stroke-linecap="round"/>',
  mixed: '<path d="M37 45 q5 4 10 0 M53 45 q5 4 10 0" fill="none" stroke="#3a2b45" stroke-width="2.2" stroke-linecap="round"/><path d="M46 53 q4 3 8 0" fill="none" stroke="#3a2b45" stroke-width="2" stroke-linecap="round"/>',
  good: '<path d="M37 46 q5 -5 10 0 M53 46 q5 -5 10 0" fill="none" stroke="#3a2b45" stroke-width="2.2" stroke-linecap="round"/><path d="M44 52 q6 8 12 0 z" fill="#c9605f"/><circle cx="36" cy="51" r="3" fill="#f2a3a0" opacity=".7"/><circle cx="64" cy="51" r="3" fill="#f2a3a0" opacity=".7"/>',
};
const SPARKS = '<path d="M14 22 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z M86 18 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5z" fill="#ffd66b"/>';

export function lumiSvg(tone = 'mixed') {
  const dim = tone === 'bad' || tone === 'veryBad';
  const glow = dim ? 0.45 : 1;
  return `<svg viewBox="0 0 100 110" role="img" aria-label="Lumi the firefly">
  <defs><radialGradient id="lg"><stop offset="0" stop-color="#fff4b8"/><stop offset=".6" stop-color="#ffd66b"/><stop offset="1" stop-color="#ffd66b" stop-opacity="0"/></radialGradient></defs>
  <ellipse cx="50" cy="104" rx="26" ry="3" fill="#ffd66b" opacity="${0.35 * glow}"/>
  <circle cx="50" cy="80" r="30" fill="url(#lg)" opacity="${0.5 * glow}"/>
  <ellipse cx="25" cy="70" rx="15" ry="20" transform="rotate(-25 25 70)" fill="#a9a3e0" opacity=".75"/>
  <ellipse cx="75" cy="70" rx="15" ry="20" transform="rotate(25 75 70)" fill="#a9a3e0" opacity=".75"/>
  <circle cx="50" cy="80" r="17" fill="#3a2b45"/>
  <circle cx="50" cy="83" r="13" fill="${dim ? '#e0b56a' : '#ffe58a'}"/>
  <path d="M42 26 q-6 -10 -10 -14 M58 26 q6 -10 10 -14" fill="none" stroke="#3a2b45" stroke-width="2.5" stroke-linecap="round"/>
  <circle cx="32" cy="12" r="4" fill="#ffd66b" opacity="${glow}"/><circle cx="68" cy="12" r="4" fill="#ffd66b" opacity="${glow}"/>
  <circle cx="50" cy="46" r="23" fill="#3a2b45"/>
  <ellipse cx="50" cy="49" rx="18" ry="15" fill="#f4dfc0"/>
  <g fill="#3a2b45">${FACES[tone] || FACES.mixed}</g>
  ${tone === 'good' ? SPARKS : ''}
</svg>`;
}
