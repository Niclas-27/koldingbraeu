/* Koldingbräu – Nasenspiel: gezeichnete Gegenstände (Duftfläschchen, Kronkorken). Die Mitspieler zeichnet lib/dolden.js. */
"use strict";
const Nasen = (() => {
  const FARBEN = ["#e59a3a","#94c26f","#b9c7cf","#e8c35a","#d98f7a","#c9b79a","#9fb7e0","#cfa3c4"];   // Kronkorken-Regen
  const TINTE = "#1f1a14";
  const zack = Array.from({length: 42}, (_, i) => { const r = i % 2 ? 25.5 : 30, a = i * Math.PI / 21;
    return (31 + r * Math.cos(a)).toFixed(1) + "," + (31 + r * Math.sin(a)).toFixed(1); }).join(" ");
  const flasche = b => `<svg class="duftflasche" viewBox="0 0 44 66" aria-hidden="true" focusable="false"><rect class="df-kappe" x="13" y="1" width="18" height="13" rx="3"/><path fill="#d6cdb8" d="M16 14h12v7q11 4 11 15v22q0 6-6 6H11q-6 0-6-6V36q0-11 11-15Z"/><path fill="#e59a3a" d="M5 44q8-4 17 0t17 0v14q0 6-6 6H11q-6 0-6-6Z"/><rect x="10" y="33" width="24" height="22" rx="3" fill="#fbfbf8"/><text x="22" y="50" text-anchor="middle" fill="${TINTE}">${b}</text></svg>`;
  const korken = (text = "", f = "#e59a3a") => `<svg class="korken" viewBox="0 0 62 62" aria-hidden="true" focusable="false"><polygon points="${zack}" fill="${f}"/><circle cx="31" cy="31" r="20" fill="none" stroke="${TINTE}" stroke-opacity=".3" stroke-width="2"/><text x="31" y="40" text-anchor="middle" fill="${TINTE}">${text}</text></svg>`;
  return {FARBEN, flasche, korken};
})();
