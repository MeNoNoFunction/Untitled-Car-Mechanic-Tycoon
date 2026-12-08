/* Procedural garage backdrop. Detail increases with the garage tier so expansion is visible. */
(function (G) {
  'use strict';
  const S = {};
  const bar = (x, y, w) => `<g class="tube"><rect x="${x}" y="${y}" width="${w}" height="6" rx="3" fill="#f4fbff"/><rect x="${x - 6}" y="${y - 4}" width="${w + 12}" height="14" rx="7" fill="url(#tubeGlow)" opacity=".7"/></g>`;
  const tools = (x, y) => { let o = `<rect x="${x}" y="${y}" width="190" height="120" rx="4" fill="#2a303b" stroke="#3a4250"/>`; for (let i = 0; i < 9; i++) o += `<circle cx="${x + 14 + (i % 3) * 14}" cy="${y + 12 + Math.floor(i / 3) * 14}" r="1.4" fill="#444c5b"/>`; o += `<path d="M${x + 20} ${y + 24} l0 40 M${x + 20} ${y + 24} l8 0" stroke="#b9c2cf" stroke-width="3" fill="none"/><path d="M${x + 50} ${y + 20} l0 50" stroke="#e4572e" stroke-width="5"/><circle cx="${x + 80}" cy="${y + 34}" r="12" fill="none" stroke="#b9c2cf" stroke-width="3"/><path d="M${x + 80} ${y + 46} l0 26" stroke="#b9c2cf" stroke-width="3"/><path d="M${x + 112} ${y + 22} l16 0 l0 18 l-16 0z M${x + 120} ${y + 40} l0 34" stroke="#ffb703" stroke-width="3" fill="none"/><path d="M${x + 146} ${y + 20} l0 54 M${x + 138} ${y + 20} l16 0" stroke="#b9c2cf" stroke-width="4"/><path d="M${x + 168} ${y + 22} l0 48" stroke="#4cc9f0" stroke-width="4"/>`; return o; };
  S.svg = (tier) => {
    const t = tier; let o = `<svg class="scene-svg" viewBox="0 0 1200 560" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs>
      <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t >= 3 ? '#262b36' : '#2a2f3a'}"/><stop offset="1" stop-color="#1a1e27"/></linearGradient>
      <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b303a"/><stop offset="1" stop-color="#14171d"/></linearGradient>
      <radialGradient id="tubeGlow"><stop offset="0" stop-color="#cfeaff" stop-opacity=".75"/><stop offset="1" stop-color="#cfeaff" stop-opacity="0"/></radialGradient>
      <radialGradient id="spot" cx=".5" cy="0" r=".9"><stop offset="0" stop-color="#bfe3ff" stop-opacity=".28"/><stop offset="1" stop-color="#bfe3ff" stop-opacity="0"/></radialGradient>
      <linearGradient id="win" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc4ff"/><stop offset="1" stop-color="#ffd8a8"/></linearGradient>
      <pattern id="brick" width="46" height="22" patternUnits="userSpaceOnUse"><rect width="46" height="22" fill="#3a2f2f"/><path d="M0 11h46M23 0v11M0 11v11M46 11v11" stroke="#2b2222" stroke-width="2"/></pattern></defs>`;
    o += `<rect width="1200" height="560" fill="url(#wall)"/>`;
    if (t >= 3) o += `<rect x="0" y="40" width="1200" height="290" fill="url(#brick)" opacity=".28"/>`;
    o += `<path d="M0 330h1200" stroke="#3a4250" stroke-width="3"/><rect y="330" width="1200" height="230" fill="url(#floor)"/>`;
    for (let i = -4; i < 14; i++) o += `<path d="M${600 + (i - 5) * 40} 330 L${600 + (i - 5) * 220} 560" stroke="rgba(255,255,255,.035)" stroke-width="2"/>`;
    o += `<path d="M0 410h1200M0 480h1200" stroke="rgba(255,255,255,.04)" stroke-width="2"/>`;
    // ceiling lights
    const nL = [2, 3, 3, 4, 5, 6][t]; for (let i = 0; i < nL; i++) o += bar(600 - (nL - 1) * 95 + i * 190 - 55, 26, 110);
    o += `<ellipse cx="600" cy="360" rx="520" ry="90" fill="url(#spot)"/>`;
    // roller door window (left)
    o += `<rect x="44" y="70" width="170" height="190" rx="4" fill="#161a22" stroke="#394152" stroke-width="3"/><rect x="52" y="78" width="154" height="174" fill="url(#win)" opacity=".85"/>`;
    for (let i = 0; i < 5; i++) o += `<path d="M52 ${78 + i * 35}h154" stroke="rgba(20,24,32,.55)" stroke-width="3"/>`;
    if (t >= 5) o += `<path d="M52 230 Q130 190 206 236 L206 252 L52 252Z" fill="#2b3340"/><path d="M52 244h154" stroke="#fff" stroke-width="2" stroke-dasharray="14 10" opacity=".6"/>`;
    // pegboard tools (right)
    o += tools(930, 80);
    // workbench
    o += `<rect x="900" y="250" width="260" height="14" fill="#47505f"/><rect x="908" y="264" width="10" height="70" fill="#2f3541"/><rect x="1140" y="264" width="10" height="70" fill="#2f3541"/><rect x="930" y="232" width="50" height="18" rx="2" fill="#e4572e"/><circle cx="1050" cy="242" r="8" fill="#b9c2cf"/><rect x="1080" y="226" width="22" height="24" fill="#ffb703"/>`;
    // tire stack & oil drum
    o += `<g><ellipse cx="270" cy="322" rx="38" ry="9" fill="#0d0e11"/><rect x="232" y="292" width="76" height="30" rx="6" fill="#16181d"/><rect x="236" y="266" width="68" height="28" rx="6" fill="#1a1c22"/><rect x="240" y="240" width="60" height="28" rx="6" fill="#16181d"/><rect x="332" y="262" width="46" height="62" rx="4" fill="#2457a6"/><path d="M332 280h46M332 300h46" stroke="#1b3f78" stroke-width="3"/></g>`;
    // tier 1+: tool chest + shelves
    if (t >= 1) o += `<rect x="740" y="236" width="120" height="96" rx="4" fill="#b3222d"/>${[0, 1, 2, 3].map(i => `<rect x="748" y="${244 + i * 21}" width="104" height="16" rx="2" fill="#8c1a23"/><rect x="796" y="${250 + i * 21}" width="8" height="4" fill="#d9dde3"/>`).join('')}<rect x="236" y="150" width="120" height="6" fill="#47505f"/><rect x="250" y="122" width="14" height="28" fill="#e4572e"/><rect x="274" y="128" width="12" height="22" fill="#4cc9f0"/><rect x="300" y="120" width="16" height="30" fill="#ffb703"/>`;
    // tier 2+: neon + posters + second lift
    if (t >= 2) {
      o += `<g class="neon"><rect x="470" y="64" width="260" height="56" rx="10" fill="rgba(10,12,16,.7)" stroke="#ff2e93" stroke-width="3"/><text x="600" y="104" text-anchor="middle" font-family="Bahnschrift,Segoe UI,sans-serif" font-weight="700" font-size="34" letter-spacing="8" fill="#ff7cc0" stroke="#ff2e93" stroke-width="1">GARAGE</text></g>`;
      o += `<rect x="372" y="120" width="60" height="84" fill="#1d2430" stroke="#4cc9f0" stroke-width="2"/><path d="M380 190 q22 -34 44 0" fill="none" stroke="#4cc9f0" stroke-width="3"/><rect x="770" y="110" width="76" height="60" fill="#1d2430" stroke="#ffb703" stroke-width="2"/><path d="M780 156 l20 -26 l14 14 l20 -22 l8 34z" fill="#ffb703" opacity=".8"/>`;
      o += `<g opacity=".55"><rect x="140" y="300" width="14" height="40" fill="#3a4250"/><rect x="250" y="300" width="14" height="40" fill="#3a4250"/></g>`;
    }
    // tier 3+: showroom stripes & banner
    if (t >= 3) o += `<path d="M0 346h1200" stroke="#4cc9f0" stroke-width="2" opacity=".35"/><rect x="560" y="140" width="80" height="150" fill="#1c212b" stroke="#394152"/><text x="600" y="180" text-anchor="middle" font-family="Bahnschrift,sans-serif" font-size="14" fill="#9aa4b2" letter-spacing="2">SHOWROOM</text>`;
    // tier 4+: glass partition + flags
    if (t >= 4) { o += `<rect x="1010" y="110" width="170" height="220" fill="rgba(120,190,255,.07)" stroke="rgba(160,210,255,.35)" stroke-width="2"/>`; for (let i = 0; i < 6; i++) o += `<path d="M${1010 + i * 34} 110v220" stroke="rgba(160,210,255,.2)"/>`; o += `<path d="M300 56 l0 54 M300 58 l40 10 l-40 14z" stroke="#e11d2e" stroke-width="3" fill="#e11d2e"/>`; }
    // tier 5: trophies + LED strip
    if (t >= 5) { o += `<rect x="40" y="20" width="1120" height="4" fill="#ff2e93" opacity=".8"/><rect x="40" y="330" width="1120" height="3" fill="#4cc9f0" opacity=".8"/>`; for (let i = 0; i < 5; i++) o += `<path d="M${1030 + i * 28} 120 h14 v16 q0 8 -7 8 q-7 0 -7 -8z M${1037 + i * 28} 144 v10" stroke="#ffd24a" stroke-width="3" fill="#ffd24a"/>`; }
    // lift posts (always)
    o += `<g class="lift-posts"><rect x="290" y="250" width="14" height="86" fill="#707a89"/><rect x="896" y="250" width="0" height="0"/></g>`;
    o += `</svg>`; return o;
  };
  G.Scene = S;
})(window.G);
