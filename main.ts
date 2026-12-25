// BotArena — make.fun entry builder (Node 22+, no dependencies).
//
// Run:  node main.ts                 -> writes to /output
//       OUTPUT_DIR=./out node main.ts -> writes to ./out (override for local tests)
//       node main.ts ./out            -> same, via argument
//
// It writes:
//   <output>/game/index.html   (copied from this repo's game/)
//   <output>/screenshots/*.png (4 screenshots, 1280x480, drawn programmatically)
//   <output>/dossier.json      (machine-readable summary of the entry)
//
// The screenshots are rendered with a tiny built-in 5x7 bitmap font and a
// hand-rolled PNG encoder (node:zlib only). Duel data comes from the exact
// engine embedded in game/index.html (extracted between the ENGINE markers),
// so the seed/hash shown in the screenshots match what the app shows.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const here = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.OUTPUT_DIR || process.argv[2] || "/output");

/* ------------------------------------------------------------------ */
/* Locate + load the app and its engine                                */
/* ------------------------------------------------------------------ */
const htmlCandidates = [join(here, "game", "index.html"), join(process.cwd(), "game", "index.html")];
const htmlPath = htmlCandidates.find((p) => existsSync(p));
if (!htmlPath) {
  console.error("Cannot find game/index.html next to main.ts or in the working directory.");
  process.exit(1);
}
const html = readFileSync(htmlPath, "utf8");
const engineMatch = html.match(/\/\*ENGINE_START\*\/([\s\S]*?)\/\*ENGINE_END\*\//);
if (!engineMatch) {
  console.error("Engine markers not found in game/index.html.");
  process.exit(1);
}
const BotArena = new Function(engineMatch[1] + "\nreturn BotArena;")();

/* ------------------------------------------------------------------ */
/* Tiny 5x7 bitmap font (uppercase; text is uppercased before drawing) */
/* ------------------------------------------------------------------ */
const FONT = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".####", "#....", "#....", "#.###", "#...#", "#...#", ".###."],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
  J: ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  X: ["#...#", ".#.#.", "..#..", "..#..", "..#..", ".#.#.", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#..##", "#.#.#", "##..#", "#...#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", "#####"],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["#####", "...#.", "..#..", "...#.", "....#", "#...#", ".###."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": ["..#..", ".#...", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "..#..", "..#..", "..#..", "..#.."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "...#.", "..#.."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
  "-": [".....", ".....", ".....", "#####", ".....", ".....", "....."],
  ".": [".....", ".....", ".....", ".....", ".....", ".##..", ".##.."],
  ":": [".....", ".##..", ".##..", ".....", ".##..", ".##..", "....."],
  "/": ["....#", "....#", "...#.", "..#..", ".#...", "#....", "#...."],
  "#": [".#.#.", ".#.#.", "#####", ".#.#.", "#####", ".#.#.", ".#.#."],
  "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
  "(": ["...#.", "..#..", ".#...", ".#...", ".#...", "..#..", "...#."],
  ")": [".#...", "..#..", "...#.", "...#.", "...#.", "..#..", ".#..."],
  ",": [".....", ".....", ".....", ".....", ".##..", ".##..", ".#..."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
  "=": [".....", ".....", "#####", ".....", "#####", ".....", "....."],
  ">": ["#....", ".#...", "..#..", "...#.", "..#..", ".#...", "#...."],
  "<": ["....#", "...#.", "..#..", ".#...", "..#..", "...#.", "....#"],
  "'": ["..#..", "..#..", ".#...", ".....", ".....", ".....", "....."],
  "%": ["##..#", "##.#.", "....#", "...#.", "..#..", ".#.##", "#..##"],
  "_": [".....", ".....", ".....", ".....", ".....", ".....", "#####"],
  "*": [".....", "#.#.#", ".###.", "#####", ".###.", "#.#.#", "....."],
  "|": ["..#..", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
};
const FALLBACK = ["#####", "#...#", "#...#", "#...#", "#...#", "#...#", "#####"];

/* ------------------------------------------------------------------ */
/* Minimal RGBA canvas + PNG encoder                                   */
/* ------------------------------------------------------------------ */
const W = 1280, H = 480;
const COL = {
  bg: [11, 16, 32], panel: [21, 30, 58], panel2: [26, 37, 71], line: [42, 55, 99],
  text: [238, 242, 255], muted: [154, 167, 207], accent: [255, 176, 46],
  accent2: [55, 213, 242], good: [61, 220, 151], bad: [255, 107, 122], dark: [13, 20, 48],
};

class Canvas {
  constructor() { this.px = new Uint8Array(W * H * 4); this.fillRect(0, 0, W, H, COL.bg); }
  fillRect(x, y, w, h, c) {
    const x0 = Math.max(0, x | 0), y0 = Math.max(0, y | 0);
    const x1 = Math.min(W, (x + w) | 0), y1 = Math.min(H, (y + h) | 0);
    for (let yy = y0; yy < y1; yy++) {
      let i = (yy * W + x0) * 4;
      for (let xx = x0; xx < x1; xx++) {
        this.px[i] = c[0]; this.px[i + 1] = c[1]; this.px[i + 2] = c[2]; this.px[i + 3] = 255;
        i += 4;
      }
    }
  }
  panel(x, y, w, h, border) {
    this.fillRect(x, y, w, h, COL.panel);
    this.fillRect(x, y, w, 2, border || COL.line);
    this.fillRect(x, y + h - 2, w, 2, border || COL.line);
    this.fillRect(x, y, 2, h, border || COL.line);
    this.fillRect(x + w - 2, y, 2, h, border || COL.line);
  }
  bar(x, y, w, h, frac, c) {
    this.fillRect(x, y, w, h, COL.dark);
    this.fillRect(x, y, Math.round(w * Math.max(0, Math.min(1, frac))), h, c);
  }
  textWidth(str, scale) { return str.length * 6 * scale - scale; }
  text(str, x, y, scale, c) {
    const s = String(str).toUpperCase().replace(/[\u2014\u2013]/g, "-").replace(/\u00b7/g, "-");
    let cx = x;
    for (const ch of s) {
      const glyph = FONT[ch] || FALLBACK;
      for (let row = 0; row < 7; row++)
        for (let col = 0; col < 5; col++)
          if (glyph[row][col] === "#") this.fillRect(cx + col * scale, y + row * scale, scale, scale, c);
      cx += 6 * scale;
    }
    return cx;
  }
  textRight(str, xRight, y, scale, c) { return this.text(str, xRight - this.textWidth(str, scale), y, scale, c); }
  textCenter(str, cx, y, scale, c) { return this.text(str, cx - this.textWidth(str, scale) / 2, y, scale, c); }
  wrapped(str, x, y, scale, c, maxChars, lineGap) {
    const words = String(str).toUpperCase().split(/\s+/);
    let line = "", yy = y;
    for (const word of words) {
      if ((line + " " + word).trim().length > maxChars && line) {
        this.text(line, x, yy, scale, c); yy += 7 * scale + (lineGap || 8); line = word;
      } else line = (line + " " + word).trim();
    }
    if (line) { this.text(line, x, yy, scale, c); yy += 7 * scale + (lineGap || 8); }
    return yy;
  }
  header(title, subtitle) {
    this.fillRect(0, 0, W, 74, COL.panel2);
    this.fillRect(0, 74, W, 3, COL.accent2);
    this.text("BOT", 28, 16, 5, COL.accent);
    this.text("ARENA", 28 + this.textWidth("BOT", 5) + 6, 16, 5, COL.accent2);
    this.text(title, 300, 10, 4, COL.text);
    if (subtitle) this.text(subtitle, 300, 48, 2, COL.muted);
  }
  toPng() {
    const raw = Buffer.alloc((W * 4 + 1) * H);
    for (let y = 0; y < H; y++) {
      raw[y * (W * 4 + 1)] = 0; // filter: none
      raw.set(this.px.subarray(y * W * 4, (y + 1) * W * 4), y * (W * 4 + 1) + 1);
    }
    const chunk = (type, data) => {
      const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
      const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
      const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body) >>> 0);
      return Buffer.concat([len, body, crc]);
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
    ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
    return Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk("IHDR", ihdr),
      chunk("IDAT", deflateSync(raw, { level: 9 })),
      chunk("IEND", Buffer.alloc(0)),
    ]);
  }
}
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return c ^ 0xffffffff;
}

/* ------------------------------------------------------------------ */
/* Screenshot scenes (real engine data)                                */
/* ------------------------------------------------------------------ */
function bidLabel(b) { return b === null || b === undefined ? "PASS" : String(b); }

function botPanel(cv, x, y, w, h, seat, name, entry, totalScore) {
  const seatColor = seat === 0 ? COL.accent2 : COL.accent;
  const isWinner = entry && entry.winnerSeat === seat;
  cv.panel(x, y, w, h, isWinner ? COL.good : seatColor);
  cv.text("SEAT " + (seat + 1) + (seat === 0 ? " - TIES" : ""), x + 20, y + 16, 2, seatColor);
  cv.text(name, x + 20, y + 38, 5, COL.text);
  const bid = entry ? entry.bids[seat] : null;
  cv.text(bid === null ? "PASS" : bid + " PTS", x + 20, y + 88, 6, isWinner ? COL.good : COL.text);
  if (entry) {
    const note = entry.valid[seat]
      ? "VALID BID - COST " + entry.cost
      : (bid === null ? "PASSED" : "INVALID: " + entry.invalidReasons[seat]);
    cv.wrapped(note, x + 20, y + 140, 2, entry.valid[seat] ? COL.good : COL.bad, 34, 6);
    if (isWinner) cv.text("WON +" + entry.profit, x + 20, y + 166, 3, COL.good);
    const cap = entry.capacityAfter[seat];
    cv.text("CAPACITY " + cap + " / 24", x + 20, y + h - 58, 2, COL.muted);
    cv.bar(x + 20, y + h - 38, w - 40, 14, cap / 24, seatColor);
    cv.textRight("TOTAL " + totalScore, x + w - 20, y + 16, 3, COL.text);
  }
}

function totalsAfter(log, idx) {
  const totals = { [log.bots[0]]: 0, [log.bots[1]]: 0 };
  const entries = BotArena.flattenEntries(log);
  for (let k = 0; k < idx; k++) if (entries[k].winnerBotId) totals[entries[k].winnerBotId] += entries[k].profit;
  return totals;
}

/* Pick a duel + step that shows a seat-priority tie, deterministically. */
function findShowcaseDuel() {
  for (let seed = 1000; seed < 4000; seed++) {
    const log = BotArena.runDuel("marge", "taktik", String(seed));
    const entries = BotArena.flattenEntries(log);
    for (let k = 8; k < 26; k++) {
      const e = entries[k];
      if (e.valid[0] && e.valid[1] && e.bids[0] === e.bids[1]) return { log, idx: k + 1 };
    }
  }
  return { log: BotArena.runDuel("sprint", "taktik", "424242"), idx: 17 };
}

function shotArena(log, idx) {
  const cv = new Canvas();
  const entry = BotArena.flattenEntries(log)[idx - 1];
  const legInfo = log.legs[entry.leg];
  const totals = totalsAfter(log, idx);
  cv.header("ARENA - LIVE DUEL", "SEALED BIDS - LOWEST VALID BID WINS - SEAT 1 WINS TIES");
  cv.text("SEED " + log.seed, 28, 82, 3, COL.accent);
  cv.textRight("HASH " + log.hash.toUpperCase(), W - 28, 82, 3, COL.accent2);
  botPanel(cv, 28, 122, 380, 300, 0, legInfo.seatNames[0], entry, totals[legInfo.seats[0]]);
  botPanel(cv, W - 408, 122, 380, 300, 1, legInfo.seatNames[1], entry, totals[legInfo.seats[1]]);
  cv.panel(440, 122, 400, 300, COL.line);
  cv.textCenter("LEG " + (entry.leg + 1) + " OF 2", 640, 142, 2, COL.muted);
  cv.textCenter("ORDER " + (entry.orderIndex + 1) + " / 30", 640, 166, 5, COL.text);
  cv.textCenter("SIZE " + entry.size + "  CEILING " + entry.ceiling, 640, 214, 3, COL.accent);
  cv.textCenter("COST " + entry.cost, 640, 246, 3, COL.accent);
  cv.wrapped(entry.reason, 466, 282, 2, COL.text, 30, 8);
  cv.bar(466, 376, 348, 10, idx / 60, COL.accent2);
  cv.textCenter(idx + " / 60 ORDERS REVEALED", 640, 396, 2, COL.muted);
  return cv;
}

function shotReplay(log, idx) {
  const cv = new Canvas();
  const entries = BotArena.flattenEntries(log);
  const entry = entries[idx - 1];
  const legInfo = log.legs[entry.leg];
  cv.header("REPLAY", "REBUILT FROM THE SEED ALONE - STEP THROUGH EVERY ORDER");
  cv.text("SEED " + log.seed, 28, 82, 3, COL.accent);
  cv.textRight("HASH " + log.hash.toUpperCase(), W - 28, 82, 3, COL.accent2);
  cv.panel(28, 122, 640, 330, COL.line);
  cv.text("LEG " + (entry.leg + 1) + " - ORDER " + (entry.orderIndex + 1) + " / 30", 52, 140, 3, COL.text);
  cv.text("SIZE " + entry.size + "  CEILING " + entry.ceiling + "  COST " + entry.cost, 52, 172, 3, COL.accent);
  let y = 214;
  for (let seat = 0; seat < 2; seat++) {
    const bid = entry.bids[seat];
    const line = legInfo.seatNames[seat] + " (SEAT " + (seat + 1) + ") BID " + bidLabel(bid) +
      (bid === null ? "" : entry.valid[seat] ? " - VALID" : " - INVALID");
    cv.text(line, 52, y, 3, seat === 0 ? COL.accent2 : COL.accent);
    y += 34;
  }
  cv.text("WHY:", 52, y + 6, 3, COL.good);
  cv.wrapped(entry.reason, 52, y + 40, 2, COL.text, 50, 8);
  cv.panel(692, 122, 560, 330, COL.line);
  cv.text("DUEL LOG", 716, 140, 3, COL.text);
  let ry = 172;
  const start = Math.max(0, Math.min(idx - 5, entries.length - 10));
  for (let k = start; k < start + 10 && k < entries.length; k++) {
    const e = entries[k];
    const names = log.legs[e.leg].seatNames;
    const row = (k + 1) + ". L" + (e.leg + 1) + " #" + (e.orderIndex + 1) +
      " " + bidLabel(e.bids[0]) + " VS " + bidLabel(e.bids[1]) +
      " -> " + (e.winnerName ? e.winnerName + " +" + e.profit : "NOBODY");
    if (k === idx - 1) cv.fillRect(706, ry - 4, 532, 26, COL.panel2);
    cv.text(row, 716, ry, 2, k === idx - 1 ? COL.accent : COL.muted);
    ry += 25;
  }
  cv.text("FINAL: " + log.botNames[0] + " " + log.totals[0] + " : " + log.totals[1] + " " + log.botNames[1] +
    (log.winnerName ? " - " + log.winnerName + " WINS" : " - DRAW"), 716, ry + 4, 2, COL.good);
  return cv;
}

function shotLeaderboard(board) {
  const cv = new Canvas();
  cv.header("LEADERBOARD", "ROUND-ROBIN - EVERY PAIR, BOTH SEAT ORDERS - SEEDS " +
    board.seeds[0] + "-" + board.seeds[board.seeds.length - 1] + " - " + board.duels.length + " DUELS");
  const cols = [
    ["#", 60], ["BOT", 140], ["PLAYED", 470], ["W", 610], ["D", 680], ["L", 750],
    ["POINTS", 840], ["AVG SCORE", 1010],
  ];
  cv.panel(28, 96, W - 56, 356, COL.line);
  for (const [label, x] of cols) cv.text(label, x, 118, 3, COL.muted);
  cv.fillRect(48, 150, W - 96, 2, COL.line);
  board.rows.forEach((r, i) => {
    const y = 172 + i * 54;
    if (i === 0) cv.fillRect(48, y - 8, W - 96, 44, COL.panel2);
    const c = i === 0 ? COL.accent : COL.text;
    cv.text(String(i + 1), 60, y, 4, c);
    cv.text(r.name, 140, y, 4, c);
    cv.text(String(r.played), 470, y, 4, COL.text);
    cv.text(String(r.wins), 610, y, 4, COL.good);
    cv.text(String(r.draws), 680, y, 4, COL.muted);
    cv.text(String(r.losses), 750, y, 4, COL.bad);
    cv.text(String(r.points), 840, y, 4, COL.accent);
    cv.text(r.avgScore.toFixed(1), 1010, y, 4, COL.accent2);
  });
  cv.text("3 POINTS PER WIN - 1 PER DRAW - EACH DUEL PLAYS BOTH LEGS WITH SEATS SWAPPED", 48, 426, 2, COL.muted);
  return cv;
}

function shotCompare(cmp) {
  const cv = new Canvas();
  cv.header("VERSION COMPARISON", cmp.x.name + " (X) VS " + cmp.y.name + " (Y) - SAME 3 OPPONENTS - SAME SEEDS " +
    cmp.seeds[0] + "-" + cmp.seeds[cmp.seeds.length - 1]);
  const cards = [
    ["VERSION X", cmp.x.name, String(cmp.totalX), cmp.winsX + "W " + cmp.drawsX + "D", COL.accent2],
    ["DIFF Y - X", "CHANGED ORDERS", (cmp.diff > 0 ? "+" : "") + cmp.diff, cmp.changedOrders.length + " OF 900 ORDERS CHANGED", cmp.diff >= 0 ? COL.good : COL.bad],
    ["VERSION Y", cmp.y.name, String(cmp.totalY), cmp.winsY + "W " + cmp.drawsY + "D", COL.accent],
  ];
  cards.forEach(([label, name, big, sub, color], i) => {
    const x = 28 + i * 416;
    cv.panel(x, 92, 392, 150, color);
    cv.text(label, x + 22, 110, 2, COL.muted);
    cv.text(name, x + 22, 134, 4, COL.text);
    cv.text(big, x + 22, 172, 6, color);
    cv.text(sub, x + 22, 222, 2, COL.muted);
  });
  cv.panel(28, 262, W - 56, 190, COL.line);
  cv.text("PER OPPONENT", 52, 280, 3, COL.muted);
  cv.text("X SCORE", 520, 280, 3, COL.muted);
  cv.text("Y SCORE", 730, 280, 3, COL.muted);
  cv.text("DIFF", 950, 280, 3, COL.muted);
  cmp.perOpponent.forEach((p, i) => {
    const y = 318 + i * 42;
    cv.text(p.opponent, 52, y, 3, COL.text);
    cv.text(String(p.scoreX), 520, y, 3, COL.accent2);
    cv.text(String(p.scoreY), 730, y, 3, COL.accent);
    cv.text((p.diff > 0 ? "+" : "") + p.diff, 950, y, 3, p.diff >= 0 ? COL.good : COL.bad);
  });
  return cv;
}

/* ------------------------------------------------------------------ */
/* Build outputs                                                       */
/* ------------------------------------------------------------------ */
const showcase = findShowcaseDuel();
const board = BotArena.leaderboard("101", 5);
const cmp = BotArena.versionCompare("taktik", "taktik-v2", ["sprint", "marge", "zufall-fix"], "2026", 5);

const screenshots = [
  { file: "01-arena-live-duel.png", canvas: shotArena(showcase.log, showcase.idx),
    shows: "Live duel in progress (seat-priority tie), seed and duel-log hash readable" },
  { file: "02-replay.png", canvas: shotReplay(showcase.log, showcase.idx),
    shows: "Replay stepped to a specific order with why it was won, seed and hash readable" },
  { file: "03-leaderboard.png", canvas: shotLeaderboard(board),
    shows: "Round-robin leaderboard: W/D/L, league points, average score" },
  { file: "04-version-comparison.png", canvas: shotCompare(cmp),
    shows: "Version comparison X vs Y against the same three opponents on the same seeds" },
];

mkdirSync(join(outputDir, "game"), { recursive: true });
mkdirSync(join(outputDir, "screenshots"), { recursive: true });
writeFileSync(join(outputDir, "game", "index.html"), html);
for (const shot of screenshots) {
  writeFileSync(join(outputDir, "screenshots", shot.file), shot.canvas.toPng());
}

const dossier = {
  title: "BotArena: a replayable duel arena for autonomous bots",
  slug: "u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b",
  bountyUrl: "https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b",
  rewardUsd: 28,
  entryFee: null,
  deadline: "2026-12-28T00:00:00Z",
  summary: "Static browser app where deterministic bot strategies bid sealed on 30 delivery orders, " +
    "played twice with seats swapped. Live arena, seed replay with reasons, round-robin leaderboard, " +
    "version comparison, and a developer page with the bot interface plus JSON log export/import.",
  howToOpen: "Open game/index.html in desktop Chrome. No build step, no network requests.",
  rules: {
    ordersPerLeg: BotArena.ORDERS_PER_LEG,
    orderSize: "1-5 capacity units",
    priceCeiling: "8-28 points",
    startCapacity: BotArena.START_CAPACITY,
    costPerUnit: BotArena.COST_PER_UNIT,
    validBid: "integer, above cost (3 x size), at or below ceiling, enough capacity left",
    winner: "lowest valid bid; equal bids decided by fixed seat priority (Seat 1 wins ties)",
    profit: "winner spends size capacity and earns bid - cost",
    duel: "same order sequence played twice with seats swapped; higher total wins, equal totals draw",
  },
  bots: BotArena.BOTS.slice(0, 5).map((b) => ({ id: b.id, name: b.name, tagline: b.tagline })),
  screens: [
    "Arena / live duel: choose bot A, bot B and seed; step/play/pause/back with bids, winner, capacity and score visible",
    "Replay: open any duel from its seed, step order by order, why won/lost, seed + short duel-log hash shown",
    "Leaderboard: round-robin, each pair in both seat orders, W/D/L, league points (3/1/0), average score",
    "Version comparison: X vs Y against the same three opponents on the same seeds, changed orders listed",
    "Developer: bot interface, custom-bot registration, JSON export/import of a full duel log with hash check",
  ],
  determinism: "Same seed + same two bots always produce the identical duel log and hash " +
    "(seeded PRNG only; no Math.random or clock in the engine).",
  showcaseDuel: {
    seed: showcase.log.seed,
    hash: showcase.log.hash,
    bots: showcase.log.botNames,
    totals: showcase.log.totals,
    winner: showcase.log.winnerName,
    screenshotStep: showcase.idx + " / 60",
  },
  leaderboardPreview: board.rows.map((r) => ({
    bot: r.name, played: r.played, wins: r.wins, draws: r.draws, losses: r.losses,
    points: r.points, avgScore: Math.round(r.avgScore * 10) / 10,
  })),
  versionComparisonPreview: {
    x: cmp.x.name, y: cmp.y.name, totalX: cmp.totalX, totalY: cmp.totalY,
    diffYMinusX: cmp.diff, changedOrders: cmp.changedOrders.length, seeds: cmp.seeds,
  },
  files: ["game/index.html", "main.ts", "README.md", "LICENSE",
    ...screenshots.map((s) => "screenshots/" + s.file), "dossier.json"],
  screenshots: screenshots.map((s) => ({ file: "screenshots/" + s.file, size: W + "x" + H, shows: s.shows })),
};
writeFileSync(join(outputDir, "dossier.json"), JSON.stringify(dossier, null, 2) + "\n");

console.log("BotArena entry written to " + outputDir);
console.log("  game/index.html (" + html.length + " bytes)");
for (const s of screenshots) console.log("  screenshots/" + s.file + " (" + W + "x" + H + ")");
console.log("  dossier.json");
console.log("Showcase duel: seed " + showcase.log.seed + ", hash " + showcase.log.hash +
  ", " + showcase.log.botNames.join(" vs ") + " " + showcase.log.totals.join(":"));
