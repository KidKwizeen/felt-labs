import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Volume2, VolumeX, Target, Calculator, Eye, Swords, Calendar,
  BarChart3, RotateCcw, Download, Upload, Copy, Check, ChevronRight,
  ChevronDown, ChevronUp, Flame, AlertTriangle, Play, Layers, Brain,
  X, Sparkles, ShieldAlert, ShieldCheck, Repeat, Wind, Paintbrush,
  Menu, SlidersHorizontal, Bot, Zap, Shuffle, ArrowRight
} from 'lucide-react';

/* ============================================================================
1. CONSTANTS, POSITIONS, ARCHETYPES & DEFAULT STATE
   ============================================================================ */

const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
const RANK_DESC = [...RANKS].reverse(); // A, K, Q ... 2
const SUITS = ['s', 'h', 'd', 'c'];
const SUIT_SYMBOLS = { s: '♠', h: '♥', d: '♦', c: '♣' };

// Preflop acting order (6-Max)
const PREFLOP_ORDER = ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'];
// Strict postflop acting order (OOP -> IP)
const POSTFLOP_ORDER = ['SB', 'BB', 'UTG', 'HJ', 'CO', 'BTN'];

const POSITIONS = PREFLOP_ORDER;
const STACK_DEPTHS = ['20bb', '40bb', '100bb'];
const NLH_SCENARIOS = ['RFI', '3-Bet', 'Cold-Call', 'BB Defense'];

const SCENARIO_VALID_POSITIONS = {
  RFI: ['UTG', 'HJ', 'CO', 'BTN', 'SB'],
  '3-Bet': ['HJ', 'CO', 'BTN', 'SB', 'BB'],
  'Cold-Call': ['HJ', 'CO', 'BTN', 'SB'],
  'BB Defense': ['BB'],
};

const HAND_CATEGORIES = [
  'High Card',
  'One Pair',
  'Two Pair',
  'Three of a Kind',
  'Straight',
  'Flush',
  'Full House',
  'Four of a Kind',
  'Straight Flush',
  'Royal Flush',
];

// Shared Villain Archetypes across Postflop Lab & Bot Arena
const BOT_PROFILES = {
  gto: {
    key: 'gto',
    name: 'GTO Solver-Lite',
    short: 'GTO',
    vpip: '24%',
    cbet: '54%',
    foldToCb: '44%',
    agg: 'Balanced',
    foldRate: 0.36,
    bluffRate: 0.24,
    badgeClass: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300',
    desc: 'Balanced baseline with proper MDF and mixed bluff/value frequencies.',
    exploitTip: 'Stick close to equilibrium frequencies, range advantage, and pot-odds math.',
  },
  nit: {
    key: 'nit',
    name: 'The Nit',
    short: 'Nit',
    vpip: '13%',
    cbet: '46%',
    foldToCb: '68%',
    agg: 'Tight-Passive',
    foldRate: 0.62,
    bluffRate: 0.08,
    badgeClass: 'bg-sky-500/15 border-sky-500/40 text-sky-300',
    desc: 'Fit-or-fold, value-heavy, rarely bluffs big streets.',
    exploitTip: 'Over-bluff with small 33% stabs and make disciplined folds against big bets/raises.',
  },
  station: {
    key: 'station',
    name: 'Calling Station',
    short: 'Station',
    vpip: '44%',
    cbet: '38%',
    foldToCb: '24%',
    agg: 'Loose-Passive',
    foldRate: 0.14,
    bluffRate: 0.10,
    badgeClass: 'bg-amber-500/15 border-amber-500/40 text-amber-300',
    desc: 'Calls down relentlessly with weak pairs and draws; rarely raises as a bluff.',
    exploitTip: 'Cut low-equity bluffs, size UP value bets (66%–125%), and respect their rare big bets.',
  },
  lag: {
    key: 'lag',
    name: 'LAG Maniac',
    short: 'LAG',
    vpip: '38%',
    cbet: '82%',
    foldToCb: '35%',
    agg: 'Hyper-Aggro',
    foldRate: 0.28,
    bluffRate: 0.46,
    badgeClass: 'bg-rose-500/15 border-rose-500/40 text-rose-300',
    desc: 'Barrels relentlessly and stabs wide whenever checked to.',
    exploitTip: 'Check strong hands to induce/trap, bluff-catch wider, and check-raise strong equity.',
  },
};

const STORAGE_KEY = 'felt_labs_progress_v21';

function getUTCDateString() {
  return new Date().toISOString().slice(0, 10);
}

function getYesterdayUTCDateString(todayStr) {
  const d = new Date(`${todayStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

function isEditableTarget(target) {
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName);
}

function getRankTier(elo) {
  if (elo >= 1850) return { name: 'GTO Endboss', color: 'text-amber-300', bg: 'bg-amber-500/20 border-amber-400/40' };
  if (elo >= 1600) return { name: 'High Roller', color: 'text-emerald-300', bg: 'bg-emerald-500/20 border-emerald-400/40' };
  if (elo >= 1350) return { name: 'Mid Stakes Crusher', color: 'text-sky-300', bg: 'bg-sky-500/20 border-sky-400/40' };
  if (elo >= 1150) return { name: 'Low Stakes Reg', color: 'text-slate-200', bg: 'bg-slate-700/60 border-slate-500/40' };
  return { name: 'Micros Grinder', color: 'text-slate-400', bg: 'bg-slate-800/80 border-slate-700' };
}

const DEFAULT_PROGRESS = {
  pokerIQ: 1200,
  totalDecisions: 0,
  optimalDecisions: 0,
  totalEvLoss: 0,
  lastWasMistake: false,
  consecutiveOptimal: 0,
  consecutiveMistakes: 0,
  dailyGoal: 20,
  dailyHandsDate: getUTCDateString(),
  dailyHandsCount: 0,
  eloHistory: [{ ts: Date.now(), elo: 1200, mode: 'start' }],
  skills: {
    preflop: 50,
    postflop: 50,
    math: 50,
    blockers: 50,
    plo: 50,
    tilt: 50,
  },
  leaks: {
    'NLH Preflop RFI': { hands: 0, evLoss: 0, mode: 'preflop', variant: 'NLH' },
    'NLH 3-Betting': { hands: 0, evLoss: 0, mode: 'preflop', variant: 'NLH' },
    'NLH Cold-Call & BB Def': { hands: 0, evLoss: 0, mode: 'preflop', variant: 'NLH' },
    'PLO Hand Selection': { hands: 0, evLoss: 0, mode: 'preflop', variant: 'PLO' },
    'OOP Postflop Defense': { hands: 0, evLoss: 0, mode: 'postflop', variant: 'NLH' },
    'IP Postflop C-Betting': { hands: 0, evLoss: 0, mode: 'postflop', variant: 'NLH' },
    'Exploitative Postflop': { hands: 0, evLoss: 0, mode: 'postflop', variant: 'NLH' },
    'PLO Postflop Play': { hands: 0, evLoss: 0, mode: 'postflop', variant: 'PLO' },
    'PLO Pot-Limit Math': { hands: 0, evLoss: 0, mode: 'math', variant: 'PLO' },
    'Pot Odds & MDF': { hands: 0, evLoss: 0, mode: 'math', variant: 'NLH' },
    'River Bluff-Catching': { hands: 0, evLoss: 0, mode: 'blockers', variant: 'NLH' },
  },
  srsQueue: [], // { id, dedupeKey, type, variant, payload, box: 1..4, nextDue: ts, evLoss }
  daily: {
    streak: 0,
    lastCompletedDate: null,
    completedByDate: {},
    inProgressByDate: {},
  },
  mathHighScore: 0,
  arenaStats: { handsPlayed: 0, netBB: 0 },
};

function hydrateProgress(parsed) {
  if (!parsed || typeof parsed !== 'object') return DEFAULT_PROGRESS;
  const today = getUTCDateString();
  const sameDay = parsed.dailyHandsDate === today;
  const mergedLeaks = Object.fromEntries(
    Object.entries(DEFAULT_PROGRESS.leaks).map(([k, v]) => [k, { ...v }])
  );
  if (parsed.leaks && typeof parsed.leaks === 'object') {
    for (const [k, v] of Object.entries(parsed.leaks)) {
      if (!v || typeof v !== 'object') continue;
      if (k === 'SB vs BTN 3-Bet') {
        mergedLeaks['NLH 3-Betting'] = {
          ...mergedLeaks['NLH 3-Betting'],
          hands: mergedLeaks['NLH 3-Betting'].hands + (v.hands || 0),
          evLoss: Number((mergedLeaks['NLH 3-Betting'].evLoss + (v.evLoss || 0)).toFixed(2)),
        };
      } else {
        const base = mergedLeaks[k] || { hands: 0, evLoss: 0, mode: 'postflop', variant: 'NLH' };
        mergedLeaks[k] = {
          ...base,
          ...v,
          hands: (k === 'NLH 3-Betting' ? base.hands : 0) + (v.hands || 0),
          evLoss: Number(((k === 'NLH 3-Betting' ? base.evLoss : 0) + (v.evLoss || 0)).toFixed(2)),
        };
      }
    }
  }
  const safeHistory =
    Array.isArray(parsed.eloHistory) && parsed.eloHistory.length > 0
      ? parsed.eloHistory
      : [{ ts: Date.now(), elo: typeof parsed.pokerIQ === 'number' ? parsed.pokerIQ : 1200, mode: 'start' }];

  return {
    ...DEFAULT_PROGRESS,
    ...parsed,
    pokerIQ: typeof parsed.pokerIQ === 'number' ? parsed.pokerIQ : DEFAULT_PROGRESS.pokerIQ,
    dailyHandsDate: today,
    dailyHandsCount: sameDay ? parsed.dailyHandsCount || 0 : 0,
    eloHistory: safeHistory,
    skills: { ...DEFAULT_PROGRESS.skills, ...(parsed.skills || {}) },
    leaks: mergedLeaks,
    srsQueue: Array.isArray(parsed.srsQueue)
      ? parsed.srsQueue.filter((x) => {
          const p = x?.payload;
          if (!x?.id || !x?.type || !p?.optimal) return false;
          if (x.type === 'preflop') return Array.isArray(p.cards) && Array.isArray(p.options);
          if (x.type === 'postflop') return Array.isArray(p.heroHole) && Array.isArray(p.board) && Array.isArray(p.actions);
          if (x.type === 'blocker') return Array.isArray(p.heroHole) && Array.isArray(p.board) && Array.isArray(p.options);
          return false;
        })
      : [],
    daily: {
      ...DEFAULT_PROGRESS.daily,
      ...(parsed.daily || {}),
      completedByDate: { ...(parsed.daily?.completedByDate || {}) },
      inProgressByDate: { ...(parsed.daily?.inProgressByDate || {}) },
    },
    arenaStats: { ...DEFAULT_PROGRESS.arenaStats, ...(parsed.arenaStats || {}) },
  };
}

/* ============================================================================
2. HAPTICS & PROCEDURAL WEB AUDIO ENGINE
   ============================================================================ */

function triggerHaptic(pattern) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {}
}

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  playCard() {
    if (!this.enabled) return;
    try {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.045);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1850, now);
      filter.Q.value = 1.2;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(now);
    } catch {}
  }

  playChip() {
    if (!this.enabled) return;
    try {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [2450, 3700].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.015);
        gain.gain.setValueAtTime(0.075, now + idx * 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09 + idx * 0.015);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + idx * 0.015);
        osc.stop(now + 0.1 + idx * 0.015);
      });
    } catch {}
  }

  playCorrect(streak = 1) {
    if (!this.enabled) return;
    try {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = streak >= 3 ? [523.25, 659.25, 783.99] : [523.25, 659.25];
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.055);
        gain.gain.setValueAtTime(0.085, now + idx * 0.055);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22 + idx * 0.055);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + idx * 0.055);
        osc.stop(now + 0.25 + idx * 0.055);
      });
    } catch {}
  }

  playError() {
    if (!this.enabled) return;
    try {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.16);
      gain.gain.setValueAtTime(0.075, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    } catch {}
  }
}

const soundEngine = new SoundEngine();

/* ============================================================================
3. CORE POKER ENGINE: DECK, PRNG, STRICT NLH & PLO EVALUATORS, MONTE CARLO
   ============================================================================ */

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createDeck() {
  const deck = [];
  for (let r = 0; r < 13; r++) {
    for (let s = 0; s < 4; s++) {
      deck.push({
        rank: RANKS[r],
        rankIdx: r,
        suit: SUITS[s],
        id: `${RANKS[r]}${SUITS[s]}`,
      });
    }
  }
  return deck;
}

function shuffleDeck(deck, rng = Math.random) {
  const arr = [...deck];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function parseCard(str) {
  const rank = str[0];
  const suit = str[1];
  return { rank, rankIdx: RANKS.indexOf(rank), suit, id: str };
}

/**
 * Fast exact 5-card evaluator returning numeric score, hand category, and tiebreakers.
 */
function evaluate5(cards) {
  const ranks = [
    cards[0].rankIdx,
    cards[1].rankIdx,
    cards[2].rankIdx,
    cards[3].rankIdx,
    cards[4].rankIdx,
  ].sort((a, b) => b - a);

  const isFlush =
    cards[0].suit === cards[1].suit &&
    cards[1].suit === cards[2].suit &&
    cards[2].suit === cards[3].suit &&
    cards[3].suit === cards[4].suit;

  let isStraight = false;
  let straightHigh = ranks[0];
  if (
    ranks[0] - ranks[1] === 1 &&
    ranks[1] - ranks[2] === 1 &&
    ranks[2] - ranks[3] === 1 &&
    ranks[3] - ranks[4] === 1
  ) {
    isStraight = true;
    straightHigh = ranks[0];
  } else if (
    ranks[0] === 12 &&
    ranks[1] === 3 &&
    ranks[2] === 2 &&
    ranks[3] === 1 &&
    ranks[4] === 0
  ) {
    isStraight = true;
    straightHigh = 3;
  }

  const counts = {};
  for (let i = 0; i < 5; i++) {
    counts[ranks[i]] = (counts[ranks[i]] || 0) + 1;
  }
  const groups = Object.entries(counts)
    .map(([r, c]) => ({ r: Number(r), c }))
    .sort((a, b) => b.c - a.c || b.r - a.r);

  let category = 0;
  let tiebreakers = ranks;

  if (isFlush && isStraight) {
    category = straightHigh === 12 ? 9 : 8;
    tiebreakers = [straightHigh, 0, 0, 0, 0];
  } else if (groups[0].c === 4) {
    category = 7;
    tiebreakers = [groups[0].r, groups[1].r, 0, 0, 0];
  } else if (groups[0].c === 3 && groups[1].c === 2) {
    category = 6;
    tiebreakers = [groups[0].r, groups[1].r, 0, 0, 0];
  } else if (isFlush) {
    category = 5;
    tiebreakers = ranks;
  } else if (isStraight) {
    category = 4;
    tiebreakers = [straightHigh, 0, 0, 0, 0];
  } else if (groups[0].c === 3) {
    category = 3;
    tiebreakers = [groups[0].r, groups[1].r, groups[2].r, 0, 0];
  } else if (groups[0].c === 2 && groups[1].c === 2) {
    category = 2;
    tiebreakers = [groups[0].r, groups[1].r, groups[2].r, 0, 0];
  } else if (groups[0].c === 2) {
    category = 1;
    tiebreakers = [groups[0].r, groups[1].r, groups[2].r, groups[3].r, 0];
  }

  const score =
    category * 759375 +
    tiebreakers[0] * 50625 +
    tiebreakers[1] * 3375 +
    tiebreakers[2] * 225 +
    tiebreakers[3] * 15 +
    tiebreakers[4];

  return { score, category, tiebreakers, label: HAND_CATEGORIES[category] };
}

/**
 * 7-card (or 5/6-card) No-Limit Hold'em evaluator.
 */
function evaluateNLH(hole, board) {
  const all = [...hole, ...board];
  const n = all.length;
  if (n < 5) return { score: 0, category: 0, tiebreakers: [], label: 'Preflop' };
  let best = null;
  for (let a = 0; a < n - 4; a++) {
    for (let b = a + 1; b < n - 3; b++) {
      for (let c = b + 1; c < n - 2; c++) {
        for (let d = c + 1; d < n - 1; d++) {
          for (let e = d + 1; e < n; e++) {
            const res = evaluate5([all[a], all[b], all[c], all[d], all[e]]);
            if (!best || res.score > best.score) best = res;
          }
        }
      }
    }
  }
  return best;
}

/**
 * STRICT Pot-Limit Omaha evaluator:
 * Must use EXACTLY 2 of the 4 hole cards and EXACTLY 3 of the board cards (60 combos on river).
 */
function evaluatePLO(hole, board) {
  if (hole.length !== 4 || board.length < 3) {
    return { score: 0, category: 0, tiebreakers: [], label: 'Preflop' };
  }
  let best = null;
  const bn = board.length;
  for (let h1 = 0; h1 < 3; h1++) {
    for (let h2 = h1 + 1; h2 < 4; h2++) {
      for (let b1 = 0; b1 < bn - 2; b1++) {
        for (let b2 = b1 + 1; b2 < bn - 1; b2++) {
          for (let b3 = b2 + 1; b3 < bn; b3++) {
            const res = evaluate5([hole[h1], hole[h2], board[b1], board[b2], board[b3]]);
            if (!best || res.score > best.score) best = res;
          }
        }
      }
    }
  }
  return best;
}

function evaluateHand(variant, hole, board) {
  return variant === 'PLO' ? evaluatePLO(hole, board) : evaluateNLH(hole, board);
}

/**
 * Exact PLO Pot-Limit Max Additional Chips Hero can wager right now:
 * potInMiddle = all chips already in pot (prior streets + current street bets/blinds/trail).
 * callAmount  = additional chips Hero needs to call right now.
 * Max Additional = callAmount + (potInMiddle + callAmount) = potInMiddle + 2 * callAmount.
 */
function calculateMaxPotAdditional(potInMiddle, callAmount = 0) {
  const call = Math.max(0, callAmount);
  return Math.round((potInMiddle + 2 * call) * 10) / 10;
}

/**
 * Non-blocking chunked Monte Carlo equity simulator for NLH & PLO.
 */
function simulateEquityAsync(variant, heroHole, board, iterations = 600) {
  return new Promise((resolve) => {
    const usedIds = new Set([...heroHole, ...board].map((c) => c.id));
    const remaining = createDeck().filter((c) => !usedIds.has(c.id));
    const villainCount = variant === 'PLO' ? 4 : 2;
    const neededBoard = 5 - board.length;

    let wins = 0;
    let ties = 0;
    let done = 0;
    const chunkSize = 150;

    function runChunk() {
      const target = Math.min(iterations, done + chunkSize);
      for (; done < target; done++) {
        const need = villainCount + neededBoard;
        const pool = [...remaining];
        for (let i = 0; i < need; i++) {
          const j = i + Math.floor(Math.random() * (pool.length - i));
          const tmp = pool[i];
          pool[i] = pool[j];
          pool[j] = tmp;
        }
        const villainHole = pool.slice(0, villainCount);
        const fullBoard = [...board, ...pool.slice(villainCount, need)];
        const hEval = evaluateHand(variant, heroHole, fullBoard);
        const vEval = evaluateHand(variant, villainHole, fullBoard);
        if (hEval.score > vEval.score) wins++;
        else if (hEval.score === vEval.score) ties++;
      }
      if (done < iterations) setTimeout(runChunk, 0);
      else resolve(Math.round(((wins + ties * 0.5) / iterations) * 1000) / 10);
    }
    setTimeout(runChunk, 0);
  });
}
/* ============================================================================
4. GTO PREFLOP MATRICES (NLH 169-HAND) & PLO HAND STRUCTURE ANALYZER
   ============================================================================ */

function getNLHHandCode(r1Idx, r2Idx) {
  const a = RANK_DESC[r1Idx];
  const b = RANK_DESC[r2Idx];
  if (r1Idx === r2Idx) return `${a}${b}`;
  if (r1Idx < r2Idx) return `${a}${b}s`;
  return `${b}${a}o`;
}

function scoreNLHCanonical(r1Desc, r2Desc, suited) {
  const hi = 12 - Math.min(r1Desc, r2Desc);
  const lo = 12 - Math.max(r1Desc, r2Desc);
  const gap = hi - lo;
  if (hi === lo) return Math.min(100, 46 + hi * 4.5);
  let score = hi * 4.4 + lo * 2.2;
  if (suited) score += 11;
  if (gap === 1) score += 7;
  else if (gap === 2) score += 4;
  else if (gap === 3) score += 1;
  else if (gap >= 5) score -= 5;
  if (hi === 12 && suited) score += 8;
  return Math.max(5, Math.min(99, Math.round(score)));
}

function formatBBAmount(val) {
  const n = Number(val);
  return Number.isInteger(n) ? `${n}` : n.toFixed(1);
}

function getValidVillainPositions(heroPos) {
  const idx = PREFLOP_ORDER.indexOf(heroPos);
  return idx > 0 ? PREFLOP_ORDER.slice(0, idx) : [];
}

function getStandardOpenSize(openerPos, stackDepth) {
  if (stackDepth === '20bb') return 2;
  if (stackDepth === '40bb') return openerPos === 'SB' ? 2.5 : 2.2;
  return openerPos === 'SB' ? 3 : 2.5;
}

function getPreflopSizingInfo(heroPos, villainPos, scenario, stackDepth) {
  if (scenario === 'RFI') {
    const openSize = getStandardOpenSize(heroPos, stackDepth);
    const openStr = `${formatBBAmount(openSize)}bb`;
    return {
      isRFI: true,
      heroPos,
      villainPos: null,
      heroIsIP: heroPos === 'BTN',
      openSize,
      openStr,
      callAdditional: 0,
      threeBetSize: 0,
      threeBetStr: '',
      isJam: false,
      actionSubLabels: {
        Fold: null,
        Raise: openStr,
      },
      actionDisplayLabels: {
        Fold: 'Fold',
        Raise: `Raise ${openStr}`,
      },
    };
  }

  const validVillains = getValidVillainPositions(heroPos);
  const resolvedVillain = validVillains.includes(villainPos)
    ? villainPos
    : validVillains[validVillains.length - 1] || 'UTG';
  const openSize = getStandardOpenSize(resolvedVillain, stackDepth);
  const openStr = `${formatBBAmount(openSize)}bb`;
  const heroPosted = heroPos === 'BB' ? 1 : heroPos === 'SB' ? 0.5 : 0;
  const callAdditional = Number(Math.max(0, openSize - heroPosted).toFixed(1));
  const heroIsIP = POSTFLOP_ORDER.indexOf(heroPos) > POSTFLOP_ORDER.indexOf(resolvedVillain);

  let threeBetSize = 7.5;
  let isJam = false;
  if (stackDepth === '20bb') {
    threeBetSize = 20;
    isJam = true;
  } else if (stackDepth === '40bb') {
    threeBetSize = heroIsIP ? (resolvedVillain === 'SB' ? 7.5 : 6.5) : 8.5;
  } else {
    if (heroIsIP) threeBetSize = resolvedVillain === 'SB' ? 9 : 7.5;
    else if (heroPos === 'SB') threeBetSize = 10;
    else threeBetSize = 11;
  }
  const threeBetStr = isJam ? '20bb Jam' : `${formatBBAmount(threeBetSize)}bb`;

  return {
    isRFI: false,
    heroPos,
    villainPos: resolvedVillain,
    heroIsIP,
    openSize,
    openStr,
    callAdditional,
    threeBetSize,
    threeBetStr,
    isJam,
    actionSubLabels: {
      Fold: null,
      Call: openStr,
      '3-Bet': threeBetStr,
    },
    actionDisplayLabels: {
      Fold: 'Fold',
      Call: `Call ${openStr}`,
      '3-Bet': isJam ? '3-Bet Jam (20bb)' : `3-Bet ${threeBetStr}`,
    },
  };
}

function expandPreflopRange(notation) {
  const out = new Set();
  if (!notation) return out;
  const tokens = notation.split(',').map((t) => t.trim()).filter(Boolean);
  for (const tok of tokens) {
    let m;
    if ((m = /^([AKQJT98765432])\1\+$/.exec(tok))) {
      const start = RANK_DESC.indexOf(m[1]);
      for (let i = 0; i <= start; i++) out.add(`${RANK_DESC[i]}${RANK_DESC[i]}`);
    } else if ((m = /^([AKQJT98765432])\1-([AKQJT98765432])\2$/.exec(tok))) {
      const a = RANK_DESC.indexOf(m[1]);
      const b = RANK_DESC.indexOf(m[2]);
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) out.add(`${RANK_DESC[i]}${RANK_DESC[i]}`);
    } else if ((m = /^([AKQJT98765432])\1$/.exec(tok))) {
      out.add(tok);
    } else if ((m = /^([AKQJT98765432])([AKQJT98765432])([so])\+$/.exec(tok))) {
      const hi = RANK_DESC.indexOf(m[1]);
      const lo = RANK_DESC.indexOf(m[2]);
      for (let j = hi + 1; j <= lo; j++) out.add(`${RANK_DESC[hi]}${RANK_DESC[j]}${m[3]}`);
    } else if ((m = /^([AKQJT98765432])([AKQJT98765432])([so])-([AKQJT98765432])([AKQJT98765432])\3$/.exec(tok))) {
      const h1 = RANK_DESC.indexOf(m[1]);
      const l1 = RANK_DESC.indexOf(m[2]);
      const suf = m[3];
      const h2 = RANK_DESC.indexOf(m[4]);
      const l2 = RANK_DESC.indexOf(m[5]);
      if (h1 === h2) {
        for (let j = Math.min(l1, l2); j <= Math.max(l1, l2); j++) {
          if (j > h1) out.add(`${RANK_DESC[h1]}${RANK_DESC[j]}${suf}`);
        }
      } else if (l1 - h1 === l2 - h2) {
        const gap = l1 - h1;
        for (let h = Math.min(h1, h2); h <= Math.max(h1, h2); h++) {
          if (h + gap < 13) out.add(`${RANK_DESC[h]}${RANK_DESC[h + gap]}${suf}`);
        }
      }
    } else if ((m = /^([AKQJT98765432])([AKQJT98765432])([so])$/.exec(tok))) {
      const i1 = RANK_DESC.indexOf(m[1]);
      const i2 = RANK_DESC.indexOf(m[2]);
      const hi = Math.min(i1, i2);
      const lo = Math.max(i1, i2);
      if (hi !== lo) out.add(`${RANK_DESC[hi]}${RANK_DESC[lo]}${m[3]}`);
    }
  }
  return out;
}

const NLH_RFI_RANGE_SPECS = {
  '100bb': {
    UTG: { pure: '66+,ATs+,A5s-A4s,KTs+,QTs+,JTs,T9s,AQo+,KQo', mixed: '55,A9s-A8s,A3s,K9s,Q9s,J9s,98s,87s,AJo' },
    HJ: { pure: '55+,A8s+,A5s-A3s,K9s+,Q9s+,J9s+,T9s,98s,87s,AJo+,KQo', mixed: '44-33,A7s-A6s,A2s,K8s,T8s,76s,65s,ATo,KJo' },
    CO: { pure: '33+,A2s+,K7s+,Q8s+,J8s+,T8s+,97s+,87s,76s,65s,ATo+,KTo+,QJo', mixed: '22,K6s-K5s,Q7s,86s,54s,A9o,K9o,QTo,JTo' },
    BTN: { pure: '22+,A2s+,K2s+,Q4s+,J6s+,T6s+,96s+,85s+,75s+,64s+,54s,A7o+,A5o,K9o+,Q9o+,J9o+,T9o', mixed: 'Q3s-Q2s,J5s-J4s,T5s,95s,84s,74s,63s,53s,43s,A6o,A4o-A2o,K8o,Q8o,J8o,T8o,98o' },
    SB: { pure: '22+,A2s+,K2s+,Q4s+,J6s+,T6s+,96s+,85s+,75s+,64s+,54s,A8o+,A5o,K9o+,Q9o+,J9o+,T9o', mixed: 'Q3s-Q2s,J5s,T5s,95s,74s,53s,43s,A7o-A6o,A4o,K8o,Q8o,J8o,98o' },
  },
  '40bb': {
    UTG: { pure: '66+,A9s+,A5s-A4s,KTs+,QTs+,JTs,T9s,AQo+,KQo', mixed: '55,A8s,K9s,Q9s,J9s,98s,AJo' },
    HJ: { pure: '55+,A7s+,A5s-A3s,K9s+,Q9s+,J9s+,T9s,98s,AJo+,KQo', mixed: '44,A6s,A2s,K8s,T8s,87s,76s,ATo,KJo' },
    CO: { pure: '33+,A2s+,K6s+,Q8s+,J8s+,T8s+,98s,87s,76s,ATo+,KTo+,QTo+,JTo', mixed: '22,K5s-K4s,Q7s,97s,65s,A9o,K9o' },
    BTN: { pure: '22+,A2s+,K2s+,Q3s+,J6s+,T6s+,96s+,86s+,75s+,65s,54s,A5o+,K8o+,Q9o+,J9o+,T9o', mixed: 'Q2s,J5s-J4s,T5s,95s,85s,74s,64s,53s,A4o-A2o,K7o,Q8o,J8o,T8o,98o' },
    SB: { pure: '22+,A2s+,K2s+,Q4s+,J6s+,T6s+,96s+,86s+,75s+,65s,54s,A7o+,A5o,K9o+,Q9o+,J9o+,T9o', mixed: 'Q3s-Q2s,J5s,T5s,85s,64s,A6o,A4o-A3o,K8o,Q8o,J8o,98o' },
  },
  '20bb': {
    UTG: { pure: '77+,ATs+,A5s,KTs+,QTs+,JTs,AJo+,KQo', mixed: '66,A9s-A8s,A4s,K9s,Q9s,T9s,ATo,KJo' },
    HJ: { pure: '66+,A8s+,A5s-A4s,K9s+,Q9s+,J9s+,T9s,ATo+,KJo+,QJo', mixed: '55,A7s-A6s,A3s,K8s,Q8s,98s,KTo' },
    CO: { pure: '44+,A2s+,K7s+,Q8s+,J8s+,T8s+,98s,87s,A9o+,KTo+,QTo+,JTo', mixed: '33-22,K6s-K5s,Q7s,J7s,76s,A8o,K9o,Q9o' },
    BTN: { pure: '22+,A2s+,K2s+,Q5s+,J7s+,T7s+,97s+,86s+,76s,65s,A4o+,K8o+,Q9o+,J9o+,T9o', mixed: 'Q4s-Q2s,J6s-J5s,T6s,96s,85s,75s,54s,A3o-A2o,K7o,Q8o,J8o,T8o' },
    SB: { pure: '22+,A2s+,K2s+,Q4s+,J6s+,T6s+,96s+,86s+,76s,65s,A3o+,K8o+,Q9o+,J9o+,T9o', mixed: 'Q3s-Q2s,J5s,T5s,95s,85s,75s,54s,A2o,K7o,Q8o,J8o,98o' },
  },
};

// Normalized 6-Max GTO Hero vs. Villain RFI (facing a single open-raise) across 100bb, 40bb, 20bb.
// Shared identically by Drill, 13x13 Study, and Paint Quiz across 3-Bet, Cold-Call, and BB Defense.
const NLH_VS_RFI_RANGE_SPECS = {
  '100bb': {
    HJ_vs_UTG: {
      threeBet: 'QQ+,AKs,AQs,A5s-A4s,KQs,AKo',
      mixedThreeBetCall: 'JJ,AJs,AQo',
      call: 'TT-77,ATs,KJs,QJs,JTs',
    },
    CO_vs_UTG: {
      threeBet: 'QQ+,AKs,AQs,A5s-A4s,KQs,AKo',
      mixedThreeBetCall: 'JJ,AJs,KJs,T9s,AQo',
      call: 'TT-66,ATs,QJs,JTs,98s',
    },
    CO_vs_HJ: {
      threeBet: 'JJ+,AJs+,A5s-A3s,KQs,KJs,QJs,T9s,AKo,AQo',
      mixedThreeBetCall: 'TT,ATs,98s,KQo',
      call: '99-55,A9s,KTs,QTs,JTs,87s',
    },
    BTN_vs_UTG: {
      threeBet: 'QQ+,AKs,AQs,A5s-A4s,KQs,AKo',
      mixedThreeBetCall: 'JJ,AJs,T9s,98s,AQo',
      call: 'TT-55,ATs,A9s,KJs,KTs,QJs,QTs,JTs,87s,76s',
    },
    BTN_vs_HJ: {
      threeBet: 'JJ+,AJs+,A5s-A3s,KQs,KJs,T9s,98s,AKo,AQo',
      mixedThreeBetCall: 'TT,ATs,QJs,KQo',
      call: '99-44,A9s-A8s,KTs,QTs,JTs,87s,76s,65s,AJo',
    },
    BTN_vs_CO: {
      threeBet: 'TT+,ATs+,A5s-A2s,KJs+,QJs,JTs,T9s,98s,AKo-AJo,KQo',
      mixedThreeBetCall: '99,A9s,KTs,QTs,87s,ATo,KJo',
      call: '88-22,A8s-A6s,K9s,Q9s,J9s,T8s,76s,65s,54s,QJo',
    },
    // SB at 100bb: Pure linear 3-Bet-or-Fold strategy (0% Cold-Call across all Villain positions)
    SB_vs_UTG: {
      threeBet: '99+,ATs+,A5s,KJs+,QJs,JTs,AKo,AQo',
      mixedThreeBetFold: '88,A4s,KTs,T9s',
    },
    SB_vs_HJ: {
      threeBet: '88+,ATs+,A5s-A4s,KTs+,QTs+,JTs,T9s,AKo,AQo',
      mixedThreeBetFold: '77,A9s,A3s,98s,AJo,KQo',
    },
    SB_vs_CO: {
      threeBet: '77+,A9s+,A5s-A3s,KTs+,QTs+,JTs,T9s,98s,AKo-AJo,KQo',
      mixedThreeBetFold: '66,A8s,A2s,K9s,Q9s,J9s,87s,ATo,KJo',
    },
    SB_vs_BTN: {
      threeBet: '55+,A7s+,A5s-A2s,K9s+,Q9s+,J9s+,T8s+,98s,87s,AKo-ATo,KJo+,QJo',
      mixedThreeBetFold: '44,A6s,K8s,Q8s,J8s,76s,65s,KTo',
    },
    // BB Defense at 100bb: Polarized/Value 3-Bet + Pot-Odds Call closing the action
    BB_vs_UTG: {
      threeBet: 'QQ+,AKs,A5s-A4s,AKo',
      mixedThreeBetCall: 'JJ,AQs,KQs,T9s,87s',
      call: 'TT-22,AJs-A6s,A3s-A2s,KJs-K8s,QJs-Q9s,JTs-J9s,T8s,98s-97s,76s,65s,54s,AQo-AJo,KQo',
    },
    BB_vs_HJ: {
      threeBet: 'JJ+,AQs+,A5s-A3s,KQs,AKo,AQo',
      mixedThreeBetCall: 'TT,AJs,T9s,98s,76s',
      call: '99-22,ATs-A6s,A2s,KJs-K6s,QJs-Q8s,JTs-J8s,T8s,97s,87s-86s,65s,54s,AJo-ATo,KQo-KJo,QJo',
    },
    BB_vs_CO: {
      threeBet: 'TT+,AJs+,A5s-A2s,KJs+,QJs,T9s,98s,87s,AKo,AQo',
      mixedThreeBetCall: '99,ATs,JTs,76s,AJo,KQo',
      call: '88-22,A9s-A6s,KTs-K4s,QTs-Q6s,J9s-J7s,T8s-T7s,97s-96s,86s,75s,65s-64s,54s,43s,ATo-A9o,KJo-KTo,QJo-QTo,JTo',
    },
    BB_vs_BTN: {
      threeBet: '99+,ATs+,A5s-A2s,KJs+,QJs,JTs,T9s,98s,87s,76s,AKo-AJo,KQo',
      mixedThreeBetCall: '88,KTs,QTs,65s,ATo,KJo',
      call: '77-22,A9s-A6s,K9s-K2s,Q9s-Q2s,J9s-J5s,T8s-T6s,97s-95s,86s-85s,75s-74s,64s,54s-53s,43s,A9o-A2o,KTo-K7o,QJo-Q8o,JTo-J8o,T9o-T8o,98o,87o',
    },
    BB_vs_SB: {
      threeBet: '88+,A9s+,A5s-A2s,KTs+,QTs+,JTs,T9s,98s,87s,76s,65s,AKo-ATo,KJo+,QJo',
      mixedThreeBetCall: '77,A8s,K9s,Q9s,J9s,54s,KTo',
      call: '66-22,A7s-A6s,K8s-K2s,Q8s-Q2s,J8s-J4s,T8s-T5s,97s-95s,86s-84s,75s-74s,64s-63s,53s,43s,A9o-A2o,K9o-K6o,QTo-Q8o,JTo-J8o,T9o-T8o,98o,87o',
    },
  },
  '40bb': {
    HJ_vs_UTG: {
      threeBet: 'QQ+,AKs,AQs,A5s-A4s,KQs,AKo,AQo',
      mixedThreeBetCall: 'JJ,AJs',
      call: 'TT-88,ATs,KJs,QJs,JTs',
    },
    CO_vs_UTG: {
      threeBet: 'JJ+,AJs+,A5s-A4s,KQs,AKo,AQo',
      mixedThreeBetCall: 'TT,KJs',
      call: '99-77,ATs,QJs,JTs,T9s',
    },
    CO_vs_HJ: {
      threeBet: 'TT+,AJs+,A5s-A3s,KJs+,QJs,AKo,AQo',
      mixedThreeBetCall: '99,ATs,AJo,KQo',
      call: '88-66,A9s,KTs,QTs,JTs,T9s',
    },
    BTN_vs_UTG: {
      threeBet: 'JJ+,AQs+,A5s-A4s,KQs,AKo,AQo',
      mixedThreeBetCall: 'TT,AJs',
      call: '99-66,ATs,KJs,KTs,QJs,JTs,T9s,98s',
    },
    BTN_vs_HJ: {
      threeBet: 'TT+,AJs+,A5s-A3s,KJs+,AKo,AQo',
      mixedThreeBetCall: '99,ATs,QJs,AJo,KQo',
      call: '88-55,A9s-A8s,KTs,QTs,JTs,T9s,98s,87s',
    },
    BTN_vs_CO: {
      threeBet: '99+,ATs+,A5s-A2s,KJs+,QJs,AKo-AJo,KQo',
      mixedThreeBetCall: '88,A9s,KTs,ATo,KJo',
      call: '77-44,A8s-A6s,K9s,QTs,Q9s,JTs,J9s,T9s,98s,87s,76s,QJo',
    },
    SB_vs_UTG: {
      threeBet: '88+,ATs+,A5s-A4s,KJs+,QJs,AKo,AQo',
      mixedThreeBetFold: '77,KTs,JTs',
    },
    SB_vs_HJ: {
      threeBet: '77+,ATs+,A5s-A3s,KTs+,QTs+,JTs,AKo,AQo',
      mixedThreeBetFold: '66,A9s,T9s,AJo,KQo',
    },
    SB_vs_CO: {
      threeBet: '66+,A8s+,A5s-A2s,KTs+,QTs+,JTs,T9s,AKo-AJo,KQo',
      mixedThreeBetFold: '55,A7s,K9s,Q9s,ATo,KJo',
    },
    SB_vs_BTN: {
      threeBet: '55+,A6s+,A5s-A2s,K9s+,Q9s+,J9s+,T9s,98s,AKo-ATo,KJo+,QJo',
      mixedThreeBetFold: '44,K8s,T8s,87s,A9o,KTo',
    },
    BB_vs_UTG: {
      threeBet: 'QQ+,AKs,AQs,A5s-A4s,AKo',
      mixedThreeBetCall: 'JJ,KQs,AQo',
      call: 'TT-22,AJs-A6s,A3s-A2s,KJs-K7s,QJs-Q8s,JTs-J8s,T9s-T8s,98s,87s,76s,65s,54s,AJo-ATo,KQo-KJo,QJo',
    },
    BB_vs_HJ: {
      threeBet: 'JJ+,AQs+,A5s-A3s,KQs,AKo,AQo',
      mixedThreeBetCall: 'TT,AJs,KJs',
      call: '99-22,ATs-A6s,A2s,KTs-K5s,QJs-Q7s,JTs-J8s,T9s-T8s,98s-97s,87s,76s,65s,54s,AJo-A9o,KQo-KTo,QJo-QTo,JTo',
    },
    BB_vs_CO: {
      threeBet: 'TT+,AJs+,A5s-A2s,KJs+,AKo-AJo,KQo',
      mixedThreeBetCall: '99,ATs,QJs',
      call: '88-22,A9s-A6s,KTs-K2s,QTs-Q5s,JTs-J7s,T9s-T7s,98s-96s,87s-86s,76s-75s,65s-64s,54s,ATo-A8o,KJo-K9o,QJo-Q9o,JTo-J9o,T9o',
    },
    BB_vs_BTN: {
      threeBet: '88+,ATs+,A5s-A2s,KJs+,QJs,AKo-ATo,KJo+',
      mixedThreeBetCall: '77,A9s,KTs,QTs,JTs',
      call: '66-22,A8s-A6s,K9s-K2s,Q9s-Q2s,J9s-J4s,T9s-T5s,98s-95s,87s-85s,76s-74s,65s-64s,54s-53s,43s,A9o-A2o,KTo-K6o,QJo-Q8o,JTo-J8o,T9o-T8o,98o,87o',
    },
    BB_vs_SB: {
      threeBet: '88+,A9s+,A5s-A2s,KTs+,QTs+,JTs,T9s,98s,AKo-ATo,KJo+,QJo',
      mixedThreeBetCall: '77,A8s,K9s,Q9s,87s,76s,KTo',
      call: '66-22,A7s-A6s,K8s-K2s,Q8s-Q2s,J9s-J4s,T8s-T5s,97s-95s,86s-84s,75s-74s,65s-63s,54s-53s,43s,A9o-A2o,K9o-K6o,QTo-Q8o,JTo-J8o,T9o-T8o,98o,87o',
    },
  },
  '20bb': {
    HJ_vs_UTG: {
      threeBet: '99+,AQs+,A5s,AKo,AQo',
      mixedThreeBetCall: '88,AJs,KQs',
      call: 'ATs,KJs,QJs,JTs',
    },
    CO_vs_UTG: {
      threeBet: '88+,AJs+,A5s,KQs,AKo,AQo',
      mixedThreeBetCall: '77,ATs',
      call: 'KJs,QJs,JTs',
    },
    CO_vs_HJ: {
      threeBet: '77+,ATs+,A5s-A4s,KQs,AKo,AQo',
      mixedThreeBetCall: '66,KJs,AJo,KQo',
      call: 'KTs,QJs,JTs,T9s',
    },
    BTN_vs_UTG: {
      threeBet: '88+,AJs+,A5s,KQs,AKo,AQo',
      mixedThreeBetCall: '77,ATs',
      call: '66,KJs,KTs,QJs,JTs,T9s',
    },
    BTN_vs_HJ: {
      threeBet: '77+,ATs+,A5s-A4s,KQs,AKo-AJo',
      mixedThreeBetCall: '66,KJs,KQo',
      call: '55,A9s,KTs,QJs,QTs,JTs,T9s',
    },
    BTN_vs_CO: {
      threeBet: '66+,A9s+,A5s-A3s,KJs+,AKo-ATo,KQo',
      mixedThreeBetCall: '55,A8s,KTs,QJs,KJo',
      call: '44,A7s-A6s,K9s,QTs,JTs,T9s,98s,QJo',
    },
    SB_vs_UTG: {
      threeBet: '77+,ATs+,A5s,KQs,AKo,AQo',
      mixedThreeBetFold: '66,A9s,KJs',
    },
    SB_vs_HJ: {
      threeBet: '66+,A9s+,A5s-A4s,KJs+,QJs,AKo-AJo',
      mixedThreeBetFold: '55,A8s,KTs,KQo',
    },
    SB_vs_CO: {
      threeBet: '44+,A7s+,A5s-A2s,KTs+,QTs+,JTs,AKo-ATo,KQo',
      mixedThreeBetFold: '33,A6s,K9s,KJo',
    },
    SB_vs_BTN: {
      threeBet: '22+,A2s+,K9s+,QTs+,JTs,AKo-A9o,KTo+,QJo',
      mixedThreeBetFold: 'K8s,Q9s,J9s,T9s,A8o',
    },
    BB_vs_UTG: {
      threeBet: '99+,AQs+,A5s,AKo,AQo',
      mixedThreeBetCall: '88,AJs,KQs',
      call: '77-22,ATs-A6s,A4s-A2s,KJs-K6s,QJs-Q8s,JTs-J8s,T9s-T8s,98s-97s,87s,76s,65s,54s,AJo-ATo,KQo-KJo,QJo',
    },
    BB_vs_HJ: {
      threeBet: '88+,AJs+,A5s-A4s,KQs,AKo,AQo',
      mixedThreeBetCall: '77,ATs,AJo',
      call: '66-22,A9s-A6s,A3s-A2s,KJs-K4s,QJs-Q7s,JTs-J7s,T9s-T7s,98s-97s,87s-86s,76s,65s,54s,ATo-A9o,KQo-KTo,QJo-QTo,JTo',
    },
    BB_vs_CO: {
      threeBet: '66+,ATs+,A5s-A3s,KJs+,AKo-AJo,KQo',
      mixedThreeBetCall: '55,A9s,QJs,ATo',
      call: '44-22,A8s-A6s,A2s,KTs-K2s,QTs-Q4s,JTs-J6s,T9s-T6s,98s-96s,87s-85s,76s-75s,65s-64s,54s,A9o-A7o,KJo-K9o,QJo-Q9o,JTo-J9o,T9o',
    },
    BB_vs_BTN: {
      threeBet: '55+,A8s+,A5s-A2s,KTs+,QJs,AKo-A9o,KJo+',
      mixedThreeBetCall: '44,A7s,QTs,JTs,KTo',
      call: '33-22,A6s,K9s-K2s,Q9s-Q2s,J9s-J3s,T9s-T4s,98s-95s,87s-84s,76s-74s,65s-63s,54s-53s,43s,A8o-A2o,K9o-K5o,QJo-Q7o,JTo-J8o,T9o-T8o,98o,87o',
    },
    BB_vs_SB: {
      threeBet: '55+,A7s+,A5s-A2s,KTs+,QJs,AKo-A8o,KTo+,QJo',
      mixedThreeBetCall: '44,A6s,QTs,JTs',
      call: '33-22,K9s-K2s,Q9s-Q2s,J9s-J2s,T9s-T4s,98s-94s,87s-84s,76s-74s,65s-63s,54s-53s,43s,A7o-A2o,K9o-K4o,QTo-Q7o,JTo-J7o,T9o-T8o,98o,87o,76o',
    },
  },
};

const COMPILED_PREFLOP_CACHE = new Map();

function getCompiledRFIEntry(stackDepth, heroPos) {
  const key = `RFI:${stackDepth}:${heroPos}`;
  if (COMPILED_PREFLOP_CACHE.has(key)) return COMPILED_PREFLOP_CACHE.get(key);
  const spec = NLH_RFI_RANGE_SPECS[stackDepth]?.[heroPos] || NLH_RFI_RANGE_SPECS['100bb'].CO;
  const compiled = {
    pure: expandPreflopRange(spec.pure),
    mixed: expandPreflopRange(spec.mixed),
  };
  COMPILED_PREFLOP_CACHE.set(key, compiled);
  return compiled;
}

function getCompiledVsRFIEntry(stackDepth, heroPos, villainPos) {
  const key = `VS:${stackDepth}:${heroPos}_vs_${villainPos}`;
  if (COMPILED_PREFLOP_CACHE.has(key)) return COMPILED_PREFLOP_CACHE.get(key);
  const spec =
    NLH_VS_RFI_RANGE_SPECS[stackDepth]?.[`${heroPos}_vs_${villainPos}`] ||
    NLH_VS_RFI_RANGE_SPECS['100bb'][`${heroPos}_vs_${villainPos}`] ||
    NLH_VS_RFI_RANGE_SPECS['100bb'].BTN_vs_CO;
  const compiled = {
    threeBet: expandPreflopRange(spec.threeBet),
    mixedThreeBetCall: expandPreflopRange(spec.mixedThreeBetCall),
    mixedThreeBetFold: expandPreflopRange(spec.mixedThreeBetFold),
    call: expandPreflopRange(spec.call),
  };
  COMPILED_PREFLOP_CACHE.set(key, compiled);
  return compiled;
}

function computePreflopEVLossMap(r1Desc, r2Desc, handCode, sizing, stackDepth, primary, freqs) {
  const suited = r1Desc < r2Desc;
  const isPair = r1Desc === r2Desc;
  const strength = scoreNLHCanonical(r1Desc, r2Desc, suited);
  const round2 = (v) => Number(Math.max(0.05, v).toFixed(2));

  if (sizing.isRFI) {
    if (primary === 'Raise') {
      const isMixed = freqs.Raise < 100;
      const posMult = { UTG: 0.9, HJ: 0.96, CO: 1.04, BTN: 1.15, SB: 1.1 }[sizing.heroPos] || 1;
      let foldLoss;
      if (isMixed) {
        foldLoss = 0.10 + Math.max(0, strength - 40) * 0.002;
      } else if (handCode === 'AA') {
        foldLoss = 5.45 * posMult;
      } else if (handCode === 'KK') {
        foldLoss = 4.35 * posMult;
      } else if (strength >= 88) {
        foldLoss = (2.25 + (strength - 88) * 0.14) * posMult;
      } else {
        foldLoss = (0.30 + Math.max(0, strength - 48) * 0.036) * posMult;
      }
      return { Raise: 0, Fold: round2(foldLoss) };
    }
    const playersBehind = 5 - PREFLOP_ORDER.indexOf(sizing.heroPos);
    const weakness = Math.max(4, 72 - strength);
    const raiseLoss = 0.18 + (weakness / 58) * (0.85 + playersBehind * 0.18);
    return { Fold: 0, Raise: round2(raiseLoss) };
  }

  // Hero vs. Villain Open-Raise (Fold / Call / 3-Bet)
  const isSBNoFlat = sizing.heroPos === 'SB';
  const stackJamFactor = stackDepth === '20bb' ? 1.32 : stackDepth === '40bb' ? 1.08 : 1.0;

  if (primary === '3-Bet') {
    const foldFreq = freqs.Fold || 0;
    const callFreq = freqs.Call || 0;

    let foldLoss;
    if (foldFreq > 0) {
      foldLoss = 0.14 + Math.max(0, strength - 55) * 0.004;
    } else if (handCode === 'AA') {
      foldLoss = 7.20;
    } else if (handCode === 'KK') {
      foldLoss = 5.55;
    } else if (strength >= 86) {
      foldLoss = 2.35 + (strength - 86) * 0.16;
    } else if (strength >= 76) {
      foldLoss = 1.05 + (strength - 76) * 0.11;
    } else {
      foldLoss = 0.36 + Math.max(0, strength - 56) * 0.025;
    }

    let callLoss;
    if (callFreq >= 25) {
      callLoss = 0.11 + (isPair ? 0.03 : 0.05);
    } else if (isSBNoFlat) {
      callLoss = handCode === 'AA' || handCode === 'KK'
        ? 2.25
        : strength >= 76
        ? 0.46 + (strength - 76) * 0.035
        : 0.36;
    } else if (sizing.isJam) {
      callLoss = strength >= 82 ? 1.35 : 0.62;
    } else {
      callLoss = handCode === 'AA' || handCode === 'KK'
        ? 1.95
        : strength >= 82
        ? 0.78 + (strength - 82) * 0.05
        : 0.32;
    }

    return {
      '3-Bet': 0,
      Call: round2(callLoss),
      Fold: round2(foldLoss),
    };
  }

  if (primary === 'Call') {
    const potOddsBonus = sizing.heroPos === 'BB' ? 0.14 : 0;
    const foldLoss = 0.22 + potOddsBonus + Math.max(0, strength - 42) * 0.016;
    const epPenalty = ['UTG', 'HJ'].includes(sizing.villainPos) ? 0.32 : 0.12;
    const threeBetLoss = (0.44 + epPenalty + Math.max(0, 78 - strength) * 0.018) * stackJamFactor;
    return {
      Call: 0,
      Fold: round2(foldLoss),
      '3-Bet': round2(threeBetLoss),
    };
  }

  // primary === 'Fold'
  const weakness = Math.max(5, 74 - strength);
  const posRisk = isSBNoFlat ? 0.35 : !sizing.heroIsIP && sizing.heroPos !== 'BB' ? 0.28 : 0.12;
  const callLoss = 0.24 + posRisk + (weakness / 60) * (sizing.callAdditional * 0.62 + 0.35);
  const threeBetLoss = (0.48 + (weakness / 58) * (2.25 + (['UTG', 'HJ'].includes(sizing.villainPos) ? 0.65 : 0.2))) * stackJamFactor;

  return {
    Fold: 0,
    Call: round2(callLoss),
    '3-Bet': round2(threeBetLoss),
  };
}

function buildPreflopReason(r1Desc, r2Desc, handCode, sizing, stackDepth, primary, freqs) {
  const suited = r1Desc < r2Desc;
  const isPair = r1Desc === r2Desc;
  const hiRank = RANK_DESC[Math.min(r1Desc, r2Desc)];
  const strength = scoreNLHCanonical(r1Desc, r2Desc, suited);

  if (sizing.isRFI) {
    const playersLeft = 5 - PREFLOP_ORDER.indexOf(sizing.heroPos);
    if (primary === 'Raise') {
      if (freqs.Raise < 100) {
        return `${sizing.heroPos} RFI (${sizing.openStr} at ${stackDepth}): ${handCode} sits right on ${sizing.heroPos}'s GTO opening boundary (${freqs.Raise}% Raise / ${freqs.Fold}% Fold), mixing opens for board coverage and fold equity against ${playersLeft} remaining ${playersLeft === 1 ? 'player' : 'players'}.`;
      }
      return `${sizing.heroPos} RFI (${sizing.openStr} at ${stackDepth}): ${handCode} is a pure open-raise—strong raw equity and postflop playability outperform the ${playersLeft} ${playersLeft === 1 ? 'blind' : 'players'} left to act.`;
    }
    if (stackDepth === '20bb' && isPair) {
      return `${sizing.heroPos} RFI (${sizing.openStr} at 20bb): Small pair ${handCode} lacks set-mining implied odds at 20bb and cannot profitably call a 3-bet shove from ${playersLeft} players behind—pure fold.`;
    }
    return `${sizing.heroPos} RFI (${sizing.openStr} at ${stackDepth}): ${handCode} lacks the equity and playability required to open into ${playersLeft} remaining ${playersLeft === 1 ? 'player' : 'players'} without getting dominated or 3-bet off its equity.`;
  }

  const spotHeader = `${sizing.heroPos} vs. ${sizing.villainPos} ${sizing.openStr} open (${stackDepth})`;

  if (sizing.heroPos === 'SB') {
    if (primary === '3-Bet') {
      const mixTag = freqs.Fold > 0 ? ` (${freqs['3-Bet']}% 3-Bet / ${freqs.Fold}% Fold mix)` : '';
      if (sizing.isJam) {
        return `${spotHeader}: 3-bet jam ${handCode} for 20bb${mixTag}. From the SB at 20bb, jamming denies equity out of position and punishes ${sizing.villainPos}'s 2bb min-open range directly.`;
      }
      return `${spotHeader}: 3-bet ${handCode} to ${sizing.threeBetStr}${mixTag}. At ${stackDepth} 6-Max, SB employs a strict 3-bet-or-fold strategy (0% flatting) to avoid playing capped OOP pots with BB left to squeeze—${handCode} plays cleanly as a linear 3-bet vs. ${sizing.villainPos}.`;
    }
    return `${spotHeader}: Fold ${handCode}. SB avoids cold-calling OOP against ${sizing.villainPos}'s open with BB behind, and ${handCode} falls below SB's ${stackDepth} 3-bet threshold.`;
  }

  if (sizing.heroPos === 'BB') {
    const totalPotIfCall = sizing.openSize * 2 + 0.5;
    const potOddsPct = Math.round((sizing.callAdditional / totalPotIfCall) * 100);
    if (primary === '3-Bet') {
      const mixTag = freqs.Call > 0 ? ` (${freqs['3-Bet']}% 3-Bet / ${freqs.Call}% Call)` : '';
      if (sizing.isJam) {
        return `${spotHeader}: 3-bet jam ${handCode} for 20bb${mixTag}, maximizing fold equity and denying postflop positional advantage to ${sizing.villainPos}.`;
      }
      const motive = strength >= 80
        ? `extracts immediate value and builds the pot`
        : hiRank === 'A' || hiRank === 'K'
        ? `uses top-card blockers to force folds from ${sizing.villainPos}'s medium opens`
        : `adds polarized board coverage across low/connected textures`;
      return `${spotHeader}: 3-bet ${handCode} to ${sizing.threeBetStr} (${sizing.heroIsIP ? 'IP BvB' : 'OOP'})${mixTag}—${motive}.`;
    }
    if (primary === 'Call') {
      return `${spotHeader}: Call ${formatBBAmount(sizing.callAdditional)}bb more (${potOddsPct}% pot odds, closing preflop action). ${handCode} realizes enough ${suited ? 'suited ' : isPair ? 'pair ' : ''}equity against ${sizing.villainPos}'s opening range without bloating the pot into stronger hands.`;
    }
    return `${spotHeader}: Fold ${handCode}. Even closing action with ${potOddsPct}% pot odds, ${handCode} is too disconnected/dominated to realize equity ${sizing.heroIsIP ? 'against SB\'s 3bb sizing' : `out of position vs. ${sizing.villainPos}`}.`;
  }

  // IP Seats: HJ, CO, BTN facing earlier Villain open
  if (primary === '3-Bet') {
    const mixTag = freqs.Call > 0 ? ` (${freqs['3-Bet']}% 3-Bet / ${freqs.Call}% Call)` : '';
    if (sizing.isJam) {
      return `${spotHeader}: 3-bet jam ${handCode} for 20bb${mixTag}—captures dead money immediately while holding strong equity when called by ${sizing.villainPos}.`;
    }
    const role = strength >= 81
      ? `isolates ${sizing.villainPos} in position for value and denies blinds' squeeze equity`
      : `functions as a high-EV IP 3-bet bluff/semi-bluff with blocker removal and playability`;
    return `${spotHeader}: 3-bet ${handCode} to ${sizing.threeBetStr} IP${mixTag}—${role}.`;
  }

  if (primary === 'Call') {
    return `${spotHeader}: Flat-call ${sizing.openStr} in position with ${handCode}. Positional advantage lets this ${isPair ? 'pocket pair' : suited ? 'suited combo' : 'broadway hand'} over-realize equity postflop without inflating the pot against ${sizing.villainPos}'s 4-bet range.`;
  }

  return `${spotHeader}: Fold ${handCode}. Calling risks domination vs. ${sizing.villainPos}'s range and aggressive squeezes from remaining players behind, while 3-betting over-bluffs low-blocker combos.`;
}

function getPreflopChoiceCoachNote(gto, choice) {
  if (!gto || !choice || choice === gto.primary) return gto?.reason || '';
  const { sizing, handCode, stackDepth, freqs } = gto;
  const lossStr = (gto.evLossMap[choice] ?? 0).toFixed(2);
  let deltaNote = '';

  if (sizing.isRFI) {
    deltaNote =
      choice === 'Fold'
        ? `Folding ${handCode} forfeits +${lossStr}bb of opening EV from ${sizing.heroPos}.`
        : `Opening ${handCode} from ${sizing.heroPos} leaks -${lossStr}bb against remaining defenders and 3-bettors.`;
  } else if (choice === 'Call' && sizing.heroPos === 'SB') {
    deltaNote = `Cold-calling ${handCode} in SB at ${stackDepth} leaks -${lossStr}bb (capped OOP range + BB squeeze threat); SB plays 3-bet-or-fold here.`;
  } else if (choice === 'Fold') {
    deltaNote = `Folding ${handCode} surrenders +${lossStr}bb of profitable ${gto.primary === '3-Bet' ? '3-betting' : 'defending'} EV vs. ${sizing.villainPos}.`;
  } else if (choice === '3-Bet') {
    deltaNote = `3-betting ${handCode} (${sizing.threeBetStr}) vs. ${sizing.villainPos} leaks -${lossStr}bb compared to ${gto.primary}${freqs[choice] > 0 ? ` (minor ${freqs[choice]}% mix)` : '—isolates you against stronger continuing hands'}.`;
  } else if (choice === 'Call') {
    deltaNote =
      gto.primary === '3-Bet'
        ? `Flatting ${handCode} instead of 3-betting (${sizing.threeBetStr}) costs -${lossStr}bb${freqs.Call > 0 ? ` (${freqs.Call}% secondary mix)` : ' by missing value/fold equity and inviting squeezes'}.`
        : `Calling ${sizing.openStr} with ${handCode} vs. ${sizing.villainPos} loses -${lossStr}bb due to domination and poor equity realization.`;
  }

  return deltaNote ? `${deltaNote} ${gto.reason}` : gto.reason;
}

function getNLHGTOAction(r1Desc, r2Desc, position, scenario, stackDepth, villainPos = null) {
  const handCode = getNLHHandCode(r1Desc, r2Desc);
  const sizing = getPreflopSizingInfo(position, villainPos, scenario, stackDepth);

  if (sizing.isRFI) {
    const rfi = getCompiledRFIEntry(stackDepth, position);
    let primary = 'Fold';
    let freqs = { Raise: 0, Fold: 100 };
    if (rfi.pure.has(handCode)) {
      primary = 'Raise';
      freqs = { Raise: 100, Fold: 0 };
    } else if (rfi.mixed.has(handCode)) {
      primary = 'Raise';
      freqs = { Raise: 65, Fold: 35 };
    }
    const evLossMap = computePreflopEVLossMap(r1Desc, r2Desc, handCode, sizing, stackDepth, primary, freqs);
    const reason = buildPreflopReason(r1Desc, r2Desc, handCode, sizing, stackDepth, primary, freqs);
    return { primary, freqs, evLossMap, reason, handCode, sizing, stackDepth };
  }

  const vsRfi = getCompiledVsRFIEntry(stackDepth, position, sizing.villainPos);
  let primary = 'Fold';
  let freqs = { '3-Bet': 0, Call: 0, Fold: 100 };

  if (vsRfi.threeBet.has(handCode)) {
    primary = '3-Bet';
    freqs = { '3-Bet': 100, Call: 0, Fold: 0 };
  } else if (vsRfi.mixedThreeBetCall.has(handCode)) {
    primary = '3-Bet';
    freqs = { '3-Bet': 70, Call: 30, Fold: 0 };
  } else if (vsRfi.mixedThreeBetFold.has(handCode)) {
    primary = '3-Bet';
    freqs = { '3-Bet': 65, Call: 0, Fold: 35 };
  } else if (vsRfi.call.has(handCode)) {
    primary = 'Call';
    freqs = { '3-Bet': 0, Call: 100, Fold: 0 };
  }

  const evLossMap = computePreflopEVLossMap(r1Desc, r2Desc, handCode, sizing, stackDepth, primary, freqs);
  const reason = buildPreflopReason(r1Desc, r2Desc, handCode, sizing, stackDepth, primary, freqs);
  return { primary, freqs, evLossMap, reason, handCode, sizing, stackDepth };
}

function analyzePLOHand(cards, position = 'CO') {
  const sorted = [...cards].sort((a, b) => b.rankIdx - a.rankIdx);
  const suitCounts = {};
  const rankCounts = {};
  sorted.forEach((c) => {
    suitCounts[c.suit] = (suitCounts[c.suit] || 0) + 1;
    rankCounts[c.rankIdx] = (rankCounts[c.rankIdx] || 0) + 1;
  });

  const suitVals = Object.values(suitCounts).sort((a, b) => b - a);
  const isDoubleSuited = suitVals[0] === 2 && suitVals[1] === 2;
  const isSingleSuited = suitVals[0] === 2 && suitVals[1] === 1;
  const isTripleSuited = suitVals[0] === 3;
  const isRainbow = suitVals[0] === 1;

  const aceCards = sorted.filter((c) => c.rankIdx === 12);
  const hasNutSuit = aceCards.some((ac) => suitCounts[ac.suit] === 2);

  const pairEntries = Object.entries(rankCounts)
    .filter(([, c]) => c >= 2)
    .map(([r, c]) => ({ r: Number(r), c }))
    .sort((a, b) => b.r - a.r);

  const hasAA = pairEntries.some((p) => p.r === 12 && p.c === 2);
  const hasKK = pairEntries.some((p) => p.r === 11 && p.c === 2);
  const isDoublePaired = pairEntries.length === 2;
  const isTripsOrQuads = pairEntries.some((p) => p.c >= 3);

  const uniqueRanks = [...new Set(sorted.map((c) => c.rankIdx))].sort((a, b) => b - a);
  const totalSpan = uniqueRanks.length === 4 ? uniqueRanks[0] - uniqueRanks[3] : 99;
  const isRundown = uniqueRanks.length === 4 && totalSpan <= 4;
  const isTightConnected = uniqueRanks.length === 4 && totalSpan <= 5;
  const hasDangler = uniqueRanks.length === 4 && uniqueRanks[2] - uniqueRanks[3] >= 4 && !hasAA;

  let score = 32;
  const badges = [];

  if (isDoubleSuited) { score += 20; badges.push({ label: 'Double-Suited' }); }
  else if (isSingleSuited) { score += 9; badges.push({ label: 'Single-Suited' }); }
  else if (isTripleSuited) { score -= 4; badges.push({ label: 'Triple-Suited' }); }
  else if (isRainbow) { score -= 10; badges.push({ label: 'Rainbow' }); }

  if (hasNutSuit) { score += 11; badges.push({ label: 'Nut Flush Potential' }); }
  if (hasAA) { score += 32; badges.push({ label: 'Pocket Aces' }); }
  else if (hasKK) { score += 20; badges.push({ label: 'Pocket Kings' }); }
  else if (isDoublePaired) { score += 14; badges.push({ label: 'Double-Paired' }); }
  if (isTripsOrQuads) { score -= 22; badges.push({ label: 'Dead Outs (Trips)' }); }
  if (isRundown) { score += 22; badges.push({ label: totalSpan === 3 ? '0-Gap Rundown' : '1-Gap Rundown' }); }
  else if (isTightConnected) { score += 12; badges.push({ label: 'Connected' }); }
  if (hasDangler) { score -= 11; badges.push({ label: 'Dangler' }); }

  const highCards = sorted.filter((c) => c.rankIdx >= 8).length;
  score = Math.max(5, Math.min(100, Math.round(score + highCards * 3.5)));

  const openThreshold = { UTG: 65, HJ: 59, CO: 53, BTN: 45, SB: 48, BB: 42 }[position] || 55;
  let optimal = 'Fold';
  if (score >= 78) optimal = '3-Bet';
  else if (score >= openThreshold) optimal = 'Raise';
  else if (score >= openThreshold - 10 && (position === 'BTN' || position === 'BB')) optimal = 'Call';

  const reason =
    optimal === '3-Bet'
      ? `Elite PLO structure (${score}/100). High nut potential and equity realization justify building the pot.`
      : optimal === 'Raise'
      ? `Solid ${position} open (${score}/100). Strong coordination between suits, connectivity, and high cards.`
      : optimal === 'Call'
      ? `Playable speculative hand (${score}/100) that realizes equity well in ${position} without bloating the pot.`
      : `Disconnected or low-nut structure (${score}/100). Playing from ${position} leads to dominated draws.`;

  return { score, badges, optimal, reason };
}

/* ============================================================================
5. UPGRADED v2.1 POSTFLOP ENGINE (POSITION, PRIOR ACTION, DRAWS & EXPLOITS)
   ============================================================================ */

function analyzeBoardTexture(board) {
  const suitCounts = {};
  const rankCounts = {};
  board.forEach((c) => {
    suitCounts[c.suit] = (suitCounts[c.suit] || 0) + 1;
    rankCounts[c.rankIdx] = (rankCounts[c.rankIdx] || 0) + 1;
  });
  const maxSuit = Math.max(...Object.values(suitCounts));
  const maxRank = Math.max(...Object.values(rankCounts));
  const sortedRanks = [...new Set(board.map((c) => c.rankIdx))].sort((a, b) => b - a);
  const broadways = board.filter((c) => c.rankIdx >= 8).length;
  const span = sortedRanks.length >= 3 ? sortedRanks[0] - sortedRanks[2] : 10;

  const tags = [];
  if (maxSuit >= 3) tags.push('Monotone');
  else if (maxSuit === 2) tags.push('Two-Tone');
  else tags.push('Rainbow');
  if (maxRank >= 2) tags.push('Paired');
  if (broadways >= 2) tags.push('Broadway');
  if (span <= 4 && maxRank === 1) tags.push('Wet');
  else if (maxSuit === 1 && span >= 6) tags.push('Dry');
  return tags;
}

/**
 * Evaluates exact made-hand tier AND flush/straight draw equity for both NLH and PLO,
 * properly accounting for paired/trips/made boards and Hero's true hole-card kicker.
 */
function analyzePostflopStrength(variant, heroHole, board, evalRes) {
  const bRankCounts = {};
  board.forEach((c) => { bRankCounts[c.rankIdx] = (bRankCounts[c.rankIdx] || 0) + 1; });
  const hRankCounts = {};
  heroHole.forEach((c) => { hRankCounts[c.rankIdx] = (hRankCounts[c.rankIdx] || 0) + 1; });

  const boardRanksDesc = [...board].map((c) => c.rankIdx).sort((a, b) => b - a);
  const topBoardRank = boardRanksDesc[0];
  const secondBoardRank = boardRanksDesc[1] ?? -1;
  const unpairedBoardRanksDesc = [...new Set(board.filter((c) => bRankCounts[c.rankIdx] === 1).map((c) => c.rankIdx))].sort((a, b) => b - a);
  const isRiver = board.length === 5;

  // Draw detection (only relevant on Flop & Turn)
  let hasFlushDraw = false;
  let hasNutFlushDraw = false;
  let hasStraightDraw = false;
  const drawTags = [];

  if (!isRiver) {
    const boardSuits = {};
    board.forEach((c) => { boardSuits[c.suit] = (boardSuits[c.suit] || 0) + 1; });
    const holeSuits = {};
    heroHole.forEach((c) => { holeSuits[c.suit] = (holeSuits[c.suit] || 0) + 1; });

    for (const s of SUITS) {
      const bCnt = boardSuits[s] || 0;
      const hCnt = holeSuits[s] || 0;
      const validFD =
        variant === 'PLO'
          ? hCnt >= 2 && bCnt >= 2 && evalRes.category < 5
          : hCnt + bCnt === 4 && hCnt >= 1 && evalRes.category < 5;
      if (validFD) {
        hasFlushDraw = true;
        if (heroHole.some((c) => c.suit === s && c.rankIdx === 12)) hasNutFlushDraw = true;
      }
    }

    // 4-card straight window check (requires Hero to contribute at least 1 non-duplicate rank)
    const holeRankSet = new Set(heroHole.map((c) => c.rankIdx));
    const boardRankSet = new Set(board.map((c) => c.rankIdx));

    for (let low = -1; low <= 8; low++) {
      const hInWin = new Set();
      const bInWin = new Set();
      const combined = new Set();
      let heroAddsNewRank = false;
      for (let r = low; r < low + 5; r++) {
        const mapped = r === -1 ? 12 : r;
        const inH = holeRankSet.has(mapped);
        const inB = boardRankSet.has(mapped);
        if (inH) hInWin.add(r);
        if (inB) bInWin.add(r);
        if (inH || inB) combined.add(r);
        if (inH && !inB) heroAddsNewRank = true;
      }
      const validSD =
        variant === 'PLO'
          ? combined.size >= 4 && hInWin.size >= 2 && bInWin.size >= 2 && heroAddsNewRank
          : combined.size >= 4 && hInWin.size >= 1 && heroAddsNewRank;
      if (validSD && evalRes.category < 4) {
        hasStraightDraw = true;
        break;
      }
    }

    if (hasNutFlushDraw) drawTags.push('Nut Flush Draw');
    else if (hasFlushDraw) drawTags.push('Flush Draw');
    if (hasStraightDraw) drawTags.push(variant === 'PLO' ? 'Wrap / Straight Draw' : 'Straight Draw');
  }

  const isComboDraw = hasFlushDraw && hasStraightDraw;
  const hasAnyDraw = hasFlushDraw || hasStraightDraw;
  const isPlayingBoardNLH = variant === 'NLH' && isRiver && evaluate5(board).score === evalRes.score;

  // Determine whether Hero actually holds a real made hand above the board
  let tier = null;
  let detailLabel = evalRes.label;
  let heroHasRealPairOrBetter = false;

  if (isPlayingBoardNLH && evalRes.category >= 4) {
    tier = 'medium';
    detailLabel = `Playing the Board (${evalRes.label})`;
    heroHasRealPairOrBetter = true;
  } else if (evalRes.category >= 4) {
    tier = 'monster';
    heroHasRealPairOrBetter = true;
  } else if (evalRes.category === 3) {
    const tripRank = evalRes.tiebreakers[0];
    if ((bRankCounts[tripRank] || 0) >= 3 && (hRankCounts[tripRank] || 0) === 0) {
      detailLabel = 'Board Trips (High Card)';
    } else {
      tier = 'monster';
      detailLabel = (hRankCounts[tripRank] || 0) >= 2 ? 'Set' : 'Trips';
      heroHasRealPairOrBetter = true;
    }
  } else if (evalRes.category === 2) {
    const hiPair = evalRes.tiebreakers[0];
    const loPair = evalRes.tiebreakers[1];
    const heroHasHi = (hRankCounts[hiPair] || 0) >= 1;
    const heroHasLo = (hRankCounts[loPair] || 0) >= 1;
    const boardHasHiPair = (bRankCounts[hiPair] || 0) >= 2;
    const boardHasLoPair = (bRankCounts[loPair] || 0) >= 2;

    if (!heroHasHi && !heroHasLo) {
      detailLabel = 'Board Two Pair (High Card)';
    } else if (!boardHasHiPair && !boardHasLoPair) {
      tier = 'strong';
      detailLabel = 'Two Pair';
      heroHasRealPairOrBetter = true;
    } else {
      const heroPairRank = !boardHasHiPair ? hiPair : loPair;
      const isPocketPair = (hRankCounts[heroPairRank] || 0) >= 2;
      if (isPocketPair && heroPairRank > topBoardRank) {
        tier = 'strong';
        detailLabel = 'Overpair (Board Paired)';
      } else if (heroPairRank === unpairedBoardRanksDesc[0] && heroPairRank >= topBoardRank) {
        tier = 'strong';
        detailLabel = 'Two Pair (Top Pair + Board Pair)';
      } else {
        tier = 'medium';
        detailLabel = 'Two Pair (Board Paired)';
      }
      heroHasRealPairOrBetter = true;
    }
  } else if (evalRes.category === 1) {
    const pairRank = evalRes.tiebreakers[0];
    const heroKickers = heroHole.filter((c) => c.rankIdx !== pairRank).map((c) => c.rankIdx);
    const kicker = heroKickers.length ? Math.max(...heroKickers) : 0;
    const isBoardPairOnly = (bRankCounts[pairRank] || 0) >= 2 && (hRankCounts[pairRank] || 0) === 0;

    if (isBoardPairOnly) {
      detailLabel = heroHole.some((c) => c.rankIdx === 12) ? 'Ace-High (Board Paired)' : 'High Card (Board Paired)';
    } else {
      heroHasRealPairOrBetter = true;
      const isPocketPair = (hRankCounts[pairRank] || 0) >= 2;
      if (isPocketPair && pairRank > topBoardRank) {
        tier = 'strong';
        detailLabel = 'Overpair';
      } else if (pairRank === topBoardRank) {
        tier = kicker >= 9 || (variant === 'NLH' && kicker >= 8) ? 'strong' : 'medium';
        detailLabel = tier === 'strong' ? 'Top Pair (Good Kicker)' : 'Top Pair (Weak Kicker)';
      } else if (pairRank >= secondBoardRank) {
        tier = 'medium';
        detailLabel = 'Second / Middle Pair';
      } else {
        tier = 'weakPair';
        detailLabel = 'Low / Bottom Pair';
      }
    }
  }

  const hasStrongDraw = isComboDraw || hasNutFlushDraw || (hasFlushDraw && heroHasRealPairOrBetter);

  if (!tier) {
    if (hasStrongDraw) {
      tier = 'strongDraw';
      detailLabel = isComboDraw ? 'Combo Draw' : 'Nut Flush Draw';
    } else if (hasAnyDraw) {
      tier = 'weakDraw';
      detailLabel = hasFlushDraw ? 'Flush Draw' : 'Straight Draw';
    } else {
      tier = 'air';
      if (evalRes.category === 0) {
        const hasAce = heroHole.some((c) => c.rankIdx === 12);
        detailLabel = hasAce ? 'Ace-High' : 'Unimproved High Card';
      }
    }
  }

  return { tier, detailLabel, drawTags, hasStrongDraw, hasAnyDraw };
}

/**
 * Generates a fully configured v2.1 Postflop Lab spot with:
 * - Strict Hero/Villain positions & IP/OOP order
 * - Preflop + Prior-Street + Current-Street action log synced with pot/SPR
 * - Context-aware legal actions (respecting PLO Pot-Limit max raise cap & stack caps)
 * - GTO Baseline (including OOP check-to-PFR discipline) + Exploitative Engine
 */
function generatePostflopSpot(variant = 'NLH', rng = Math.random, config = {}) {
  const {
    heroPosSetting = 'Random',
    villainPosSetting = 'Random',
    villainStyle = 'gto',
    streetSetting = 'All',
    nodeSetting = 'Auto',
  } = config;

  // 1. Resolve Hero & Villain positions (never equal)
  let heroPos = heroPosSetting === 'Random' ? POSTFLOP_ORDER[Math.floor(rng() * POSTFLOP_ORDER.length)] : heroPosSetting;
  let villainPos = villainPosSetting === 'Random' ? POSTFLOP_ORDER[Math.floor(rng() * POSTFLOP_ORDER.length)] : villainPosSetting;
  if (heroPos === villainPos) {
    const others = POSTFLOP_ORDER.filter((p) => p !== heroPos);
    villainPos = others[Math.floor(rng() * others.length)];
  }

  // Strict postflop order: SB -> BB -> UTG -> HJ -> CO -> BTN
  const heroPostIdx = POSTFLOP_ORDER.indexOf(heroPos);
  const villainPostIdx = POSTFLOP_ORDER.indexOf(villainPos);
  const heroIsIP = heroPostIdx > villainPostIdx;

  // Determine Preflop Aggressor (PFR) realistically based on preflop order
  const heroPreIdx = PREFLOP_ORDER.indexOf(heroPos);
  const villainPreIdx = PREFLOP_ORDER.indexOf(villainPos);
  let pfr = 'hero';
  let is3BetPot = false;

  if (heroPos === 'BB') {
    pfr = rng() < 0.78 ? 'villain' : 'hero';
    if (pfr === 'hero') is3BetPot = true;
  } else if (villainPos === 'BB') {
    pfr = rng() < 0.78 ? 'hero' : 'villain';
    if (pfr === 'villain') is3BetPot = true;
  } else {
    const heroOpenedFirst = heroPreIdx < villainPreIdx;
    if (rng() < 0.25) {
      is3BetPot = true;
      pfr = heroOpenedFirst ? 'villain' : 'hero';
    } else {
      pfr = heroOpenedFirst ? 'hero' : 'villain';
    }
  }

  // 2. Deal Hero Hole & Board
  const deck = shuffleDeck(createDeck(), rng);
  const holeCount = variant === 'PLO' ? 4 : 2;
  const heroHole = deck.slice(0, holeCount);
  const streets = ['Flop', 'Turn', 'River'];
  const street = streetSetting === 'All' ? streets[Math.floor(rng() * 3)] : streetSetting;
  const boardLen = street === 'Flop' ? 3 : street === 'Turn' ? 4 : 5;
  const board = deck.slice(holeCount, holeCount + boardLen);

  // 3. Archetype, Action Timeline, Pot & SPR (strictly synced)
  const profile = BOT_PROFILES[villainStyle] || BOT_PROFILES.gto;
  const basePot = is3BetPot ? 18 : 6;
  let pot = basePot;

  const preflopSummary = is3BetPot
    ? pfr === 'hero'
      ? `Hero (${heroPos}) 3-bet to 9bb · Villain (${villainPos}) called · Pot ${basePot}bb · 100bb eff`
      : `Villain (${villainPos}) 3-bet to 9bb · Hero (${heroPos}) called · Pot ${basePot}bb · 100bb eff`
    : pfr === 'hero'
    ? `Hero (${heroPos}) opened 2.5bb · Villain (${villainPos}) called · Pot ${basePot}bb · 100bb eff`
    : `Villain (${villainPos}) opened 2.5bb · Hero (${heroPos}) called · Pot ${basePot}bb · 100bb eff`;

  let node = nodeSetting;
  if (node === 'Auto') {
    const villainBetBias = villainStyle === 'lag' ? 0.68 : villainStyle === 'station' ? 0.34 : villainStyle === 'nit' ? 0.38 : 0.52;
    const pfrBias = pfr === 'villain' ? 0.14 : -0.14;
    node = rng() < Math.max(0.2, Math.min(0.85, villainBetBias + pfrBias)) ? 'facing_bet' : 'checked_to';
  }

  const priorSteps = [];
  let villainBetPct = 0;
  let villainBetBB = 0;
  let currentStreetAction = '';
  const growPot = (pct) => { pot = Math.round(pot * (1 + (pct / 100) * 2) * 2) / 2; };

  if (street === 'Turn') {
    if (heroIsIP) {
      if (pfr === 'hero') {
        priorSteps.push(`Flop: Villain (${villainPos}) checked → Hero (${heroPos}) bet 33% → Villain called`);
        growPot(33);
      } else {
        priorSteps.push(`Flop: Villain (${villainPos}) checked → Hero (${heroPos}) checked back`);
      }
    } else if (node === 'checked_to') {
      priorSteps.push(`Flop: Hero (${heroPos}) checked → Villain (${villainPos}) checked back`);
    } else {
      priorSteps.push(`Flop: Hero (${heroPos}) checked → Villain (${villainPos}) bet 33% → Hero called`);
      growPot(33);
    }
  } else if (street === 'River') {
    if (heroIsIP) {
      priorSteps.push(`Flop: Villain (${villainPos}) checked → Hero (${heroPos}) bet 33% → Villain called`);
      growPot(33);
      priorSteps.push(`Turn: Villain (${villainPos}) checked → Hero (${heroPos}) checked back`);
    } else {
      priorSteps.push(`Flop: Hero (${heroPos}) checked → Villain (${villainPos}) bet 33% → Hero called`);
      growPot(33);
      if (node === 'checked_to') {
        priorSteps.push(`Turn: Hero (${heroPos}) checked → Villain (${villainPos}) checked back`);
      } else {
        priorSteps.push(`Turn: Hero (${heroPos}) checked → Villain (${villainPos}) bet 66% → Hero called`);
        growPot(66);
      }
    }
  }

  const effStack = Math.max(15, Math.round((100 - pot / 2) * 2) / 2);
  const spr = Number((effStack / Math.max(1, pot)).toFixed(1));

  if (node === 'facing_bet') {
    const sizePool =
      villainStyle === 'lag'
        ? [50, 66, 75, 100]
        : villainStyle === 'station'
        ? [33, 50, 66]
        : villainStyle === 'nit'
        ? [50, 66, 75]
        : [33, 50, 66, 75];
    villainBetPct = sizePool[Math.floor(rng() * sizePool.length)];
    villainBetBB = Number(Math.min(effStack, (pot * villainBetPct) / 100).toFixed(1));
    villainBetPct = Math.round((villainBetBB / Math.max(1, pot)) * 100);

    let betVerb;
    if (!heroIsIP) {
      betVerb = pfr === 'villain' ? (street === 'Flop' ? 'C-Bets' : 'barrels') : 'stabs';
      currentStreetAction = `${street}: Hero (${heroPos} · OOP) checks → Villain (${villainPos} · ${profile.name}) ${betVerb} ${villainBetPct}% pot (${villainBetBB}bb). Action on Hero!`;
    } else {
      betVerb = pfr === 'villain' ? (street === 'Flop' ? 'C-Bets' : 'barrels') : street === 'Flop' ? 'Donk-Leads' : 'leads';
      currentStreetAction = `${street}: Villain (${villainPos} · OOP · ${profile.name}) ${betVerb} ${villainBetPct}% pot (${villainBetBB}bb) into you. Action on Hero (IP)!`;
    }
  } else if (!heroIsIP) {
    if (street === 'Flop' && pfr === 'hero') {
      currentStreetAction = `${street}: Action is on Hero (${heroPos} · OOP) first to act as the preflop aggressor vs Villain (${villainPos} · ${profile.name}).`;
    } else if (street === 'Flop') {
      currentStreetAction = `${street}: Action is on Hero (${heroPos} · OOP) first to act against preflop raiser Villain (${villainPos} · ${profile.name}).`;
    } else {
      currentStreetAction = `${street}: Villain (${villainPos} · ${profile.name}) checked back the previous street → Action is on Hero (${heroPos} · OOP) first to act (probe spot).`;
    }
  } else {
    currentStreetAction = `${street}: Villain (${villainPos} · OOP · ${profile.name}) checks to you. Action on Hero (IP)!`;
  }

  // 4. Board Texture & Hand Evaluation
  const textures = analyzeBoardTexture(board);
  const evalRes = evaluateHand(variant, heroHole, board);
  const strength = analyzePostflopStrength(variant, heroHole, board, evalRes);

  const isMonotone = textures.includes('Monotone');
  const isPaired = textures.includes('Paired');
  const isDry = textures.includes('Dry');
  const isWet = textures.includes('Wet');
  const isBroadway = textures.includes('Broadway');
  const isOopFlopVsIpPfr = node === 'checked_to' && !heroIsIP && street === 'Flop' && pfr === 'villain';

  // Range & Nut Advantage Calculation
  let rangeAdvPct = 50;
  if (pfr === 'hero') rangeAdvPct += 12;
  else rangeAdvPct -= 10;
  if (heroIsIP) rangeAdvPct += 5;
  else rangeAdvPct -= 5;
  if (isBroadway || isDry || isPaired) rangeAdvPct += pfr === 'hero' ? 8 : -6;
  if (isWet) rangeAdvPct += pfr === 'hero' ? -6 : 4;
  rangeAdvPct = Math.max(25, Math.min(82, rangeAdvPct));

  let nutAdvPct = 50;
  if (strength.tier === 'monster') nutAdvPct += 24;
  else if (strength.tier === 'strong') nutAdvPct += 12;
  else if (isWet && pfr !== 'hero') nutAdvPct -= 10;
  if (heroIsIP) nutAdvPct += 4;
  nutAdvPct = Math.max(22, Math.min(85, nutAdvPct));

  // 5. Build Legal Context-Aware Actions (deduplicated & PLO pot-limit exact)
  let actions = [];
  let raiseActionLabel = '';
  let maxActionLabel = '';

  if (node === 'checked_to') {
    const bigBetLabel = variant === 'PLO' ? '100% Pot' : '125% Overbet';
    actions = ['Check', '33% Pot', '66% Pot', bigBetLabel];
    maxActionLabel = bigBetLabel;
  } else {
    const callLabel = `Call ${villainBetBB}bb`;
    if (villainBetBB >= effStack) {
      actions = ['Fold', callLabel];
      raiseActionLabel = callLabel;
      maxActionLabel = callLabel;
    } else {
      const threeX = Number(Math.min(effStack, villainBetBB * 3).toFixed(1));
      const maxPloTotal = calculateMaxPotAdditional(pot + villainBetBB, villainBetBB);
      const maxLegal = variant === 'PLO' ? Number(Math.min(effStack, maxPloTotal).toFixed(1)) : effStack;
      maxActionLabel =
        variant === 'PLO'
          ? `Pot Raise (${maxLegal}bb)`
          : `All-In (${maxLegal}bb)`;

      if (threeX >= maxLegal * 0.92) {
        raiseActionLabel = maxActionLabel;
        actions = ['Fold', callLabel, maxActionLabel];
      } else {
        raiseActionLabel = `${!heroIsIP ? 'Check-Raise' : 'Raise'} ${threeX}bb`;
        actions = ['Fold', callLabel, raiseActionLabel, maxActionLabel];
      }
    }
  }

  // 6. Compute GTO Baseline Action
  let gtoAction = actions[0];
  let gtoReason = '';

  if (isOopFlopVsIpPfr) {
    gtoAction = 'Check';
    gtoReason = `OOP on the flop vs. the IP preflop aggressor (${villainPos}), GTO checks nearly 100% of range—even with ${strength.detailLabel}—to protect your checking range and set up check-raises.`;
  } else if (node === 'checked_to') {
    if (strength.tier === 'monster') {
      gtoAction = isDry && street === 'Flop' && heroIsIP ? '33% Pot' : maxActionLabel;
      gtoReason = `Monster hand (${strength.detailLabel}) gives strong nut advantage on ${textures.join(', ')} (SPR ${spr}); ${gtoAction} maximizes EV.`;
    } else if (strength.tier === 'strong') {
      gtoAction = isDry || isPaired ? (heroIsIP && pfr === 'hero' ? '33% Pot' : '66% Pot') : '66% Pot';
      gtoReason = `Strong value (${strength.detailLabel}) plays cleanly for ${gtoAction} to charge draws and extract from worse pairs.`;
    } else if (strength.tier === 'strongDraw') {
      gtoAction = '66% Pot';
      gtoReason = `High-equity semi-bluff (${strength.detailLabel}) benefits from fold equity plus strong nut-equity realization via ${gtoAction}.`;
    } else if (strength.tier === 'medium') {
      if (heroIsIP && pfr === 'hero' && (isDry || isPaired) && street === 'Flop') {
        gtoAction = '33% Pot';
        gtoReason = `With IP range advantage on a ${textures.join(', ')} flop, a small 33% range C-bet denies equity cheaply.`;
      } else {
        gtoAction = 'Check';
        gtoReason = `Medium showdown value (${strength.detailLabel}) prefers pot control (${heroIsIP ? 'checking back' : 'checking OOP'}) to protect your checking range.`;
      }
    } else if (strength.tier === 'weakPair') {
      gtoAction = 'Check';
      gtoReason = `${strength.detailLabel} has modest showdown value but struggles against raises—checking realizes equity best.`;
    } else if (strength.tier === 'weakDraw') {
      gtoAction = heroIsIP && pfr === 'hero' && (isDry || isBroadway) && street !== 'River' ? '33% Pot' : 'Check';
      gtoReason = gtoAction === '33% Pot'
        ? `IP range advantage on a ${textures.join(', ')} board lets you semi-bluff ${strength.detailLabel} profitably for 33% pot.`
        : `Low-equity draw (${strength.detailLabel}) ${heroIsIP ? 'takes a free card IP' : 'checks OOP to avoid getting raised off equity'}.`;
    } else {
      if (heroIsIP && pfr === 'hero' && isDry && isBroadway && street === 'Flop') {
        gtoAction = '33% Pot';
        gtoReason = `High-frequency small 33% range C-bet prints EV on dry Broadway flops where the IP preflop aggressor dominates range advantage.`;
      } else {
        gtoAction = 'Check';
        gtoReason = `${strength.detailLabel} lacks sufficient equity or range advantage on ${textures.join(', ')}—checking preserves chips.`;
      }
    }
  } else {
    const callLabel = actions[1];
    const facingBig = villainBetPct >= 66;
    if (strength.tier === 'monster') {
      gtoAction = facingBig && (isWet || street === 'River') ? maxActionLabel : raiseActionLabel;
      gtoReason = `Holding ${strength.detailLabel} facing a ${villainBetPct}% bet justifies fast-playing with ${gtoAction} to get stacks in.`;
    } else if (strength.tier === 'strong') {
      gtoAction = !facingBig && isWet && street !== 'River' && raiseActionLabel !== callLabel ? raiseActionLabel : callLabel;
      gtoReason = gtoAction === callLabel
        ? `${strength.detailLabel} comfortably defends as a ${callLabel} against a ${villainBetPct}% sizing while keeping Villain's bluffs in.`
        : `${strength.detailLabel} can raise a small ${villainBetPct}% bet for value and protection on a wet board.`;
    } else if (strength.tier === 'strongDraw') {
      gtoAction = !facingBig && street === 'Flop' && raiseActionLabel !== callLabel ? raiseActionLabel : callLabel;
      gtoReason = gtoAction === callLabel
        ? `Strong equity (${strength.detailLabel}) easily clears pot-odds break-even (~${Math.round((villainBetPct / (100 + 2 * villainBetPct)) * 100)}%) to call.`
        : `Semi-bluff raising ${strength.detailLabel} against a small ${villainBetPct}% stab applies maximum fold pressure.`;
    } else if (strength.tier === 'medium') {
      gtoAction = villainBetPct >= 80 && (isMonotone || isWet) ? 'Fold' : callLabel;
      gtoReason = gtoAction === callLabel
        ? `${strength.detailLabel} is a solid MDF bluff-catcher facing ${villainBetPct}% pot.`
        : `Facing a polarized large ${villainBetPct}% bet on a dynamic ${textures.join(', ')} texture, ${strength.detailLabel} falls below calling threshold.`;
    } else if (strength.tier === 'weakPair' || strength.tier === 'weakDraw') {
      gtoAction = villainBetPct <= 35 && street !== 'River' ? callLabel : 'Fold';
      gtoReason = gtoAction === callLabel
        ? `Cheap ${villainBetPct}% sizing gives immediate odds to peel with ${strength.detailLabel}.`
        : `${strength.detailLabel} does not have enough equity or implied odds against a ${villainBetPct}% sizing—fold.`;
    } else {
      gtoAction = 'Fold';
      gtoReason = `${strength.detailLabel} misses the board with insufficient equity vs Villain's ${villainBetPct}% bet; clean fold.`;
    }
  }

  // 7. Apply Exploitative Archetype Adjustment
  let optimal = gtoAction;
  let exploitNote = '';

  if (villainStyle === 'nit') {
    if (node === 'checked_to') {
      if ((strength.tier === 'air' || strength.tier === 'weakDraw') && !isMonotone && street !== 'River' && !isOopFlopVsIpPfr) {
        optimal = '33% Pot';
        exploitNote = `Exploit vs The Nit (68% Fold-to-CB): Auto-profit by stabbing 33% pot with ${strength.detailLabel}—Nits massively over-fold unimproved hands.`;
      } else if (strength.tier === 'monster' && optimal === maxActionLabel) {
        optimal = '66% Pot';
        exploitNote = `Exploit vs The Nit: Size down slightly to 66% pot so their tight medium pairs still call rather than snap-folding to an overbet.`;
      }
    } else {
      if (villainBetPct >= 50 && (strength.tier === 'medium' || strength.tier === 'weakPair' || strength.tier === 'weakDraw')) {
        optimal = 'Fold';
        exploitNote = `Exploit vs The Nit (13% VPIP · 8% Bluff): Their ${villainBetPct}% bet is heavily value-weighted. Over-fold bluff-catchers like ${strength.detailLabel}.`;
      } else if (strength.tier === 'strong' && optimal === raiseActionLabel && actions[1] !== optimal) {
        optimal = actions[1];
        exploitNote = `Exploit vs The Nit: Flat-call instead of raising—raising isolates you against a Nit's nutted sets/two-pairs.`;
      }
    }
  } else if (villainStyle === 'station') {
    if (node === 'checked_to') {
      if (strength.tier === 'air' || strength.tier === 'weakDraw') {
        optimal = 'Check';
        exploitNote = `Exploit vs Calling Station (24% Fold-to-CB): Never bluff low-equity ${strength.detailLabel} into a player who refuses to fold.`;
      } else if (strength.tier === 'monster') {
        optimal = maxActionLabel;
        exploitNote = `Exploit vs Calling Station: ${isOopFlopVsIpPfr ? 'Donk-lead' : 'Size UP to'} ${maxActionLabel}! Stations check back too often and call inelastic ranges.`;
      } else if (strength.tier === 'strong') {
        optimal = variant === 'PLO' ? '100% Pot' : '66% Pot';
        exploitNote = `Exploit vs Calling Station: ${isOopFlopVsIpPfr ? 'Exploitative value-lead' : 'Size UP your value bet'} (${optimal})—stations happily call larger sizings with worse pairs and weak draws.`;
      } else if (strength.tier === 'medium' && !isOopFlopVsIpPfr) {
        optimal = '66% Pot';
        exploitNote = `Exploit vs Calling Station: Value-bet thinner (${strength.detailLabel}) for 66% pot instead of checking—they pay off with worse pairs and Ace-high.`;
      }
    } else {
      if (villainBetPct >= 66 && (strength.tier === 'medium' || strength.tier === 'weakPair')) {
        optimal = 'Fold';
        exploitNote = `Exploit vs Calling Station: Passive stations rarely bluff large sizings (${villainBetPct}%). Make an exploitative fold with ${strength.detailLabel}.`;
      } else if (strength.tier === 'strongDraw' && optimal === raiseActionLabel && actions[1] !== optimal) {
        optimal = actions[1];
        exploitNote = `Exploit vs Calling Station: Just Call with your draw—semi-bluff raising loses EV when Villain never folds.`;
      }
    }
  } else if (villainStyle === 'lag') {
    if (node === 'checked_to') {
      if ((strength.tier === 'monster' || (!heroIsIP && strength.tier === 'strong')) && street !== 'River' && !isWet) {
        optimal = 'Check';
        exploitNote = `Exploit vs LAG Maniac (82% C-Bet/Stab): Check to induce! Trapping ${strength.detailLabel} lets the LAG hang themselves with wide bluffs.`;
      } else if (strength.tier === 'air') {
        optimal = 'Check';
        exploitNote = `Exploit vs LAG Maniac: Avoid thin stabs with air—LAGs attack small bets with aggressive raises.`;
      }
    } else {
      if (strength.tier === 'medium' || (strength.tier === 'weakPair' && villainBetPct <= 66)) {
        optimal = actions[1];
        exploitNote = `Exploit vs LAG Maniac (82% C-Bet): Bluff-catch wider! Call with ${strength.detailLabel} to punish their massively over-bluffed range.`;
      } else if ((strength.tier === 'monster' || strength.tier === 'strongDraw') && raiseActionLabel !== actions[1]) {
        optimal = raiseActionLabel;
        exploitNote = `Exploit vs LAG Maniac: Punish their wide ${villainBetPct}% stab with a ${raiseActionLabel}—forces folds from trash and builds pots vs stubborn calls.`;
      }
    }
  }

  // Guarantee legal action membership
  if (!actions.includes(gtoAction)) gtoAction = actions[0];
  if (!actions.includes(optimal)) optimal = gtoAction;

  const deviatedFromGTO = optimal !== gtoAction;
  const reason = exploitNote || gtoReason;

  // 8. Compute EV Loss Map per Action
  const evLossMap = {};
  const optIdx = actions.indexOf(optimal);
  actions.forEach((a, idx) => {
    if (a === optimal) {
      evLossMap[a] = 0;
    } else if (a === gtoAction && deviatedFromGTO) {
      evLossMap[a] = Number((0.30 + rng() * 0.20).toFixed(2));
    } else if (Math.abs(idx - optIdx) === 1) {
      evLossMap[a] = Number((0.55 + rng() * 0.45).toFixed(2));
    } else {
      evLossMap[a] = Number((1.35 + rng() * 1.45).toFixed(2));
    }
  });

  const leakCategory =
    variant === 'PLO'
      ? 'PLO Postflop Play'
      : villainStyle !== 'gto'
      ? 'Exploitative Postflop'
      : !heroIsIP
      ? 'OOP Postflop Defense'
      : 'IP Postflop C-Betting';

  return {
    variant,
    street,
    node,
    heroHole,
    board,
    heroPos,
    villainPos,
    heroIsIP,
    pfr,
    is3BetPot,
    villainStyle,
    profile,
    pot,
    effStack,
    spr,
    villainBetPct,
    villainBetBB,
    preflopSummary,
    priorSteps,
    currentStreetAction,
    textures,
    handLabel: strength.detailLabel,
    drawTags: strength.drawTags,
    rangeAdvPct,
    nutAdvPct,
    actions,
    optimal,
    gtoAction,
    deviatedFromGTO,
    exploitNote,
    gtoReason,
    evLossMap,
    reason,
    leakCategory,
  };
}

/* ============================================================================
6. MATH BLITZ & BLOCKER PUZZLE GENERATORS
   ============================================================================ */

function generateMathQuestion(category = 'Mixed', rng = Math.random) {
  const cats = ['Outs', 'PotOdds', 'MDF', 'PLOPot'];
  const chosen = category === 'Mixed' ? cats[Math.floor(rng() * cats.length)] : category;

  if (chosen === 'PLOPot') {
    const pot = (Math.floor(rng() * 12) + 4) * 5;
    const lastBet = (Math.floor(rng() * 8) + 2) * 5;
    const callers = rng() > 0.45 ? 1 : 0;
    const trail = callers * lastBet;
    const exact = calculateMaxPotAdditional(pot + lastBet + trail, lastBet);
    const distractors = new Set([exact]);
    const offsets = [-20, -15, -10, -5, 5, 10, 15, 20];
    let guard = 0;
    while (distractors.size < 4 && guard < 50) {
      guard++;
      const off = offsets[Math.floor(rng() * offsets.length)];
      if (exact + off > lastBet) distractors.add(exact + off);
    }
    return {
      category: 'PLO Pot-Limit Math',
      leakCategory: 'PLO Pot-Limit Math',
      prompt: `Pot is $${pot}. Villain bets $${lastBet}${callers ? `, and 1 player calls $${lastBet} (Trail $${trail})` : ''}. Exact Pot-Sized Max Raise total?`,
      options: [...distractors].sort((a, b) => a - b).map((v) => `$${v}`),
      correct: `$${exact}`,
      formula: `3 × $${lastBet} + $${trail} + $${pot} = $${exact}`,
      cards: null,
    };
  }

  if (chosen === 'PotOdds') {
    const pot = (Math.floor(rng() * 10) + 4) * 10;
    const betFrac = [0.25, 0.33, 0.5, 0.75, 1.0, 1.5][Math.floor(rng() * 6)];
    const bet = Math.round(pot * betFrac);
    const exact = Math.round((bet / (pot + 2 * bet)) * 100);
    const distractors = new Set([exact]);
    let guard = 0;
    while (distractors.size < 4 && guard < 50) {
      guard++;
      const cand = Math.max(8, Math.min(48, exact + (Math.floor(rng() * 7) - 3) * 3));
      distractors.add(cand);
    }
    return {
      category: 'Pot Odds Equity',
      leakCategory: 'Pot Odds & MDF',
      prompt: `Pot is $${pot}. Villain bets $${bet}. Minimum equity % needed for a break-even call?`,
      options: [...distractors].sort((a, b) => a - b).map((v) => `${v}%`),
      correct: `${exact}%`,
      formula: `${bet} / (${pot} + ${bet} + ${bet}) = ${exact}%`,
      cards: null,
    };
  }

  if (chosen === 'MDF') {
    const pot = (Math.floor(rng() * 8) + 4) * 10;
    const bet = [Math.round(pot * 0.33), Math.round(pot * 0.5), Math.round(pot * 0.75), pot, Math.round(pot * 1.5)][Math.floor(rng() * 5)];
    const exact = Math.round((pot / (pot + bet)) * 100);
    const distractors = new Set([exact]);
    let guard = 0;
    while (distractors.size < 4 && guard < 50) {
      guard++;
      const cand = Math.max(20, Math.min(85, exact + (Math.floor(rng() * 7) - 3) * 5));
      distractors.add(cand);
    }
    return {
      category: 'MDF',
      leakCategory: 'Pot Odds & MDF',
      prompt: `Pot is $${pot}. Villain bets $${bet}. What is your Minimum Defense Frequency (MDF)?`,
      options: [...distractors].sort((a, b) => a - b).map((v) => `${v}%`),
      correct: `${exact}%`,
      formula: `${pot} / (${pot} + ${bet}) = ${exact}%`,
      cards: null,
    };
  }

  const scenarios = [
    { name: 'Flush Draw (Flop)', hole: ['As', 'Qs'], board: ['Ks', '7s', '2d'], exact: 36, formula: '9 outs × 4 (Flop) ≈ 36%' },
    { name: 'OESD (Turn)', hole: ['Jh', 'Th'], board: ['9c', '8d', '2s', 'Kc'], exact: 16, formula: '8 outs × 2 (Turn) ≈ 16%' },
    { name: 'Combo Draw (Flop)', hole: ['Jd', 'Td'], board: ['9d', '8d', '2c'], exact: 54, formula: '15 clean outs ≈ 54% equity' },
    { name: 'Gutshot (Flop)', hole: ['Ah', 'Kh'], board: ['Qc', 'Td', '4s'], exact: 16, formula: '4 outs × 4 (Flop) ≈ 16%' },
    { name: 'Flush Draw (Turn)', hole: ['Ac', '9c'], board: ['Kc', '6c', '3h', '2d'], exact: 18, formula: '9 outs × 2 (Turn) ≈ 18%' },
  ];
  const pick = scenarios[Math.floor(rng() * scenarios.length)];
  const distractors = new Set([pick.exact]);
  let guard = 0;
  while (distractors.size < 4 && guard < 50) {
    guard++;
    const cand = Math.max(8, Math.min(68, pick.exact + (Math.floor(rng() * 7) - 3) * 5));
    distractors.add(cand);
  }
  return {
    category: 'Outs (Rule of 2 & 4)',
    leakCategory: 'Pot Odds & MDF',
    prompt: `${pick.name}. Using Rule of 2 & 4, approximate equity to hit?`,
    options: [...distractors].sort((a, b) => a - b).map((v) => `${v}%`),
    correct: `${pick.exact}%`,
    formula: pick.formula,
    cards: { hole: pick.hole.map(parseCard), board: pick.board.map(parseCard) },
  };
}

const BLOCKER_SCENARIOS = [
  {
    variant: 'NLH', street: 'River', heroHole: ['As', 'Kc'], board: ['Qs', '9s', '4s', '2d', '7h'],
    line: 'Villain (BTN) checks flop, calls turn, and overbets 125% pot on the river.',
    prompt: 'You hold A♠ K♣ on a 3-spade board. Based on card removal, highest-EV play?',
    options: ['Bluff-Raise Jam', 'Bluff-Catch (Call)', 'Fold', 'Min-Click'],
    optimal: 'Bluff-Raise Jam',
    blocked: ['All Nut Flushes (A♠ x♠)'], unblocked: ['Missed heart/diamond draws', 'K♠/J♠ second flushes'],
    reason: 'Holding the A♠ removes every Nut Flush combo from Villain’s range, making A♠ K♣ the premier river bluff-raise.',
  },
  {
    variant: 'NLH', street: 'River', heroHole: ['Kd', 'Qc'], board: ['Qh', 'Jh', '8c', '3d', '2h'],
    line: 'Villain (CO) barrels Flop 66%, Turn 75%, and Jams River.',
    prompt: 'You hold Top Pair (K♦ Q♣) with no heart. Best decision?',
    options: ['Bluff-Catch (Call)', 'Fold', 'Bluff-Raise', 'Value-Bet'],
    optimal: 'Fold',
    blocked: ['K♦/Q♣ missed broadway bluffs'], unblocked: ['All Nut & High Flushes (A♥x♥, K♥x♥)'],
    reason: 'You unblock all of Villain’s value flushes while blocking missed KQ/KT/QJ bluffs—textbook river fold.',
  },
  {
    variant: 'PLO', street: 'River', heroHole: ['Ah', 'Kh', 'Qd', 'Jc'], board: ['Th', '9h', '4h', '4c', '2s'],
    line: 'Villain (BB) leads 75% pot on the river after checking turn.',
    prompt: 'Which critical nut combos does your PLO hand (A♥ K♥ Q♦ J♣) block?',
    options: ['Nut & 2nd Nut Flushes (A♥x♥, K♥x♥)', 'Full Houses (TT, 99, 44)', 'Only Straight Draws', 'None of Villain’s Value'],
    optimal: 'Nut & 2nd Nut Flushes (A♥x♥, K♥x♥)',
    blocked: ['A♥x♥ Nut Flushes', 'K♥x♥ Second Flushes'], unblocked: ['TT / 99 / T4 Full Houses'],
    reason: 'Holding both A♥ and K♥ locks up the top two flush ranks, severely capping Villain’s flush value range.',
  },
  {
    variant: 'NLH', street: 'River', heroHole: ['Ah', 'Jd'], board: ['Ac', 'Tc', '6s', '3d', '2c'],
    line: 'Villain (SB) checks turn and fires 80% pot on the club river.',
    prompt: 'You hold A♥ J♦ (Top Pair, no club). Optimal play?',
    options: ['Bluff-Catch (Call)', 'Fold', 'Bluff-Raise', 'Value-Raise'],
    optimal: 'Bluff-Catch (Call)',
    blocked: ['Two Pair combos (AT, A6)'], unblocked: ['Missed QJ/KJ/98 straight draws'],
    reason: 'You block Villain’s Ace-high value hands while unblocking missed straight draws; calling beats river bluffs.',
  },
  {
    variant: 'PLO', street: 'River', heroHole: ['As', 'Ks', 'Jd', 'Tc'], board: ['Qh', '9d', '8c', '3s', '2h'],
    line: 'Villain checks to you on the river in a 3-bet pot.',
    prompt: 'You hold A♠ K♠ J♦ T♣ (Nut Straight with J-T). Optimal play?',
    options: ['Value-Bet 75% Pot', 'Check Back', 'Bluff-Raise', 'Fold'],
    optimal: 'Value-Bet 75% Pot',
    blocked: ['Other JT Nut Straights'], unblocked: ['Sets (QQ, 99, 88) & Two Pairs'],
    reason: 'You hold the Nut Straight (JT) while unblocking all sets and two-pair hands that will station a 75% pot value bet.',
  },
];
/* ============================================================================
7. SHARED UI: PLAYING CARD, SWIPE HOOK, ARCHETYPE ICON & SVG CHARTS
   ============================================================================ */

function ArchetypeIcon({ styleKey, className = 'w-3.5 h-3.5' }) {
  if (styleKey === 'nit') return <ShieldCheck className={className} />;
  if (styleKey === 'station') return <Eye className={className} />;
  if (styleKey === 'lag') return <Flame className={className} />;
  return <Bot className={className} />;
}

function useSwipe(onSwipeLeft, onSwipeRight, enabled = true) {
  const startX = useRef(null);
  const deltaXRef = useRef(0);
  const [deltaX, setDeltaX] = useState(0);

  const onTouchStart = (e) => {
    if (!enabled) return;
    startX.current = e.touches[0].clientX;
    deltaXRef.current = 0;
  };
  const onTouchMove = (e) => {
    if (!enabled || startX.current === null) return;
    const dx = e.touches[0].clientX - startX.current;
    if (Math.abs(dx) > 12) {
      const clamped = Math.max(-90, Math.min(90, dx));
      deltaXRef.current = clamped;
      setDeltaX(clamped);
    }
  };
  const onTouchEnd = () => {
    if (!enabled || startX.current === null) return;
    if (deltaXRef.current < -55) onSwipeLeft?.();
    else if (deltaXRef.current > 55) onSwipeRight?.();
    startX.current = null;
    deltaXRef.current = 0;
    setDeltaX(0);
  };

  return { handlers: { onTouchStart, onTouchMove, onTouchEnd }, deltaX };
}

function PlayingCard({ card, fourColor = true, size = 'md', faceDown = false }) {
  const sizeClasses = {
    xs: 'w-8 h-11 text-[11px] rounded',
    sm: 'w-[50px] h-[72px] sm:w-14 sm:h-20 text-xs sm:text-sm rounded-md',
    md: 'w-[54px] h-[78px] sm:w-16 sm:h-24 text-sm sm:text-base rounded-lg',
    lg: 'w-[64px] h-[92px] sm:w-20 sm:h-28 text-base sm:text-xl rounded-xl',
  }[size];

  if (faceDown || !card) {
    return (
      <div className={`${sizeClasses} bg-gradient-to-br from-slate-800 via-emerald-950 to-slate-900 border border-emerald-500/40 shadow-lg flex items-center justify-center select-none shrink-0`}>
        <div className="w-4/5 h-4/5 rounded border border-emerald-400/20 bg-[radial-gradient(#10b981_1px,transparent_1px)] [background-size:5px_5px] opacity-40" />
      </div>
    );
  }

  const colorClass = fourColor
    ? { s: 'text-slate-100', h: 'text-rose-500', d: 'text-sky-400', c: 'text-emerald-400' }[card.suit]
    : { s: 'text-slate-100', h: 'text-rose-500', d: 'text-rose-500', c: 'text-slate-100' }[card.suit];

  const borderTint = fourColor
    ? { s: 'border-slate-600/80', h: 'border-rose-500/45', d: 'border-sky-400/45', c: 'border-emerald-400/45' }[card.suit]
    : 'border-slate-600/80';

  const sym = SUIT_SYMBOLS[card.suit];

  return (
    <div className={`${sizeClasses} bg-gradient-to-b from-slate-900 to-[#0B1120] border ${borderTint} shadow-[0_6px_14px_rgba(0,0,0,0.55)] flex flex-col justify-between p-1 sm:p-1.5 select-none shrink-0`}>
      <div className={`font-mono font-bold leading-none flex items-center justify-between ${colorClass}`}>
        <span>{card.rank}</span>
        <span className="text-[0.8em]">{sym}</span>
      </div>
      <div className={`text-center leading-none text-[1.45em] ${colorClass}`}>{sym}</div>
      <div className={`font-mono font-bold leading-none text-right text-[0.7em] opacity-75 ${colorClass}`}>
        {card.rank}
      </div>
    </div>
  );
}

function DailyGoalRing({ count, goal }) {
  const pct = Math.min(100, Math.round((count / Math.max(1, goal)) * 100));
  const r = 16;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;
  return (
    <div className="relative w-10 h-10 flex items-center justify-center shrink-0" title={`Daily Goal: ${count}/${goal} hands`}>
      <svg className="w-10 h-10 -rotate-90" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r={r} fill="none" stroke="#1E293B" strokeWidth="3.5" />
        <circle
          cx="20" cy="20" r={r} fill="none"
          stroke={pct >= 100 ? '#F59E0B' : '#10B981'}
          strokeWidth="3.5" strokeDasharray={c} strokeDashoffset={offset} strokeLinecap="round"
        />
      </svg>
      <span className="absolute text-[9px] font-mono font-bold text-white tabular-nums">{count}/{goal}</span>
    </div>
  );
}

function SkillRadarSVG({ skills }) {
  const axes = [
    { key: 'preflop', label: 'Preflop' },
    { key: 'postflop', label: 'Postflop' },
    { key: 'math', label: 'PL & Math' },
    { key: 'blockers', label: 'Blockers' },
    { key: 'plo', label: 'PLO Edge' },
    { key: 'tilt', label: 'Tilt Resist' },
  ];
  const cx = 150, cy = 140, maxR = 92;
  const getPoint = (idx, pct) => {
    const angle = (Math.PI * 2 * idx) / axes.length - Math.PI / 2;
    const r = (pct / 100) * maxR;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  };
  const dataPoints = axes.map((a, i) => getPoint(i, Math.max(12, skills[a.key] || 50)));
  const polygonStr = dataPoints.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

  return (
    <svg viewBox="0 0 300 280" className="w-full max-w-[290px] mx-auto overflow-visible">
      {[25, 50, 75, 100].map((lvl) => (
        <polygon key={lvl} points={axes.map((_, i) => getPoint(i, lvl).join(',')).join(' ')} fill="none" stroke="#1E293B" strokeWidth="1" />
      ))}
      {axes.map((a, i) => {
        const [x2, y2] = getPoint(i, 100);
        const [lx, ly] = getPoint(i, 120);
        return (
          <g key={a.key}>
            <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="#1E293B" strokeWidth="1" />
            <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" className="fill-slate-400 text-[10px] font-medium">
              {a.label}
            </text>
          </g>
        );
      })}
      <polygon points={polygonStr} fill="rgba(16, 185, 129, 0.22)" stroke="#10B981" strokeWidth="2" />
      {dataPoints.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="3.5" fill="#10B981" stroke="#090D16" strokeWidth="1.5" />
      ))}
    </svg>
  );
}

function EloSparklineSVG({ history }) {
  const data = history.length > 1 ? history.slice(-30) : [...history, { elo: history[0]?.elo || 1200 }];
  const minElo = Math.min(...data.map((d) => d.elo)) - 25;
  const maxElo = Math.max(...data.map((d) => d.elo)) + 25;
  const range = Math.max(50, maxElo - minElo);
  const w = 360, h = 110;
  const pts = data.map((d, i) => {
    const x = (i / Math.max(1, data.length - 1)) * (w - 20) + 10;
    const y = h - 15 - ((d.elo - minElo) / range) * (h - 30);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-28">
      <defs>
        <linearGradient id="eloFillV21" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#10B981" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <polygon points={`10,${h - 15} ${pts.join(' ')} ${w - 10},${h - 15}`} fill="url(#eloFillV21)" />
      <polyline fill="none" stroke="#10B981" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" points={pts.join(' ')} />
      {pts.length > 0 && (() => {
        const [lx, ly] = pts[pts.length - 1].split(',');
        return <circle cx={lx} cy={ly} r="4" fill="#F59E0B" stroke="#090D16" strokeWidth="1.5" />;
      })()}
    </svg>
  );
}

/* ============================================================================
8. MODE 1: PREFLOP DOJO (DRILL + 13x13 MATRIX + PAINT-THE-RANGE QUIZ)
   ============================================================================ */

function getPreflopLeakCategory(variant, scenario) {
  if (variant === 'PLO') return 'PLO Hand Selection';
  if (scenario === '3-Bet') return 'NLH 3-Betting';
  if (scenario === 'Cold-Call' || scenario === 'BB Defense') return 'NLH Cold-Call & BB Def';
  return 'NLH Preflop RFI';
}

function PreflopDojo({ variant, fourColor, onRecordDecision, onQueueSRS, preset, onConsumePreset }) {
  const [subMode, setSubMode] = useState('drill'); // 'drill' | 'matrix' | 'paint'
  const [position, setPosition] = useState('CO');
  const [villainPos, setVillainPos] = useState('HJ');
  const [scenario, setScenario] = useState('RFI');
  const [stackDepth, setStackDepth] = useState('100bb');
  const [selectedCoords, setSelectedCoords] = useState(null);

  const [painted, setPainted] = useState(() => new Set());
  const [paintGrade, setPaintGrade] = useState(null);
  const dragPaintRef = useRef(null);

  const [drillHand, setDrillHand] = useState(null);
  const [drillResult, setDrillResult] = useState(null);

  useEffect(() => {
    if (!preset?.scenario) return;
    setScenario(preset.scenario);
    const nextValid = SCENARIO_VALID_POSITIONS[preset.scenario] || POSITIONS;
    const resolvedHero = nextValid.includes(position) ? position : nextValid[0];
    setPosition(resolvedHero);
    if (preset.scenario !== 'RFI') {
      const nextVillains = getValidVillainPositions(resolvedHero);
      setVillainPos((prevV) => (nextVillains.includes(prevV) ? prevV : nextVillains[nextVillains.length - 1] || 'UTG'));
    }
    setSubMode('drill');
    setPaintGrade(null);
    onConsumePreset?.();
  }, [preset, position, onConsumePreset]);

  // Clear drag-paint state even if pointer is released outside the grid
  useEffect(() => {
    const clearDrag = () => { dragPaintRef.current = null; };
    window.addEventListener('pointerup', clearDrag);
    window.addEventListener('pointercancel', clearDrag);
    return () => {
      window.removeEventListener('pointerup', clearDrag);
      window.removeEventListener('pointercancel', clearDrag);
    };
  }, []);

  const validPositions = SCENARIO_VALID_POSITIONS[scenario] || POSITIONS;
  const activePosition = validPositions.includes(position) ? position : validPositions[0];
  const validVillains = useMemo(
    () => (scenario === 'RFI' ? [] : getValidVillainPositions(activePosition)),
    [scenario, activePosition]
  );
  const activeVillain =
    scenario === 'RFI'
      ? null
      : validVillains.includes(villainPos)
      ? villainPos
      : validVillains[validVillains.length - 1] || null;

  const activeStudySizing = useMemo(
    () => getPreflopSizingInfo(activePosition, activeVillain, scenario, stackDepth),
    [activePosition, activeVillain, scenario, stackDepth]
  );

  // Full 169-cell normalized matrix for the active (Hero, Villain, Scenario, Stack) spot
  const matrixData = useMemo(() => {
    let aggrCombos = 0;
    let callCombos = 0;
    const grid = RANK_DESC.map((_, r) =>
      RANK_DESC.map((__, c) => {
        const gto = getNLHGTOAction(r, c, activePosition, scenario, stackDepth, activeVillain);
        const weight = r === c ? 6 : r < c ? 4 : 12;
        if (scenario === 'RFI') {
          aggrCombos += weight * ((gto.freqs.Raise || 0) / 100);
        } else {
          aggrCombos += weight * ((gto.freqs['3-Bet'] || 0) / 100);
          callCombos += weight * ((gto.freqs.Call || 0) / 100);
        }
        return gto;
      })
    );
    const aggrPct = ((aggrCombos / 1326) * 100).toFixed(1);
    const callPct = ((callCombos / 1326) * 100).toFixed(1);
    const foldPct = Math.max(0, 100 - Number(aggrPct) - Number(callPct)).toFixed(1);
    return { grid, aggrPct, callPct, foldPct };
  }, [activePosition, activeVillain, scenario, stackDepth]);

  const selectedCell = useMemo(() => {
    if (!selectedCoords) return null;
    const { r, c } = selectedCoords;
    return {
      code: getNLHHandCode(r, c),
      gto: matrixData.grid[r][c],
    };
  }, [selectedCoords, matrixData]);

  const dealNewDrill = useCallback((silent = false) => {
    if (silent !== true) soundEngine.playCard();
    const deck = shuffleDeck(createDeck());
    if (variant === 'PLO') {
      const pos = POSITIONS[Math.floor(Math.random() * POSITIONS.length)];
      const cards = deck.slice(0, 4);
      const analysis = analyzePLOHand(cards, pos);
      setDrillHand({ variant: 'PLO', cards, pos, villainPos: null, analysis });
    } else {
      const pool = SCENARIO_VALID_POSITIONS[scenario] || POSITIONS;
      const pos = pool[Math.floor(Math.random() * pool.length)];
      const vPool = scenario === 'RFI' ? [] : getValidVillainPositions(pos);
      const vPos = vPool.length > 0 ? vPool[Math.floor(Math.random() * vPool.length)] : null;
      const cards = deck.slice(0, 2);
      const r1 = RANK_DESC.indexOf(cards[0].rank);
      const r2 = RANK_DESC.indexOf(cards[1].rank);
      const hi = Math.min(r1, r2);
      const lo = Math.max(r1, r2);
      const suited = cards[0].suit === cards[1].suit;
      const gto = getNLHGTOAction(suited ? hi : lo, suited ? lo : hi, pos, scenario, stackDepth, vPos);
      setDrillHand({
        variant: 'NLH',
        cards,
        pos,
        villainPos: gto.sizing.villainPos,
        sizing: gto.sizing,
        gto,
      });
    }
    setDrillResult(null);
  }, [variant, scenario, stackDepth]);

  useEffect(() => {
    if (subMode === 'drill' || variant === 'PLO') dealNewDrill(true);
  }, [dealNewDrill, subMode, variant]);

  const actionOptions = useMemo(
    () =>
      variant === 'PLO'
        ? ['Fold', 'Call', 'Raise', '3-Bet']
        : scenario === 'RFI'
        ? ['Fold', 'Raise']
        : ['Fold', 'Call', '3-Bet'],
    [variant, scenario]
  );

  const handleAnswer = useCallback(
    (choice) => {
      if (!drillHand || drillResult) return;
      const optimal = variant === 'PLO' ? drillHand.analysis.optimal : drillHand.gto.primary;
      const isCorrect = choice === optimal;
      const evLoss =
        variant === 'PLO'
          ? isCorrect ? 0 : choice === 'Fold' || optimal === 'Fold' ? 0.85 : 1.4
          : isCorrect ? 0 : drillHand.gto.evLossMap[choice] ?? 0.85;
      const reason =
        variant === 'PLO'
          ? drillHand.analysis.reason
          : getPreflopChoiceCoachNote(drillHand.gto, choice);

      if (isCorrect) {
        soundEngine.playCorrect();
        triggerHaptic(20);
      } else {
        soundEngine.playError();
        triggerHaptic([35, 30, 35]);
        onQueueSRS({
          type: 'preflop',
          variant,
          evLoss,
          payload: {
            cards: drillHand.cards,
            pos: drillHand.pos,
            villainPos: drillHand.villainPos || null,
            openStr: drillHand.sizing?.openStr || null,
            scenario: variant === 'PLO' ? 'Open' : scenario,
            stackDepth,
            optimal,
            reason,
            options: actionOptions,
          },
        });
      }

      setDrillResult({ choice, optimal, isCorrect, evLoss, reason });
      onRecordDecision({
        skillKey: variant === 'PLO' ? 'plo' : 'preflop',
        extraSkillKey: variant === 'PLO' ? 'preflop' : undefined,
        evLoss,
        leakCategory: getPreflopLeakCategory(variant, scenario),
        mode: 'preflop',
      });
    },
    [drillHand, drillResult, variant, scenario, stackDepth, actionOptions, onRecordDecision, onQueueSRS]
  );

  const { handlers: swipeHandlers, deltaX } = useSwipe(
    () => !drillResult && handleAnswer('Fold'),
    () => !drillResult && handleAnswer(actionOptions[actionOptions.length - 1]),
    (subMode === 'drill' || variant === 'PLO') && !drillResult && actionOptions.length === 2
  );

  useEffect(() => {
    const onKey = (e) => {
      if (isEditableTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (subMode !== 'drill' && variant === 'NLH') return;
      if (e.code === 'Space' && drillResult) {
        e.preventDefault();
        dealNewDrill(false);
      } else if (!drillResult && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (actionOptions[idx]) handleAnswer(actionOptions[idx]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [subMode, variant, drillResult, dealNewDrill, actionOptions, handleAnswer]);

  const applyPaintCell = (code, paintMode) => {
    if (paintGrade || !code) return;
    setPainted((prev) => {
      const has = prev.has(code);
      if ((paintMode === 'add' && has) || (paintMode === 'remove' && !has)) return prev;
      const next = new Set(prev);
      if (paintMode === 'add') next.add(code);
      else next.delete(code);
      return next;
    });
  };

  const handleCellPointerDown = (code, e) => {
    if (paintGrade) return;
    e.preventDefault();
    e.target.releasePointerCapture?.(e.pointerId);
    triggerHaptic(8);
    const nextMode = painted.has(code) ? 'remove' : 'add';
    dragPaintRef.current = nextMode;
    applyPaintCell(code, nextMode);
  };

  const handleGridPointerMove = (e) => {
    if (subMode !== 'paint' || !dragPaintRef.current) return;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-code]');
    const code = el?.getAttribute('data-code');
    if (code) applyPaintCell(code, dragPaintRef.current);
  };

  const gradePaintedRange = () => {
    let correct = 0;
    let totalTarget = 0;
    let overplayed = 0;
    let missed = 0;
    for (let r = 0; r < 13; r++) {
      for (let c = 0; c < 13; c++) {
        const code = getNLHHandCode(r, c);
        const gto = matrixData.grid[r][c];
        const shouldPlay = gto.primary !== 'Fold';
        const didPaint = painted.has(code);
        if (shouldPlay) totalTarget++;
        if (shouldPlay && didPaint) correct++;
        else if (shouldPlay && !didPaint) missed++;
        else if (!shouldPlay && didPaint) overplayed++;
      }
    }
    const accuracy = Math.max(0, Math.round(((correct - overplayed * 0.5) / Math.max(1, totalTarget)) * 100));
    if (accuracy >= 80) { soundEngine.playCorrect(3); triggerHaptic(25); }
    else { soundEngine.playError(); triggerHaptic([30, 25, 30]); }
    setPaintGrade({ accuracy, correct, totalTarget, missed, overplayed });
    onRecordDecision({
      skillKey: 'preflop',
      evLoss: accuracy >= 85 ? 0 : accuracy >= 65 ? 0.5 : 1.3,
      leakCategory: getPreflopLeakCategory('NLH', scenario),
      mode: 'preflop',
    });
  };

  const resetPaint = () => {
    setPainted(new Set());
    setPaintGrade(null);
  };

  const handleScenarioChange = (nextScen) => {
    setScenario(nextScen);
    const nextValid = SCENARIO_VALID_POSITIONS[nextScen] || POSITIONS;
    const nextHero = nextValid.includes(position) ? position : nextValid[0];
    setPosition(nextHero);
    if (nextScen !== 'RFI') {
      const nextVillains = getValidVillainPositions(nextHero);
      if (!nextVillains.includes(villainPos)) {
        setVillainPos(nextVillains[nextVillains.length - 1] || 'UTG');
      }
    }
    resetPaint();
  };

  const handleHeroPositionSelect = (nextHero) => {
    setPosition(nextHero);
    if (scenario !== 'RFI') {
      const nextVillains = getValidVillainPositions(nextHero);
      if (!nextVillains.includes(villainPos)) {
        setVillainPos(nextVillains[nextVillains.length - 1] || 'UTG');
      }
    }
    resetPaint();
  };

  const handleVillainPositionSelect = (nextVillain) => {
    setVillainPos(nextVillain);
    resetPaint();
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Controls Bar */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-2.5 sm:p-3 flex flex-wrap items-center justify-between gap-2">
        {variant === 'NLH' ? (
          <div className="flex bg-slate-900 p-1 rounded-lg border border-slate-800 w-full sm:w-auto">
            {[
              { id: 'drill', label: 'Drill' },
              { id: 'matrix', label: '13×13 Study' },
              { id: 'paint', label: 'Paint Quiz' },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => { setSubMode(m.id); setPaintGrade(null); }}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-md text-xs font-semibold transition touch-manipulation ${
                  subMode === m.id ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="text-xs font-mono text-amber-300 font-semibold px-1">
            PLO 4-Card Structure &amp; Opening Drill
          </div>
        )}

        {variant === 'NLH' && (
          <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto justify-between sm:justify-end">
            <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800 overflow-x-auto">
              {NLH_SCENARIOS.map((s) => (
                <button
                  key={s}
                  onClick={() => handleScenarioChange(s)}
                  className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap transition ${
                    scenario === s ? 'bg-slate-700 text-emerald-400' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
              {STACK_DEPTHS.map((sd) => (
                <button
                  key={sd}
                  onClick={() => { setStackDepth(sd); resetPaint(); }}
                  className={`px-2 py-1 rounded text-[11px] font-mono transition ${
                    stackDepth === sd ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {sd}
                </button>
              ))}
            </div>
          </div>
        )}

        {variant === 'NLH' && (subMode === 'matrix' || subMode === 'paint') && (
          <div className="w-full pt-1.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800 flex-1 sm:flex-none">
                <span className="px-1.5 text-[10px] font-mono uppercase tracking-wider text-slate-400">Hero</span>
                {validPositions.map((p) => (
                  <button
                    key={`hero-${p}`}
                    onClick={() => handleHeroPositionSelect(p)}
                    className={`flex-1 sm:flex-none px-2.5 py-1 rounded text-xs font-mono font-bold transition ${
                      activePosition === p ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>

              {scenario !== 'RFI' && (
                <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800 flex-1 sm:flex-none">
                  <span className="px-1.5 text-[10px] font-mono uppercase tracking-wider text-amber-400/90">vs Open</span>
                  {validVillains.map((vp) => (
                    <button
                      key={`vil-${vp}`}
                      onClick={() => handleVillainPositionSelect(vp)}
                      className={`flex-1 sm:flex-none px-2.5 py-1 rounded text-xs font-mono font-bold transition ${
                        activeVillain === vp ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {vp}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="px-2.5 py-1 rounded-lg bg-slate-900/90 border border-slate-800 font-mono text-[11px] text-amber-300 font-semibold">
              {scenario === 'RFI'
                ? `HERO: ${activePosition} • RFI ${activeStudySizing.openStr} Open • ${stackDepth}`
                : `HERO: ${activePosition} • vs. ${activeVillain} ${activeStudySizing.openStr} Open • ${stackDepth}`}
            </div>
          </div>
        )}
      </div>

      {/* NLH 13x13 Study OR Paint-the-Range Quiz */}
      {variant === 'NLH' && (subMode === 'matrix' || subMode === 'paint') ? (
        <div className="space-y-3">
          {subMode === 'matrix' && (
            <div className="bg-[#111827] border border-slate-800 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <span className="text-slate-300 font-semibold">
                {scenario === 'RFI'
                  ? `${activePosition} Open (${activeStudySizing.openStr})`
                  : `${activePosition} vs. ${activeVillain} ${activeStudySizing.openStr} Open (3-Bet ${activeStudySizing.threeBetStr})`}
              </span>
              <div className="flex flex-wrap items-center gap-2.5 text-[11px] tabular-nums">
                <span className="flex items-center gap-1.5 text-emerald-300">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
                  {scenario === 'RFI' ? 'Raise' : '3-Bet'}: <strong>{matrixData.aggrPct}%</strong>
                </span>
                {scenario !== 'RFI' && (
                  <span className="flex items-center gap-1.5 text-amber-300">
                    <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" />
                    Call: <strong>{matrixData.callPct}%</strong>
                  </span>
                )}
                <span className="flex items-center gap-1.5 text-slate-400">
                  <span className="w-2.5 h-2.5 rounded-sm bg-slate-700 inline-block" />
                  Fold: <strong>{matrixData.foldPct}%</strong>
                </span>
              </div>
            </div>
          )}

          {subMode === 'paint' && (
            <div className="bg-[#111827] border border-emerald-500/30 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs sm:text-sm text-slate-200 flex items-center gap-2">
                <Paintbrush className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  Tap or drag to paint the GTO{' '}
                  <strong>
                    {scenario === 'RFI'
                      ? `${activePosition} RFI (${activeStudySizing.openStr} Open)`
                      : `${activePosition} vs. ${activeVillain} ${activeStudySizing.openStr} Open`}
                  </strong>{' '}
                  ({stackDepth}) continuing range{scenario !== 'RFI' ? ' (3-Bet + Call)' : ''}.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={resetPaint} className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-semibold">
                  Clear ({painted.size})
                </button>
                <button
                  onClick={gradePaintedRange}
                  disabled={!!paintGrade}
                  className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs"
                >
                  Grade Range
                </button>
              </div>
            </div>
          )}

          {paintGrade && (
            <div className="bg-slate-900 border border-slate-700 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <span className="text-base font-bold text-emerald-400">Accuracy: {paintGrade.accuracy}%</span>
              <div className="flex flex-wrap gap-3">
                <span className="text-emerald-400">✓ Correct: {paintGrade.correct}/{paintGrade.totalTarget}</span>
                <span className="text-rose-400">✗ Missed: {paintGrade.missed}</span>
                <span className="text-amber-400">! Overplayed: {paintGrade.overplayed}</span>
              </div>
            </div>
          )}

          <div className="bg-[#111827] border border-slate-800 rounded-xl p-1.5 sm:p-3">
            <div
              onPointerMove={handleGridPointerMove}
              className={`grid gap-[1.5px] sm:gap-[2px] w-full max-w-[680px] mx-auto ${subMode === 'paint' ? 'touch-none' : ''}`}
              style={{ gridTemplateColumns: 'repeat(13, minmax(0, 1fr))' }}
            >
              {RANK_DESC.map((_, r) =>
                RANK_DESC.map((__, c) => {
                  const code = getNLHHandCode(r, c);
                  const gto = matrixData.grid[r][c];
                  let bg = 'bg-slate-800/80 text-slate-400';

                  if (subMode === 'matrix') {
                    bg =
                      gto.primary === 'Raise' || gto.primary === '3-Bet'
                        ? 'bg-emerald-500/80 text-slate-950'
                        : gto.primary === 'Call'
                        ? 'bg-amber-500/75 text-slate-950'
                        : 'bg-slate-800/80 text-slate-400';
                  } else {
                    const isPainted = painted.has(code);
                    const shouldPlay = gto.primary !== 'Fold';
                    if (paintGrade) {
                      if (shouldPlay && isPainted) bg = 'bg-emerald-500 text-slate-950';
                      else if (shouldPlay && !isPainted) bg = 'bg-rose-500/85 text-white';
                      else if (!shouldPlay && isPainted) bg = 'bg-amber-500/85 text-slate-950';
                      else bg = 'bg-slate-900 text-slate-600';
                    } else {
                      bg = isPainted ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800/80 text-slate-400';
                    }
                  }

                  return (
                    <button
                      key={`${r}-${c}`}
                      data-code={code}
                      onPointerDown={subMode === 'paint' ? (e) => handleCellPointerDown(code, e) : undefined}
                      onClick={subMode === 'matrix' ? () => setSelectedCoords({ r, c }) : undefined}
                      className={`aspect-square rounded-[2px] sm:rounded text-[8px] xs:text-[9px] sm:text-[11px] font-mono font-bold leading-none flex items-center justify-center transition touch-manipulation select-none active:scale-90 ${bg} ${
                        selectedCell?.code === code && subMode === 'matrix' ? 'ring-2 ring-white z-10' : ''
                      }`}
                    >
                      {code}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {subMode === 'matrix' && (
            <div className="bg-[#111827] border border-slate-800 rounded-xl p-3.5">
              {selectedCell ? (
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex items-start sm:items-center gap-3">
                    <span className="text-xl font-mono font-bold text-white bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-700 shrink-0">
                      {selectedCell.code}
                    </span>
                    <div className="space-y-0.5">
                      <div className="text-xs font-bold uppercase text-emerald-400">
                        {selectedCell.gto.sizing.actionDisplayLabels[selectedCell.gto.primary] || selectedCell.gto.primary}
                      </div>
                      <div className="text-xs text-slate-300 leading-relaxed">{selectedCell.gto.reason}</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 font-mono text-[11px] shrink-0">
                    {Object.entries(selectedCell.gto.freqs).map(([k, v]) => {
                      const loss = selectedCell.gto.evLossMap?.[k] ?? 0;
                      return (
                        <span key={k} className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-300 tabular-nums">
                          {k}: <strong className="text-white">{v}%</strong>{' '}
                          <span className={loss === 0 ? 'text-emerald-400' : 'text-rose-400'}>
                            ({loss === 0 ? '0.00' : `-${loss.toFixed(2)}`}bb)
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-400 text-center">
                  Tap any cell above to inspect GTO frequencies, EV deltas, and strategic rationale.
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        drillHand && (
          <div
            {...swipeHandlers}
            style={{ transform: `translateX(${deltaX * 0.35}px)` }}
            className="bg-[radial-gradient(ellipse_at_center,#064E3B_0%,#022C22_100%)] border-2 border-emerald-800/60 rounded-2xl p-4 sm:p-7 shadow-2xl relative transition-transform duration-75 touch-pan-y select-none"
          >
            {Math.abs(deltaX) > 20 && (
              <div className={`absolute top-3 right-3 px-2.5 py-1 rounded-full text-xs font-bold font-mono ${deltaX < 0 ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-slate-950'}`}>
                {deltaX < 0 ? '← FOLD' : `${actionOptions[actionOptions.length - 1].toUpperCase()} →`}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2.5 py-1 rounded-full bg-slate-950/75 border border-emerald-500/40 text-emerald-300 font-mono text-xs font-bold">
                  6-MAX • {variant}
                </span>
                {variant === 'NLH' && drillHand.sizing ? (
                  drillHand.sizing.isRFI ? (
                    <>
                      <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold">
                        HERO: {drillHand.pos} • RFI {drillHand.sizing.openStr} Open • {stackDepth}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold">
                        HERO: {drillHand.pos} • vs. {drillHand.villainPos} {drillHand.sizing.openStr} Open • {stackDepth}
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-slate-950/75 border border-slate-700 text-slate-300 font-mono text-xs">
                        {scenario}
                      </span>
                    </>
                  )
                ) : (
                  <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold">
                    HERO: {drillHand.pos}
                  </span>
                )}
              </div>
              {actionOptions.length === 2 && (
                <span className="text-[11px] text-emerald-200/70 font-mono">
                  Swipe ← Fold / → {actionOptions[1]}
                </span>
              )}
            </div>

            <div className="flex justify-center gap-1.5 sm:gap-3 my-6">
              {drillHand.cards.map((c) => (
                <PlayingCard key={c.id} card={c} fourColor={fourColor} size="lg" />
              ))}
            </div>

            {variant === 'PLO' && drillResult && (
              <div className="flex flex-wrap justify-center gap-1.5 mb-4">
                <span className="px-2.5 py-1 rounded-md bg-slate-950/80 border border-slate-700 text-xs font-mono text-amber-400 font-bold">
                  Score: {drillHand.analysis.score}/100
                </span>
                {drillHand.analysis.badges.map((b, i) => (
                  <span key={i} className="px-2 py-1 rounded-md text-xs font-semibold bg-slate-950/70 border border-emerald-500/30 text-emerald-200">
                    {b.label}
                  </span>
                ))}
              </div>
            )}

            <div className={`grid gap-2.5 mt-5 ${actionOptions.length === 2 ? 'grid-cols-2' : actionOptions.length === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
              {actionOptions.map((act, idx) => {
                const isSelected = drillResult?.choice === act;
                const isOptimal = drillResult?.optimal === act;
                const subLabel = variant === 'NLH' ? drillHand.sizing?.actionSubLabels?.[act] : null;
                const actEvLoss = variant === 'NLH' && drillResult ? drillHand.gto?.evLossMap?.[act] : null;
                let style = 'bg-slate-950/85 hover:bg-slate-900 border-slate-700 text-white';
                if (drillResult) {
                  if (isOptimal) style = 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold';
                  else if (isSelected && !drillResult.isCorrect) style = 'bg-rose-500/85 text-white border-rose-400';
                  else style = 'bg-slate-950/40 text-slate-400 border-slate-800';
                }
                return (
                  <button
                    key={act}
                    disabled={!!drillResult}
                    onClick={() => handleAnswer(act)}
                    className={`min-h-[54px] px-3 sm:px-4 py-1.5 rounded-xl border font-bold text-sm sm:text-base transition active:scale-95 touch-manipulation flex flex-col items-center justify-center leading-tight ${style}`}
                  >
                    <span className="flex items-center gap-1.5">
                      <span className="hidden sm:inline text-[11px] font-mono opacity-60">[{idx + 1}]</span>
                      <span>{act}</span>
                      {subLabel && <span className="text-[11px] sm:text-xs font-mono opacity-80">{subLabel}</span>}
                    </span>
                    {actEvLoss !== null && actEvLoss !== undefined && (
                      <span className="text-[10px] font-mono opacity-85 mt-0.5 tabular-nums">
                        {actEvLoss === 0 ? '0.00bb' : `-${actEvLoss.toFixed(2)}bb`}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {drillResult && (
              <div className="mt-5 bg-slate-950/90 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-sm font-bold ${drillResult.isCorrect ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {drillResult.isCorrect
                        ? 'OPTIMAL PLAY'
                        : `LEAK (Best: ${
                            variant === 'NLH'
                              ? drillHand.sizing?.actionDisplayLabels?.[drillResult.optimal] || drillResult.optimal
                              : drillResult.optimal
                          })`}
                    </span>
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-400 tabular-nums">
                      EV: -{drillResult.evLoss.toFixed(2)}bb
                    </span>
                    {variant === 'NLH' && drillHand.gto && (
                      <div className="flex flex-wrap gap-1 font-mono text-[10px]">
                        {Object.entries(drillHand.gto.freqs).map(([k, v]) => (
                          <span key={k} className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300">
                            {k} {v}%
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{drillResult.reason}</p>
                </div>
                <button
                  onClick={() => dealNewDrill(false)}
                  className="w-full sm:w-auto min-h-[48px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5 shrink-0 active:scale-95 transition"
                >
                  Next Hand <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}

/* ============================================================================
9. MODE 2: UPGRADED v2.1 POSTFLOP LAB (CONFIG, ACTION LOG & EXPLOITS)
   ============================================================================ */

function PostflopLab({ variant, fourColor, onRecordDecision, onQueueSRS, preset, onConsumePreset }) {
  const [configOpen, setConfigOpen] = useState(true);
  const [heroPosSetting, setHeroPosSetting] = useState('Random');
  const [villainPosSetting, setVillainPosSetting] = useState('Random');
  const [villainStyle, setVillainStyle] = useState('gto');
  const [streetSetting, setStreetSetting] = useState('All');
  const [nodeSetting, setNodeSetting] = useState('Auto');

  useEffect(() => {
    if (!preset) return;
    if (preset.heroPosSetting) setHeroPosSetting(preset.heroPosSetting);
    if (preset.villainPosSetting) setVillainPosSetting(preset.villainPosSetting);
    if (preset.villainStyle) setVillainStyle(preset.villainStyle);
    onConsumePreset?.();
  }, [preset, onConsumePreset]);

  const labConfig = useMemo(
    () => ({ heroPosSetting, villainPosSetting, villainStyle, streetSetting, nodeSetting }),
    [heroPosSetting, villainPosSetting, villainStyle, streetSetting, nodeSetting]
  );

  const [spot, setSpot] = useState(() => generatePostflopSpot(variant, Math.random, labConfig));
  const [result, setResult] = useState(null);
  const configKey = JSON.stringify({ variant, ...labConfig });
  const prevKeyRef = useRef(configKey);

  const handleHeroPosChange = (pos) => {
    triggerHaptic(8);
    if (pos !== 'Random' && pos === villainPosSetting) {
      if (heroPosSetting !== 'Random') {
        setVillainPosSetting(heroPosSetting);
      } else {
        const alt = POSTFLOP_ORDER.find((p) => p !== pos) || 'BTN';
        setVillainPosSetting(alt);
      }
    }
    setHeroPosSetting(pos);
  };

  const handleVillainPosChange = (pos) => {
    triggerHaptic(8);
    if (pos !== 'Random' && pos === heroPosSetting) {
      if (villainPosSetting !== 'Random') {
        setHeroPosSetting(villainPosSetting);
      } else {
        const alt = POSTFLOP_ORDER.find((p) => p !== pos) || 'BB';
        setHeroPosSetting(alt);
      }
    }
    setVillainPosSetting(pos);
  };

  const nextSpot = useCallback(() => {
    soundEngine.playCard();
    setSpot(generatePostflopSpot(variant, Math.random, labConfig));
    setResult(null);
  }, [variant, labConfig]);

  useEffect(() => {
    if (prevKeyRef.current === configKey) return;
    prevKeyRef.current = configKey;
    setSpot(generatePostflopSpot(variant, Math.random, labConfig));
    setResult(null);
  }, [configKey, variant, labConfig]);

  const handleAction = useCallback(
    (action) => {
      if (result) return;
      const evLoss = spot.evLossMap[action] ?? 0;
      const isCorrect = action === spot.optimal;
      if (isCorrect) {
        soundEngine.playCorrect();
        triggerHaptic(20);
      } else {
        soundEngine.playError();
        triggerHaptic([35, 30, 35]);
        if (evLoss >= 0.30) {
          onQueueSRS({
            type: 'postflop',
            variant: spot.variant,
            evLoss,
            payload: spot,
          });
        }
      }
      setResult({ action, isCorrect, evLoss });
      onRecordDecision({
        skillKey: 'postflop',
        extraSkillKey: spot.variant === 'PLO' ? 'plo' : undefined,
        evLoss,
        leakCategory: spot.leakCategory,
        mode: 'postflop',
      });
    },
    [result, spot, onRecordDecision, onQueueSRS]
  );

  const { handlers: swipeHandlers, deltaX } = useSwipe(
    () => !result && handleAction(spot.actions[0]),
    () => !result && spot.actions[1] && handleAction(spot.actions[1]),
    !result && spot.actions.length === 2
  );

  useEffect(() => {
    const onKey = (e) => {
      if (isEditableTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space' && result) {
        e.preventDefault();
        nextSpot();
      } else if (!result && ['1', '2', '3', '4'].includes(e.key)) {
        const act = spot.actions[Number(e.key) - 1];
        if (act) handleAction(act);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [result, nextSpot, spot, handleAction]);

  const seatChoices = ['Random', ...POSTFLOP_ORDER];
  const actionGridClass =
    spot.actions.length === 2
      ? 'grid-cols-2'
      : spot.actions.length === 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : 'grid-cols-2 sm:grid-cols-4';

  return (
    <div className="space-y-3">
      {/* Collapsible / Compact Lab Config Bar */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
        <button
          onClick={() => setConfigOpen((o) => !o)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-800/40 transition touch-manipulation"
        >
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="font-bold text-white">Lab Config</span>
            <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 font-mono text-[11px] text-emerald-300">
              {heroPosSetting === 'Random' ? 'Hero: Rnd' : `Hero: ${heroPosSetting}`} vs {villainPosSetting === 'Random' ? 'Vil: Rnd' : `Vil: ${villainPosSetting}`}
            </span>
            <span className={`px-2 py-0.5 rounded border font-mono text-[11px] ${BOT_PROFILES[villainStyle].badgeClass}`}>
              {BOT_PROFILES[villainStyle].short}
            </span>
            <span className="hidden sm:inline px-2 py-0.5 rounded bg-slate-900 border border-slate-700 font-mono text-[11px] text-slate-300">
              {streetSetting} · {nodeSetting === 'Auto' ? 'Auto Node' : nodeSetting === 'facing_bet' ? 'Facing Bet' : 'Checked To / Lead'}
            </span>
          </div>
          {configOpen ? <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" /> : <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />}
        </button>

        {configOpen && (
          <div className="px-3.5 pb-3.5 pt-1 border-t border-slate-800/80 space-y-3">
            {/* Hero & Villain Position Selectors */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 flex items-center justify-between">
                  <span>Hero Position</span>
                  <span className="text-emerald-400/80">Postflop Order: SB → BTN</span>
                </div>
                <div className="grid grid-cols-7 gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
                  {seatChoices.map((p) => (
                    <button
                      key={`hero-${p}`}
                      onClick={() => handleHeroPosChange(p)}
                      className={`py-1.5 rounded text-[10px] sm:text-xs font-mono font-bold transition touch-manipulation ${
                        heroPosSetting === p
                          ? 'bg-emerald-500 text-slate-950'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800'
                      }`}
                    >
                      {p === 'Random' ? 'RND' : p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 flex items-center justify-between">
                  <span>Villain Position</span>
                  <span className="text-slate-500">Auto-swaps if equal</span>
                </div>
                <div className="grid grid-cols-7 gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
                  {seatChoices.map((p) => (
                    <button
                      key={`vil-${p}`}
                      onClick={() => handleVillainPosChange(p)}
                      className={`py-1.5 rounded text-[10px] sm:text-xs font-mono font-bold transition touch-manipulation ${
                        villainPosSetting === p
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800'
                      }`}
                    >
                      {p === 'Random' ? 'RND' : p}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Villain Archetype 4-Way Toggle */}
            <div className="space-y-1">
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                Villain Archetype (Exploitative Engine)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {Object.values(BOT_PROFILES).map((prof) => {
                  const active = villainStyle === prof.key;
                  return (
                    <button
                      key={prof.key}
                      onClick={() => { setVillainStyle(prof.key); triggerHaptic(10); }}
                      className={`p-2 rounded-lg border text-left transition touch-manipulation ${
                        active
                          ? 'bg-slate-800 border-emerald-400 ring-1 ring-emerald-400/40'
                          : 'bg-slate-900/90 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className={`text-xs font-bold flex items-center gap-1.5 ${active ? 'text-white' : 'text-slate-300'}`}>
                          <ArchetypeIcon styleKey={prof.key} className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          {prof.name}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                        VPIP {prof.vpip} · FCB {prof.foldToCb}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Spot Node Filter & Street Filter */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Spot Node Filter</div>
                <div className="grid grid-cols-3 gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
                  {[
                    { id: 'Auto', label: 'Auto' },
                    { id: 'checked_to', label: 'Checked / Lead' },
                    { id: 'facing_bet', label: 'Facing Bet' },
                  ].map((n) => (
                    <button
                      key={n.id}
                      onClick={() => { setNodeSetting(n.id); triggerHaptic(8); }}
                      className={`py-1.5 px-1 rounded text-[11px] font-semibold transition touch-manipulation ${
                        nodeSetting === n.id ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {n.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Street Filter</div>
                <div className="grid grid-cols-4 gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
                  {['All', 'Flop', 'Turn', 'River'].map((st) => (
                    <button
                      key={st}
                      onClick={() => { setStreetSetting(st); triggerHaptic(8); }}
                      className={`py-1.5 rounded text-[11px] font-semibold transition touch-manipulation ${
                        streetSetting === st ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Explicit Action Timeline Right Above the Felt */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-mono text-slate-400 flex items-center gap-1.5">
            <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 font-bold uppercase text-[10px]">Preflop</span>
            <span>{spot.preflopSummary}</span>
          </div>
          <button
            onClick={nextSpot}
            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-mono text-slate-300 flex items-center gap-1"
            title="Deal new spot"
          >
            <Shuffle className="w-3 h-3" /> New Spot
          </button>
        </div>

        {spot.priorSteps.length > 0 && (
          <div className="space-y-1 pl-2 border-l-2 border-slate-700">
            {spot.priorSteps.map((stepStr, idx) => (
              <div key={idx} className="text-[11px] font-mono text-slate-400">
                {stepStr}
              </div>
            ))}
          </div>
        )}

        <div className={`rounded-lg px-3 py-2 border text-xs sm:text-sm font-medium flex items-start gap-2 ${
          spot.node === 'facing_bet'
            ? 'bg-amber-500/10 border-amber-500/40 text-amber-100'
            : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-100'
        }`}>
          <ArrowRight className={`w-4 h-4 shrink-0 mt-0.5 ${spot.node === 'facing_bet' ? 'text-amber-400' : 'text-emerald-400'}`} />
          <span>{spot.currentStreetAction}</span>
        </div>
      </div>

      {/* Felt Table */}
      <div
        {...swipeHandlers}
        style={{ transform: `translateX(${deltaX * 0.3}px)` }}
        className="bg-[radial-gradient(ellipse_at_center,#064E3B_0%,#022C22_100%)] border-2 border-emerald-800/60 rounded-2xl p-4 sm:p-6 shadow-2xl space-y-4 relative transition-transform duration-75 touch-pan-y select-none"
      >
        {Math.abs(deltaX) > 20 && !result && (
          <div className={`absolute top-3 right-3 z-10 px-2.5 py-1 rounded-full text-xs font-bold font-mono ${deltaX < 0 ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-slate-950'}`}>
            {deltaX < 0 ? `← ${spot.actions[0].toUpperCase()}` : `${(spot.actions[1] || '').toUpperCase()} →`}
          </div>
        )}

        {/* Villain Seat Strip & IP/OOP Badges */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/65 border border-emerald-900/60 rounded-xl p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 font-mono text-xs font-bold text-white">
              VILLAIN: {spot.villainPos}
            </span>
            <span className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold border ${
              !spot.heroIsIP
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                : 'bg-slate-800 border-slate-600 text-slate-300'
            }`}>
              {!spot.heroIsIP ? 'IP' : 'OOP'}
            </span>
            <span className={`px-2 py-0.5 rounded border text-[11px] font-bold flex items-center gap-1 ${spot.profile.badgeClass}`}>
              <ArchetypeIcon styleKey={spot.villainStyle} className="w-3 h-3" />
              {spot.profile.name}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-slate-300">
            <span>VPIP {spot.profile.vpip}</span>
            <span>·</span>
            <span>CB {spot.profile.cbet}</span>
            <span>·</span>
            <span>FCB {spot.profile.foldToCb}</span>
          </div>
        </div>

        {/* Pot, SPR & Board Texture Tags */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2.5 py-1 rounded-full bg-slate-950/80 border border-emerald-500/40 text-emerald-300 font-mono text-xs font-bold">
              {spot.street.toUpperCase()} · {spot.variant}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold tabular-nums">
              POT {spot.pot}bb · SPR {spot.spr}
            </span>
            {spot.node === 'facing_bet' && (
              <span className="px-2.5 py-1 rounded-full bg-rose-500/20 border border-rose-500/45 text-rose-300 font-mono text-xs font-bold tabular-nums">
                TO CALL: {spot.villainBetBB}bb ({spot.villainBetPct}%)
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1">
            {spot.textures.map((t) => (
              <span key={t} className="px-2 py-0.5 rounded bg-slate-950/75 border border-emerald-500/30 text-[11px] font-semibold text-emerald-200">
                {t}
              </span>
            ))}
          </div>
        </div>

        {/* Board Cards */}
        <div className="text-center space-y-1.5 py-1">
          <div className="text-[11px] uppercase tracking-widest text-emerald-200/70 font-semibold">Community Board</div>
          <div className="flex justify-center gap-1.5 sm:gap-2.5">
            {spot.board.map((c) => <PlayingCard key={c.id} card={c} fourColor={fourColor} size="sm" />)}
          </div>
        </div>

        {/* Hero Seat & Cards */}
        <div className="text-center space-y-2">
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <span className="px-2.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 font-mono text-xs font-bold text-amber-300">
              HERO: {spot.heroPos}
            </span>
            <span className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold border ${
              spot.heroIsIP
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                : 'bg-rose-500/20 border-rose-400/40 text-rose-300'
            }`}>
              {spot.heroIsIP ? 'IP (In Position)' : 'OOP (Out of Position)'}
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-950/75 border border-slate-700 text-xs font-semibold text-white">
              {spot.handLabel}
            </span>
            {spot.drawTags.map((d) => (
              <span key={d} className="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-[11px] font-semibold text-sky-300">
                + {d}
              </span>
            ))}
          </div>

          <div className="flex justify-center gap-1.5 sm:gap-2.5">
            {spot.heroHole.map((c) => <PlayingCard key={c.id} card={c} fourColor={fourColor} size="md" />)}
          </div>
        </div>

        {/* Context-Aware Thumb-Zone Action Buttons */}
        <div className={`grid ${actionGridClass} gap-2.5 pt-1`}>
          {spot.actions.map((act, i) => {
            const isOpt = result && act === spot.optimal;
            const isPicked = result && act === result.action;
            let cls = 'bg-slate-950/85 hover:bg-slate-900 border-slate-700 text-white';
            if (result) {
              if (isOpt) cls = 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold';
              else if (isPicked) cls = 'bg-rose-500/85 text-white border-rose-400';
              else cls = 'bg-slate-950/40 text-slate-500 border-slate-800';
            }
            return (
              <button
                key={act}
                disabled={!!result}
                onClick={() => handleAction(act)}
                className={`min-h-[54px] px-2.5 rounded-xl border text-xs sm:text-sm font-bold transition active:scale-95 touch-manipulation flex items-center justify-center gap-1.5 ${cls}`}
              >
                <span className="hidden sm:inline font-mono text-[11px] opacity-60">[{i + 1}]</span>
                <span className="leading-tight text-center">{act}</span>
              </button>
            );
          })}
        </div>

        {/* Coach's Breakdown (GTO vs Exploitative) */}
        {result && (
          <div className="bg-slate-950/95 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`font-bold text-sm ${result.isCorrect ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {result.isCorrect
                    ? spot.villainStyle === 'gto' ? 'OPTIMAL GTO PLAY' : `OPTIMAL EXPLOIT VS ${spot.profile.short.toUpperCase()}`
                    : `SUBOPTIMAL (Best: ${spot.optimal})`}
                </span>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-400 tabular-nums">
                  EV Loss: -{result.evLoss.toFixed(2)}bb
                </span>
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                GTO Baseline: <strong className="text-slate-200">{spot.gtoAction}</strong>
              </span>
            </div>

            {spot.villainStyle !== 'gto' && (
              <div className={`rounded-lg p-2.5 border text-xs space-y-1 ${
                spot.deviatedFromGTO
                  ? 'bg-amber-500/10 border-amber-500/40 text-amber-100'
                  : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-100'
              }`}>
                <div className="font-mono font-bold text-[11px] uppercase flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  {spot.deviatedFromGTO
                    ? `Exploitative Deviation: GTO ${spot.gtoAction} → ${spot.optimal} vs ${spot.profile.name}`
                    : `Aligned with GTO vs ${spot.profile.name}`}
                </div>
                <div className="text-slate-300">
                  {spot.exploitNote || spot.profile.exploitTip}
                </div>
              </div>
            )}

            {/* Range / Nut Advantage Meters */}
            <div className="grid grid-cols-2 gap-3 text-[11px] font-mono">
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Hero Range Adv ({spot.heroPos})</span>
                  <span className="text-emerald-400">{spot.rangeAdvPct}%</span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-400" style={{ width: `${spot.rangeAdvPct}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Hero Nut Adv</span>
                  <span className="text-amber-400">{spot.nutAdvPct}%</span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-amber-400" style={{ width: `${spot.nutAdvPct}%` }} />
                </div>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              <strong className="text-slate-100">Coach&apos;s Note:</strong> {spot.gtoReason}
            </p>

            <button
              onClick={nextSpot}
              className="w-full sm:w-auto min-h-[48px] px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5 ml-auto active:scale-95 transition"
            >
              Next Spot <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
/* ============================================================================
10. MODE 3: MATH BLITZ (60s TIMED ARCADE)
   ============================================================================ */

function MathBlitz({ fourColor, highScore, onUpdateHighScore, onRecordDecision, preset, onConsumePreset }) {
  const [category, setCategory] = useState('Mixed');
  const [active, setActive] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [roundStats, setRoundStats] = useState({ correct: 0, total: 0, ploCorrect: 0, ploTotal: 0, nlhCorrect: 0, nlhTotal: 0 });
  const [question, setQuestion] = useState(() => generateMathQuestion('Mixed'));
  const [feedback, setFeedback] = useState(null);

  const multiplier = Math.min(5, 1 + Math.floor(streak / 3));

  useEffect(() => {
    if (!preset?.mathCategory || active) return;
    setCategory(preset.mathCategory);
    onConsumePreset?.();
  }, [preset, active, onConsumePreset]);

  // Pause countdown while reviewing a missed formula
  useEffect(() => {
    if (!active || feedback) return;
    const t = setInterval(() => {
      setTimeLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [active, feedback]);

  useEffect(() => {
    if (active && timeLeft <= 0) {
      setActive(false);
      if (score > highScore) onUpdateHighScore(score);
      if (roundStats.total > 0) {
        const toEvLoss = (c, tot) => {
          const acc = c / Math.max(1, tot);
          return acc >= 0.8 ? 0 : acc >= 0.5 ? 0.6 : 1.3;
        };
        const overallEvLoss = toEvLoss(roundStats.correct, roundStats.total);
        const hasPlo = roundStats.ploTotal > 0;
        const hasNlh = roundStats.nlhTotal > 0;
        const primaryLeak = hasPlo && !hasNlh ? 'PLO Pot-Limit Math' : 'Pot Odds & MDF';
        const extraLeak =
          hasPlo && hasNlh
            ? { category: 'PLO Pot-Limit Math', evLoss: toEvLoss(roundStats.ploCorrect, roundStats.ploTotal) }
            : undefined;

        onRecordDecision({
          skillKey: 'math',
          extraSkillKey: hasPlo ? 'plo' : undefined,
          evLoss: hasNlh ? toEvLoss(roundStats.nlhCorrect, roundStats.nlhTotal) : overallEvLoss,
          leakCategory: primaryLeak,
          extraLeak,
          mode: 'math',
        });
      }
    }
  }, [active, timeLeft, score, highScore, roundStats, onUpdateHighScore, onRecordDecision]);

  const startBlitz = () => {
    soundEngine.playChip();
    triggerHaptic(15);
    setScore(0);
    setStreak(0);
    setRoundStats({ correct: 0, total: 0, ploCorrect: 0, ploTotal: 0, nlhCorrect: 0, nlhTotal: 0 });
    setTimeLeft(60);
    setFeedback(null);
    setQuestion(generateMathQuestion(category));
    setActive(true);
  };

  const handleOption = useCallback(
    (opt) => {
      if (!active || feedback) return;
      const isPloQ = question.leakCategory === 'PLO Pot-Limit Math';
      if (opt === question.correct) {
        soundEngine.playCorrect(streak + 1);
        triggerHaptic(15);
        setScore((s) => s + 100 * multiplier);
        setStreak((st) => st + 1);
        setRoundStats((r) => ({
          correct: r.correct + 1,
          total: r.total + 1,
          ploCorrect: r.ploCorrect + (isPloQ ? 1 : 0),
          ploTotal: r.ploTotal + (isPloQ ? 1 : 0),
          nlhCorrect: r.nlhCorrect + (isPloQ ? 0 : 1),
          nlhTotal: r.nlhTotal + (isPloQ ? 0 : 1),
        }));
        setQuestion(generateMathQuestion(category));
      } else {
        soundEngine.playError();
        triggerHaptic([35, 25, 35]);
        setStreak(0);
        setRoundStats((r) => ({
          ...r,
          total: r.total + 1,
          ploTotal: r.ploTotal + (isPloQ ? 1 : 0),
          nlhTotal: r.nlhTotal + (isPloQ ? 0 : 1),
        }));
        setFeedback({ picked: opt, correct: question.correct, formula: question.formula });
      }
    },
    [active, feedback, question, streak, multiplier, category]
  );

  const continueAfterMiss = useCallback(() => {
    setFeedback(null);
    setQuestion(generateMathQuestion(category));
  }, [category]);

  useEffect(() => {
    const onKey = (e) => {
      if (!active || isEditableTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space' && feedback) {
        e.preventDefault();
        continueAfterMiss();
      } else if (!feedback && ['1', '2', '3', '4'].includes(e.key)) {
        const opt = question.options[Number(e.key) - 1];
        if (opt) handleOption(opt);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, feedback, question, handleOption, continueAfterMiss]);

  return (
    <div className="space-y-4">
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'Mixed', label: 'Mixed' },
            { id: 'PLOPot', label: 'PLO Pot' },
            { id: 'PotOdds', label: 'Pot Odds' },
            { id: 'MDF', label: 'MDF' },
            { id: 'Outs', label: 'Outs' },
          ].map((c) => (
            <button
              key={c.id}
              disabled={active}
              onClick={() => setCategory(c.id)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                category === c.id ? 'bg-emerald-500 text-slate-950' : 'bg-slate-900 text-slate-400 disabled:opacity-50'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 font-mono text-xs sm:text-sm tabular-nums">
          <span className="text-slate-400">BEST <strong className="text-amber-400">{Math.max(highScore, score)}</strong></span>
          <span className="text-slate-400">PTS <strong className="text-emerald-400">{score}</strong></span>
          <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 font-bold">{multiplier}x</span>
          <span className={`px-2.5 py-1 rounded-lg font-bold ${timeLeft <= 10 && active ? 'bg-rose-500/20 text-rose-400 animate-pulse' : 'bg-slate-900 text-white'}`}>
            {timeLeft}s
          </span>
        </div>
      </div>

      {!active ? (
        <div className="bg-[#111827] border border-slate-800 rounded-2xl p-7 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
            <Calculator className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">60-Second Poker Math Blitz</h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-md mx-auto">
              Drill exact PLO Pot-Sized Max Bets (<code className="text-emerald-400">3×Bet + Trail + Pot</code>), Pot Odds, MDF, and Outs under pressure.
            </p>
          </div>
          {timeLeft === 0 && (
            <div className="inline-block bg-slate-900 border border-amber-500/40 rounded-xl px-6 py-3">
              <div className="text-xs text-slate-400 uppercase">Final Score ({roundStats.correct}/{roundStats.total})</div>
              <div className="text-3xl font-mono font-bold text-amber-400 tabular-nums">{score}</div>
            </div>
          )}
          <button
            onClick={startBlitz}
            className="w-full sm:w-auto min-h-[54px] px-8 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-base inline-flex items-center justify-center gap-2 active:scale-95 transition"
          >
            <Play className="w-5 h-5 fill-current" /> {timeLeft === 0 ? 'Play Again' : 'Start 60s Blitz'}
          </button>
        </div>
      ) : (
        <div className="bg-[#111827] border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-1 rounded bg-emerald-500/15 text-emerald-400 font-mono text-xs font-bold">{question.category}</span>
            <span className="text-xs font-mono text-amber-400">Streak: {streak} 🔥</span>
          </div>

          {question.cards && (
            <div className="flex flex-wrap items-center justify-center gap-4 bg-slate-900/70 p-3 rounded-xl border border-slate-800">
              <div className="flex gap-1.5">
                {question.cards.hole.map((c) => <PlayingCard key={c.id} card={c} fourColor={fourColor} size="sm" />)}
              </div>
              <div className="flex gap-1.5">
                {question.cards.board.map((c) => <PlayingCard key={c.id} card={c} fourColor={fourColor} size="sm" />)}
              </div>
            </div>
          )}

          <p className="text-base sm:text-xl font-semibold text-white text-center leading-snug">{question.prompt}</p>

          <div className="grid grid-cols-2 gap-3 max-w-lg mx-auto">
            {question.options.map((opt, idx) => {
              let cls = 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-white';
              if (feedback) {
                if (opt === feedback.correct) cls = 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold';
                else if (opt === feedback.picked) cls = 'bg-rose-500/85 text-white border-rose-400';
                else cls = 'bg-slate-900/40 text-slate-500 border-slate-800';
              }
              return (
                <button
                  key={opt}
                  disabled={!!feedback}
                  onClick={() => handleOption(opt)}
                  className={`min-h-[60px] rounded-xl border font-mono text-lg font-bold transition active:scale-95 touch-manipulation flex items-center justify-center gap-1.5 ${cls}`}
                >
                  <span className="hidden sm:inline text-xs opacity-50">[{idx + 1}]</span>
                  {opt}
                </button>
              );
            })}
          </div>

          {feedback && (
            <div className="bg-rose-950/40 border border-rose-500/40 rounded-xl p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-xs sm:text-sm text-rose-200 font-mono"><strong>Formula:</strong> {feedback.formula} (Timer paused)</div>
              <button onClick={continueAfterMiss} className="w-full sm:w-auto min-h-[44px] px-5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs shrink-0">
                Continue
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
11. MODE 4: BLOCKER & NUT-READING DETECTIVE
   ============================================================================ */

function BlockerDetective({ variant, fourColor, onRecordDecision, onQueueSRS }) {
  const filtered = useMemo(() => {
    const matches = BLOCKER_SCENARIOS.filter((s) => s.variant === variant);
    return matches.length > 0 ? matches : BLOCKER_SCENARIOS;
  }, [variant]);

  const [idx, setIdx] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    setIdx(0);
    setResult(null);
  }, [variant]);

  const scenario = filtered[idx % filtered.length];

  const handleSelect = useCallback(
    (opt) => {
      if (result) return;
      const isCorrect = opt === scenario.optimal;
      const evLoss = isCorrect ? 0 : 1.45;
      if (isCorrect) { soundEngine.playCorrect(); triggerHaptic(20); }
      else {
        soundEngine.playError();
        triggerHaptic([35, 30, 35]);
        onQueueSRS({ type: 'blocker', variant: scenario.variant, evLoss, payload: scenario });
      }
      setResult({ opt, isCorrect, evLoss });
      onRecordDecision({
        skillKey: 'blockers',
        extraSkillKey: scenario.variant === 'PLO' ? 'plo' : undefined,
        evLoss,
        leakCategory: 'River Bluff-Catching',
        mode: 'blockers',
      });
    },
    [result, scenario, onRecordDecision, onQueueSRS]
  );

  const nextPuzzle = useCallback(() => {
    soundEngine.playCard();
    setIdx((i) => (i + 1) % filtered.length);
    setResult(null);
  }, [filtered.length]);

  useEffect(() => {
    const onKey = (e) => {
      if (isEditableTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space' && result) {
        e.preventDefault();
        nextPuzzle();
      } else if (!result && ['1', '2', '3', '4'].includes(e.key)) {
        const opt = scenario.options[Number(e.key) - 1];
        if (opt) handleSelect(opt);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [result, nextPuzzle, scenario, handleSelect]);

  return (
    <div className="bg-[radial-gradient(ellipse_at_center,#064E3B_0%,#022C22_100%)] border-2 border-emerald-800/60 rounded-2xl p-4 sm:p-7 shadow-2xl space-y-5">
      <div className="flex items-center justify-between">
        <span className="px-2.5 py-1 rounded-full bg-slate-950/75 border border-emerald-500/40 text-emerald-300 font-mono text-xs font-bold">
          {scenario.variant} · BLOCKER #{(idx % filtered.length) + 1}/{filtered.length}
        </span>
        <span className="text-xs font-mono text-emerald-200/70">Card Removal</span>
      </div>

      <div className="bg-slate-950/60 border border-emerald-900/60 rounded-xl p-3 text-xs sm:text-sm text-emerald-100 text-center">
        {scenario.line}
      </div>

      <div className="space-y-4">
        <div className="text-center space-y-1.5">
          <div className="text-[11px] uppercase tracking-wider text-emerald-200/70 font-semibold">Board</div>
          <div className="flex justify-center gap-1 sm:gap-2">
            {scenario.board.map((s) => <PlayingCard key={s} card={parseCard(s)} fourColor={fourColor} size="sm" />)}
          </div>
        </div>
        <div className="text-center space-y-1.5">
          <div className="text-[11px] uppercase tracking-wider text-emerald-200/70 font-semibold">Hero Hand</div>
          <div className="flex justify-center gap-1.5 sm:gap-2">
            {scenario.heroHole.map((s) => <PlayingCard key={s} card={parseCard(s)} fourColor={fourColor} size="sm" />)}
          </div>
        </div>
      </div>

      <p className="text-sm sm:text-lg font-semibold text-white text-center">{scenario.prompt}</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {scenario.options.map((opt, i) => {
          let cls = 'bg-slate-950/85 hover:bg-slate-900 border-slate-700 text-white';
          if (result) {
            if (opt === scenario.optimal) cls = 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold';
            else if (opt === result.opt) cls = 'bg-rose-500/85 text-white border-rose-400';
            else cls = 'bg-slate-950/40 text-slate-500 border-slate-800';
          }
          return (
            <button
              key={opt}
              disabled={!!result}
              onClick={() => handleSelect(opt)}
              className={`min-h-[52px] px-4 rounded-xl border text-sm font-bold transition active:scale-95 touch-manipulation text-left flex items-center gap-2 ${cls}`}
            >
              <span className="hidden sm:inline font-mono text-[11px] opacity-60">[{i + 1}]</span>
              {opt}
            </button>
          );
        })}
      </div>

      {result && (
        <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="bg-emerald-950/40 border border-emerald-500/30 rounded-lg p-2.5">
              <div className="text-emerald-400 font-bold uppercase mb-1">You Block</div>
              <ul className="list-disc list-inside text-slate-200">{scenario.blocked.map((b) => <li key={b}>{b}</li>)}</ul>
            </div>
            <div className="bg-amber-950/40 border border-amber-500/30 rounded-lg p-2.5">
              <div className="text-amber-400 font-bold uppercase mb-1">Unblocked</div>
              <ul className="list-disc list-inside text-slate-200">{scenario.unblocked.map((u) => <li key={u}>{u}</li>)}</ul>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-slate-300">{scenario.reason}</p>
          <button onClick={nextPuzzle} className="w-full sm:w-auto min-h-[48px] px-6 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5 ml-auto">
            Next Puzzle <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
12. MODE 5: HEADS-UP BOT ARENA ("THE GAUNTLET")
   ============================================================================ */

function getBotHandStrength(variant, hole, board) {
  if (board.length === 0) {
    if (variant === 'PLO') return analyzePLOHand(hole, 'BB').score / 100;
    const r1 = RANK_DESC.indexOf(hole[0].rank);
    const r2 = RANK_DESC.indexOf(hole[1].rank);
    return scoreNLHCanonical(Math.min(r1, r2), Math.max(r1, r2), hole[0].suit === hole[1].suit) / 100;
  }
  const evalRes = evaluateHand(variant, hole, board);
  const { tier } = analyzePostflopStrength(variant, hole, board, evalRes);
  return (
    {
      monster: 0.95,
      strong: 0.78,
      strongDraw: 0.65,
      medium: 0.50,
      weakPair: 0.34,
      weakDraw: 0.30,
      air: 0.12,
    }[tier] ?? 0.25
  );
}

function BotArena({ variant, fourColor, arenaStats, onRecordArenaHand, onHandLockChange }) {
  const [botKey, setBotKey] = useState('gto');
  const [queuedBotKey, setQueuedBotKey] = useState(null);
  const [posMode, setPosMode] = useState('alt'); // 'alt' | 'btn' | 'bb'
  const heroIsBtnRef = useRef(true);
  const [showHud, setShowHud] = useState(true);
  const [equity, setEquity] = useState(null);
  const [hand, setHand] = useState(null);
  const bot = BOT_PROFILES[botKey];

  const r1 = (n) => Math.round(n * 10) / 10;

  const dealHand = useCallback(
    (overrideBotKey = null, overrideHeroIsBtn = null) => {
      const targetKey = overrideBotKey || botKey;
      const targetBot = BOT_PROFILES[targetKey];
      const heroIsBtn =
        typeof overrideHeroIsBtn === 'boolean' ? overrideHeroIsBtn : heroIsBtnRef.current;
      heroIsBtnRef.current = heroIsBtn;

      soundEngine.playCard();
      setEquity(null);
      const deck = shuffleDeck(createDeck());
      const n = variant === 'PLO' ? 4 : 2;
      const heroHole = deck.slice(0, n);
      const botHole = deck.slice(n, n * 2);
      const fullBoard = deck.slice(n * 2, n * 2 + 5);

      if (heroIsBtn) {
        setHand({
          variant,
          heroIsBtn: true,
          botActedOnStreet: false,
          street: 0,
          heroHole,
          botHole,
          fullBoard,
          pot: 3,
          heroStack: 99,
          botStack: 98,
          toCall: 1,
          status: 'playing',
          message: `Preflop: Blinds 1bb/2bb. You post 1bb (BTN/SB), ${targetBot.name} posts 2bb (BB).`,
          replay: [],
        });
      } else {
        const preStrength = getBotHandStrength(variant, botHole, []);
        const botOpens =
          targetKey === 'lag'
            ? preStrength >= 0.30 || Math.random() < 0.65
            : targetKey === 'nit'
            ? preStrength >= 0.56
            : targetKey === 'station'
            ? preStrength >= 0.64
            : preStrength >= 0.42 || Math.random() < 0.35;

        if (botOpens) {
          // Villain (BTN/SB) posts 1bb and raises to 6bb (5bb additional); Hero (BB) posted 2bb -> 4bb to call
          setHand({
            variant,
            heroIsBtn: false,
            botActedOnStreet: true,
            street: 0,
            heroHole,
            botHole,
            fullBoard,
            pot: 8,
            heroStack: 98,
            botStack: 94,
            toCall: 4,
            status: 'playing',
            message: `Preflop: ${targetBot.name} (BTN/SB) raises to 6bb. Action on you in BB (4bb to call).`,
            replay: [],
          });
        } else {
          // Villain (BTN/SB) completes 1bb to 2bb; Hero (BB) has option
          setHand({
            variant,
            heroIsBtn: false,
            botActedOnStreet: true,
            street: 0,
            heroHole,
            botHole,
            fullBoard,
            pot: 4,
            heroStack: 98,
            botStack: 98,
            toCall: 0,
            status: 'playing',
            message: `Preflop: ${targetBot.name} (BTN/SB) completes 2bb. Your option in BB.`,
            replay: [],
          });
        }
      }
    },
    [variant, botKey]
  );

  useEffect(() => {
    dealHand();
  }, [dealHand]);

  const isHandInProgress = Boolean(hand && hand.status === 'playing' && hand.replay.length > 0);

  useEffect(() => {
    onHandLockChange?.(isHandInProgress);
    return () => onHandLockChange?.(false);
  }, [isHandInProgress, onHandLockChange]);

  const handleSelectBot = (nextKey) => {
    if (nextKey === botKey && !queuedBotKey) return;
    if (isHandInProgress) {
      setQueuedBotKey(nextKey === botKey ? null : nextKey);
    } else {
      setQueuedBotKey(null);
      setBotKey(nextKey);
    }
  };

  const handleSelectPosMode = (nextMode) => {
    setPosMode(nextMode);
    if (isHandInProgress) return;
    if (nextMode === 'btn' && (!hand || !hand.heroIsBtn || hand.status !== 'playing')) {
      dealHand(null, true);
    } else if (nextMode === 'bb' && (!hand || hand.heroIsBtn || hand.status !== 'playing')) {
      dealHand(null, false);
    }
  };

  const handleNextHand = () => {
    const nextIsBtn =
      posMode === 'btn' ? true : posMode === 'bb' ? false : !(hand?.heroIsBtn ?? true);
    heroIsBtnRef.current = nextIsBtn;
    if (queuedBotKey && queuedBotKey !== botKey) {
      const next = queuedBotKey;
      setQueuedBotKey(null);
      setBotKey(next);
    } else {
      dealHand(null, nextIsBtn);
    }
  };

  // Always compute equity in background so EV replay stays accurate even if HUD is hidden
  useEffect(() => {
    if (!hand || hand.status !== 'playing') return;
    let cancelled = false;
    setEquity(null);
    const vb =
      hand.street === 0
        ? []
        : hand.street === 1
        ? hand.fullBoard.slice(0, 3)
        : hand.street === 2
        ? hand.fullBoard.slice(0, 4)
        : hand.fullBoard;
    simulateEquityAsync(hand.variant, hand.heroHole, vb, 500).then((eq) => {
      if (!cancelled) setEquity(eq);
    });
    return () => { cancelled = true; };
  }, [hand?.street, hand?.heroHole, hand?.status]);

  const visibleBoard = useMemo(() => {
    if (!hand || hand.street === 0) return [];
    if (hand.street === 1) return hand.fullBoard.slice(0, 3);
    if (hand.street === 2) return hand.fullBoard.slice(0, 4);
    return hand.fullBoard;
  }, [hand]);

  const maxBet = useMemo(() => {
    if (!hand) return 10;
    const effMax = r1(Math.min(hand.heroStack, hand.toCall + hand.botStack));
    if (hand.variant === 'PLO') {
      return r1(Math.min(effMax, calculateMaxPotAdditional(hand.pot, hand.toCall)));
    }
    return effMax;
  }, [hand]);

  const canRaise = hand ? maxBet > hand.toCall : false;

  // Deduplicated raise/bet sizing buttons with exact bb labels
  const betOptions = useMemo(() => {
    if (!hand || !canRaise) return [];
    const minRaise = r1(
      Math.min(
        maxBet,
        hand.toCall > 0
          ? hand.street === 0
            ? Math.max(hand.toCall + 2, hand.toCall * 2)
            : hand.toCall * 2
          : 2
      )
    );
    const potAfterCall = hand.pot + hand.toCall;
    const candidates = [
      { type: '33', tag: '33%', amt: r1(Math.min(maxBet, Math.max(minRaise, hand.toCall + Math.round(potAfterCall * 0.33)))), cls: 'bg-emerald-600/90 hover:bg-emerald-500 text-slate-950' },
      { type: '66', tag: '66%', amt: r1(Math.min(maxBet, Math.max(minRaise, hand.toCall + Math.round(potAfterCall * 0.66)))), cls: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950' },
      { type: 'pot', tag: 'POT', amt: r1(Math.min(maxBet, Math.max(minRaise, hand.toCall + Math.round(potAfterCall)))), cls: 'bg-amber-500 hover:bg-amber-400 text-slate-950' },
      { type: 'jam', tag: hand.variant === 'PLO' ? 'MAX POT' : 'ALL-IN', amt: maxBet, cls: 'bg-rose-500 hover:bg-rose-400 text-white' },
    ];
    const deduped = new Map();
    candidates.forEach((c) => deduped.set(c.amt, c));
    return [...deduped.values()];
  }, [hand, canRaise, maxBet]);

  const act = (type, explicitAmt = null) => {
    if (!hand || hand.status !== 'playing') return;
    const streetNames = ['Preflop', 'Flop', 'Turn', 'River'];
    const stName = streetNames[hand.street];
    const villainSeatTag = hand.heroIsBtn ? 'BB' : 'BTN/SB';
    const heroSeatTag = hand.heroIsBtn ? 'BTN/SB' : 'BB';

    if (type === 'fold') {
      if (hand.toCall === 0) return;
      soundEngine.playError();
      triggerHaptic([30, 20, 30]);
      const evDelta = equity === null ? 0 : equity > 45 ? -1.8 : 0;
      const advice = equity === null ? 'Equity pending.' : equity > 45 ? `Folded with ~${equity}% equity.` : 'Disciplined fold.';
      const replay = [...hand.replay, { street: stName, action: 'Fold', evDelta, advice }];
      setHand({ ...hand, status: 'lost', message: `You folded (${heroSeatTag}). ${bot.name} (${villainSeatTag}) wins ${hand.pot}bb.`, replay });
      onRecordArenaHand(r1(hand.heroStack - 100));
      return;
    }

    soundEngine.playChip();
    triggerHaptic(14);

    const isOopFirstCheck =
      type === 'call' && hand.toCall === 0 && !hand.heroIsBtn && hand.street > 0 && !hand.botActedOnStreet;
    const isCheckRaise =
      type !== 'call' && hand.toCall > 0 && !hand.heroIsBtn && hand.street > 0 && hand.botActedOnStreet;

    let betSize = 0;
    let actionLabel = 'Check/Call';
    if (type === 'call') {
      betSize = r1(Math.min(hand.heroStack, hand.toCall));
      actionLabel = hand.toCall > 0 ? `Call ${betSize}bb` : 'Check';
    } else {
      betSize = explicitAmt ?? maxBet;
      if (isCheckRaise) actionLabel = `Check-Raise (${betSize}bb)`;
      else if (type === '33') actionLabel = hand.toCall > 0 ? `Raise (${betSize}bb)` : `Bet 33% (${betSize}bb)`;
      else if (type === '66') actionLabel = hand.toCall > 0 ? `Raise 66% (${betSize}bb)` : `Bet 66% (${betSize}bb)`;
      else if (type === 'pot') actionLabel = `Pot (${betSize}bb)`;
      else actionLabel = hand.variant === 'PLO' ? `Max Pot (${betSize}bb)` : `All-In (${betSize}bb)`;
    }

    const missedValueCheck =
      type === 'call' &&
      equity !== null &&
      (isOopFirstCheck ? hand.street === 3 && equity > 78 && bot.key !== 'lag' : equity > 72);

    const evDelta =
      equity === null
        ? 0
        : (type === 'pot' || type === 'jam') && equity < 35
        ? -1.35
        : missedValueCheck
        ? -0.65
        : 0;
    const advice =
      equity === null
        ? 'Equity pending.'
        : evDelta === 0
        ? isOopFirstCheck
          ? 'Standard OOP check in flow.'
          : 'Solid equity-aligned sizing.'
        : type === 'call'
        ? `Missed thin value (${equity}% eq).`
        : `Over-sized with ${equity}% equity.`;
    const newReplay = [...hand.replay, { street: stName, action: actionLabel, evDelta, advice }];

    // If Hero (BB, OOP) checks first on a postflop street, Villain (BTN/SB, IP) now acts on this street
    if (isOopFirstCheck) {
      const curBotStrength = getBotHandStrength(hand.variant, hand.botHole, visibleBoard);
      const baseStabProb = curBotStrength >= 0.72 ? 0.80 : curBotStrength >= 0.48 ? 0.40 : bot.bluffRate;
      const styleMod = bot.key === 'lag' ? 0.16 : bot.key === 'station' ? -0.10 : 0;
      const botBets = Math.random() < Math.max(0.08, Math.min(0.92, baseStabProb + styleMod));
      const stabFrac = curBotStrength >= 0.72 ? 0.66 : 0.5;
      const rawStab = Math.max(2, Math.round(hand.pot * stabFrac));
      const maxBotStab =
        hand.variant === 'PLO'
          ? Math.min(hand.botStack, hand.heroStack, hand.pot)
          : Math.min(hand.botStack, hand.heroStack);
      const botStabAmt = botBets ? r1(Math.min(maxBotStab, rawStab)) : 0;

      if (botStabAmt > 0) {
        setHand({
          ...hand,
          pot: r1(hand.pot + botStabAmt),
          botStack: r1(hand.botStack - botStabAmt),
          toCall: botStabAmt,
          botActedOnStreet: true,
          message: `${bot.name} (${villainSeatTag}) bets ${botStabAmt}bb on the ${stName}. Action back on you (${heroSeatTag}).`,
          replay: newReplay,
        });
        return;
      }
      // Otherwise Villain checks back IP -> fall through to street advance / showdown
    }

    const botStrength = getBotHandStrength(hand.variant, hand.botHole, visibleBoard);
    const foldThreshold = betSize >= hand.pot * 0.75 ? 0.44 : 0.34;
    const botFolds = betSize > hand.toCall && botStrength < foldThreshold && Math.random() < bot.foldRate;

    if (botFolds) {
      soundEngine.playCorrect();
      const wonPot = hand.pot;
      const finalHeroStack = r1(hand.heroStack + wonPot);
      setHand({
        ...hand,
        pot: wonPot,
        heroStack: finalHeroStack,
        status: 'won',
        message: `${bot.name} (${villainSeatTag}) folds! You win ${wonPot}bb.`,
        replay: newReplay,
      });
      onRecordArenaHand(r1(finalHeroStack - 100));
      return;
    }

    const botCall = r1(Math.min(hand.botStack, Math.max(0, betSize - hand.toCall)));
    const nextPot = r1(hand.pot + betSize + botCall);
    const nextHeroStack = r1(hand.heroStack - betSize);
    const nextBotStack = r1(hand.botStack - botCall);

    if (hand.street >= 3 || nextHeroStack <= 0 || nextBotStack <= 0) {
      const hEval = evaluateHand(hand.variant, hand.heroHole, hand.fullBoard);
      const bEval = evaluateHand(hand.variant, hand.botHole, hand.fullBoard);
      let status = 'tie';
      let msg = `Split Pot ${nextPot}bb (${hEval.label}).`;
      let finalHeroStack = r1(nextHeroStack + nextPot / 2);
      let finalBotStack = r1(nextBotStack + nextPot / 2);

      if (hEval.score > bEval.score) {
        status = 'won';
        soundEngine.playCorrect(2);
        msg = `You WIN ${nextPot}bb! ${hEval.label} beats ${bEval.label}.`;
        finalHeroStack = r1(nextHeroStack + nextPot);
        finalBotStack = nextBotStack;
      } else if (bEval.score > hEval.score) {
        status = 'lost';
        soundEngine.playError();
        msg = `${bot.name} wins ${nextPot}bb (${bEval.label} beats ${hEval.label}).`;
        finalHeroStack = nextHeroStack;
        finalBotStack = r1(nextBotStack + nextPot);
      }

      setHand({
        ...hand,
        street: 4,
        pot: nextPot,
        heroStack: finalHeroStack,
        botStack: finalBotStack,
        toCall: 0,
        status,
        message: msg,
        replay: newReplay,
      });
      onRecordArenaHand(r1(finalHeroStack - 100));
      return;
    }

    const nextStreet = hand.street + 1;

    // When Hero is BB (OOP), Hero acts FIRST on the next street
    if (!hand.heroIsBtn) {
      const actionPrefix = isOopFirstCheck
        ? `${bot.name} (${villainSeatTag}) checks back the ${stName}. `
        : betSize > hand.toCall
        ? `${bot.name} (${villainSeatTag}) calls. `
        : '';
      setHand({
        ...hand,
        street: nextStreet,
        pot: nextPot,
        heroStack: nextHeroStack,
        botStack: nextBotStack,
        toCall: 0,
        botActedOnStreet: false,
        message: `${actionPrefix}${streetNames[nextStreet]}: Action on you first (BB · OOP).`,
        replay: newReplay,
      });
      return;
    }

    // When Hero is BTN/SB (IP), Villain (BB, OOP) acts FIRST on the next street
    const nextBoard =
      nextStreet === 1
        ? hand.fullBoard.slice(0, 3)
        : nextStreet === 2
        ? hand.fullBoard.slice(0, 4)
        : hand.fullBoard;
    const nextBotStrength = getBotHandStrength(hand.variant, hand.botHole, nextBoard);

    const baseLeadProb = nextBotStrength >= 0.72 ? 0.76 : nextBotStrength >= 0.48 ? 0.34 : bot.bluffRate;
    const styleMod = bot.key === 'lag' ? 0.14 : bot.key === 'station' ? -0.10 : 0;
    const botLeads = Math.random() < Math.max(0.05, Math.min(0.92, baseLeadProb + styleMod));
    const leadFrac = nextBotStrength >= 0.72 ? 0.66 : 0.5;
    const rawLead = Math.max(2, Math.round(nextPot * leadFrac));
    const maxBotLead = hand.variant === 'PLO'
      ? Math.min(nextBotStack, nextHeroStack, nextPot)
      : Math.min(nextBotStack, nextHeroStack);
    const botLeadAmt = botLeads ? r1(Math.min(maxBotLead, rawLead)) : 0;

    setHand({
      ...hand,
      street: nextStreet,
      pot: r1(nextPot + botLeadAmt),
      heroStack: nextHeroStack,
      botStack: r1(nextBotStack - botLeadAmt),
      toCall: botLeadAmt,
      botActedOnStreet: true,
      message:
        botLeadAmt > 0
          ? `${bot.name} (${villainSeatTag}) bets ${botLeadAmt}bb on the ${streetNames[nextStreet]}.`
          : `${bot.name} (${villainSeatTag}) checks the ${streetNames[nextStreet]}. Action on you (${heroSeatTag}).`,
      replay: newReplay,
    });
  };

  if (!hand) return null;

  const heroPosLabel = hand.heroIsBtn ? 'BTN / SB' : 'BB';
  const villainPosLabel = hand.heroIsBtn ? 'BB' : 'BTN / SB';
  const streetBadgeLabel = ['PREFLOP', 'FLOP', 'TURN', 'RIVER', 'SHOWDOWN'][hand.street] || 'HAND';

  const betGridCols =
    betOptions.length <= 1
      ? 'grid-cols-1'
      : betOptions.length === 2
      ? 'grid-cols-2'
      : betOptions.length === 3
      ? 'grid-cols-3'
      : 'grid-cols-2 sm:grid-cols-4';

  return (
    <div className="space-y-3">
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1 items-center">
          {Object.values(BOT_PROFILES).map((p) => {
            const isCurrent = botKey === p.key;
            const isQueued = queuedBotKey === p.key;
            return (
              <button
                key={p.key}
                onClick={() => handleSelectBot(p.key)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition ${
                  isCurrent
                    ? 'bg-emerald-500 text-slate-950'
                    : isQueued
                    ? 'bg-amber-500/20 border border-amber-400/50 text-amber-300'
                    : 'bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                <ArchetypeIcon styleKey={p.key} className="w-3.5 h-3.5" />
                {p.name}
                {isQueued && <span className="text-[10px] font-mono opacity-80">(Next)</span>}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center bg-slate-900 border border-slate-700 rounded-lg p-0.5 text-[11px] font-mono">
            <span className="px-1.5 text-slate-400">Pos:</span>
            {[
              { id: 'alt', label: 'Alt' },
              { id: 'btn', label: 'BTN' },
              { id: 'bb', label: 'BB' },
            ].map((opt) => (
              <button
                key={opt.id}
                onClick={() => handleSelectPosMode(opt.id)}
                title={
                  opt.id === 'alt'
                    ? 'Alternate button every hand'
                    : opt.id === 'btn'
                    ? 'Play on Button / Small Blind (IP)'
                    : 'Play in Big Blind (OOP)'
                }
                className={`px-2 py-1 rounded-md font-bold transition ${
                  posMode === opt.id
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <span className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-slate-300 tabular-nums">
            {arenaStats.handsPlayed}H · <strong className={arenaStats.netBB >= 0 ? 'text-emerald-400' : 'text-rose-400'}>{arenaStats.netBB >= 0 ? '+' : ''}{arenaStats.netBB}bb</strong>
          </span>
          <button
            onClick={() => setShowHud((s) => !s)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-mono border ${showHud ? 'bg-amber-500/15 border-amber-500/40 text-amber-300' : 'bg-slate-900 border-slate-700 text-slate-400'}`}
          >
            Equity HUD: {showHud ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      <div className="bg-[radial-gradient(ellipse_at_center,#064E3B_0%,#022C22_100%)] border-2 border-emerald-800/60 rounded-2xl p-4 sm:p-6 shadow-2xl space-y-5">
        {/* Villain Seat & Position */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/65 border border-emerald-900/60 rounded-xl p-2.5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {!hand.heroIsBtn && (
                <span
                  className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-amber-400 text-slate-950 font-mono text-[10px] font-black shadow ring-2 ring-amber-200/60 shrink-0"
                  title="Villain has the Dealer Button"
                >
                  D
                </span>
              )}
              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 font-mono text-xs font-bold text-white">
                VILLAIN: {villainPosLabel}
              </span>
              <span
                className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold border ${
                  !hand.heroIsBtn
                    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                    : 'bg-slate-800 border-slate-600 text-slate-300'
                }`}
              >
                {!hand.heroIsBtn ? 'IP (In Position)' : 'OOP (Out of Position)'}
              </span>
              <span className={`px-2 py-0.5 rounded border text-[11px] font-bold flex items-center gap-1 ${bot.badgeClass}`}>
                <ArchetypeIcon styleKey={bot.key} className="w-3 h-3" />
                {bot.name}
              </span>
              <span className="font-mono text-[10px] text-emerald-400">
                VPIP {bot.vpip} · FCB {bot.foldToCb}
              </span>
            </div>
            <div className="text-[11px] text-slate-400">{bot.desc}</div>
          </div>
          <div className="flex items-center gap-2 shrink-0 ml-auto">
            <div className="flex gap-1">
              {hand.botHole.map((c, i) => <PlayingCard key={i} card={c} fourColor={fourColor} size="xs" faceDown={hand.status === 'playing' || hand.street < 4} />)}
            </div>
            <span className="font-mono text-xs font-bold text-amber-400 tabular-nums">{hand.botStack}bb</span>
          </div>
        </div>

        {/* Pot & Board */}
        <div className="text-center space-y-2.5">
          <div className="inline-flex flex-wrap items-center justify-center gap-2.5 px-3.5 py-1 rounded-full bg-slate-950/80 border border-amber-500/40 font-mono text-xs sm:text-sm tabular-nums">
            <span className="text-emerald-300 font-bold">{streetBadgeLabel}</span>
            <span className="text-amber-400 font-bold border-l border-slate-700 pl-2.5">POT: {hand.pot}bb</span>
            {hand.variant === 'PLO' && <span className="text-emerald-300 border-l border-slate-700 pl-2.5">PLO Max: {maxBet}bb</span>}
          </div>
          <div className="flex justify-center gap-1 sm:gap-2 min-h-[74px] items-center">
            {visibleBoard.length === 0 ? (
              <span className="text-xs font-mono text-emerald-200/50 uppercase tracking-widest">Preflop</span>
            ) : (
              visibleBoard.map((c) => <PlayingCard key={c.id} card={c} fourColor={fourColor} size="sm" />)
            )}
          </div>
          <div className="text-xs sm:text-sm font-medium text-emerald-100">{hand.message}</div>
        </div>

        {/* Hero Seat & Position */}
        <div className="flex flex-col items-center gap-2">
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {hand.heroIsBtn && (
              <span
                className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-amber-400 text-slate-950 font-mono text-[10px] font-black shadow ring-2 ring-amber-200/60 shrink-0"
                title="You have the Dealer Button"
              >
                D
              </span>
            )}
            <span className="px-2.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 font-mono text-xs font-bold text-amber-300">
              YOU: {heroPosLabel}
            </span>
            <span
              className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold border ${
                hand.heroIsBtn
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                  : 'bg-rose-500/20 border-rose-400/40 text-rose-300'
              }`}
            >
              {hand.heroIsBtn ? 'IP (In Position)' : 'OOP (Out of Position)'}
            </span>
            {hand.status === 'playing' && hand.toCall > 0 && (
              <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/45 font-mono text-[10px] font-bold text-rose-300 tabular-nums">
                TO CALL: {Math.min(hand.heroStack, hand.toCall)}bb
              </span>
            )}
          </div>
          <div className="flex gap-1.5 sm:gap-2">
            {hand.heroHole.map((c) => <PlayingCard key={c.id} card={c} fourColor={fourColor} size="md" />)}
          </div>
          <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
            <span className="text-slate-200">STACK: <strong>{hand.heroStack}bb</strong></span>
            {showHud && equity !== null && hand.status === 'playing' && (
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold">
                Equity: {equity}%
              </span>
            )}
          </div>
        </div>

        {/* Action Dock */}
        {hand.status === 'playing' ? (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => act('fold')}
                disabled={hand.toCall === 0}
                className="min-h-[50px] rounded-xl bg-rose-950/85 hover:bg-rose-900 disabled:opacity-40 disabled:cursor-not-allowed border border-rose-500/40 text-rose-200 font-bold text-sm active:scale-95 transition"
              >
                Fold
              </button>
              <button onClick={() => act('call')} className="min-h-[50px] rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-600 text-white font-bold text-sm active:scale-95 transition">
                {hand.toCall > 0 ? `Call ${Math.min(hand.heroStack, hand.toCall)}bb` : 'Check'}
              </button>
            </div>
            {betOptions.length > 0 && (
              <div className={`grid ${betGridCols} gap-1.5`}>
                {betOptions.map((opt) => (
                  <button
                    key={opt.type}
                    onClick={() => act(opt.type, opt.amt)}
                    className={`min-h-[46px] px-2 rounded-xl font-bold text-xs active:scale-95 transition tabular-nums ${opt.cls}`}
                  >
                    {opt.tag} · {opt.amt}bb
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-emerald-400">EV Leak Replay</span>
              <button onClick={handleNextHand} className="min-h-[40px] px-4 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs flex items-center gap-1">
                Next Hand <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-1.5">
              {hand.replay.map((r, i) => (
                <div key={i} className="flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-900/80 px-2.5 py-2 rounded-lg border border-slate-800">
                  <div>
                    <span className="font-mono text-slate-400 mr-2">{r.street}</span>
                    <strong className="text-white">{r.action}</strong>
                    <span className="text-slate-400 ml-2 hidden sm:inline">— {r.advice}</span>
                  </div>
                  <span className={`font-mono font-bold ${r.evDelta === 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {r.evDelta === 0 ? '0.00bb' : `${r.evDelta.toFixed(2)}bb`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
13. MODE 6: DAILY "SPOT OF THE DAY"
   ============================================================================ */

function DailySpot({ fourColor, progress, onSaveDailyStep, onCompleteDaily, onRecordDecision }) {
  const today = getUTCDateString();
  const savedToday = progress.daily.completedByDate[today];
  const inProgressToday = progress.daily.inProgressByDate?.[today];

  const gauntlet = useMemo(() => {
    const rng = mulberry32(hashString(`felt-labs-daily-${today}`));
    return [
      { type: 'postflop', data: generatePostflopSpot('NLH', rng, { villainStyle: 'gto' }) },
      { type: 'math', data: generateMathQuestion('PLOPot', rng) },
      { type: 'postflop', data: generatePostflopSpot('PLO', rng, { villainStyle: 'lag' }) },
      { type: 'math', data: generateMathQuestion('PotOdds', rng) },
      { type: 'blocker', data: BLOCKER_SCENARIOS[Math.floor(rng() * BLOCKER_SCENARIOS.length)] },
    ];
  }, [today]);

  const initial = savedToday || inProgressToday || [];
  const [step, setStep] = useState(initial.length);
  const [results, setResults] = useState(initial);
  const [lastFeedback, setLastFeedback] = useState(null);
  const [copied, setCopied] = useState(false);
  const prevTodayRef = useRef(today);

  useEffect(() => {
    const synced = savedToday || inProgressToday || [];
    const dayChanged = prevTodayRef.current !== today;
    prevTodayRef.current = today;
    if (dayChanged || (!lastFeedback && synced.length !== results.length)) {
      setResults(synced);
      setStep(synced.length);
      setLastFeedback(null);
    }
  }, [today, savedToday, inProgressToday, lastFeedback, results.length]);

  const isFinished = results.length >= 5 && !lastFeedback;
  const current = gauntlet[step];

  const submitAnswer = useCallback(
    (choice) => {
      if (isFinished || lastFeedback || !current) return;
      let evLoss = 0;
      let isOptimal = false;
      let skillKey = 'postflop';
      let extraSkillKey;
      let leakCategory = 'IP Postflop C-Betting';
      let optimal = '';
      let reason = '';

      if (current.type === 'postflop') {
        evLoss = current.data.evLossMap[choice] ?? 1.2;
        optimal = current.data.optimal;
        reason = current.data.reason;
        isOptimal = choice === optimal;
        skillKey = 'postflop';
        extraSkillKey = current.data.variant === 'PLO' ? 'plo' : undefined;
        leakCategory = current.data.leakCategory;
      } else if (current.type === 'math') {
        optimal = current.data.correct;
        reason = `Formula: ${current.data.formula}`;
        isOptimal = choice === optimal;
        evLoss = isOptimal ? 0 : 1.0;
        skillKey = 'math';
        extraSkillKey = current.data.leakCategory === 'PLO Pot-Limit Math' ? 'plo' : undefined;
        leakCategory = current.data.leakCategory;
      } else {
        optimal = current.data.optimal;
        reason = current.data.reason;
        isOptimal = choice === optimal;
        evLoss = isOptimal ? 0 : 1.5;
        skillKey = 'blockers';
        extraSkillKey = current.data.variant === 'PLO' ? 'plo' : undefined;
        leakCategory = 'River Bluff-Catching';
      }

      if (isOptimal) { soundEngine.playCorrect(); triggerHaptic(18); }
      else { soundEngine.playError(); triggerHaptic([30, 25, 30]); }

      const nextResults = [...results, { evLoss, isOptimal }];
      setResults(nextResults);
      setLastFeedback({ choice, optimal, isOptimal, evLoss, reason });
      onRecordDecision({ skillKey, extraSkillKey, evLoss, leakCategory, mode: 'daily' });
      if (nextResults.length === 5) onCompleteDaily(today, nextResults);
      else onSaveDailyStep(today, nextResults);
    },
    [isFinished, lastFeedback, current, results, today, onRecordDecision, onCompleteDaily, onSaveDailyStep]
  );

  const advanceHand = useCallback(() => {
    setLastFeedback(null);
    setStep(results.length);
  }, [results.length]);

  useEffect(() => {
    const onKey = (e) => {
      if (isFinished || !current || isEditableTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space' && lastFeedback) {
        e.preventDefault();
        advanceHand();
      } else if (!lastFeedback && ['1', '2', '3', '4'].includes(e.key)) {
        const opts = current.type === 'postflop' ? current.data.actions : current.data.options;
        const picked = opts[Number(e.key) - 1];
        if (picked) submitAnswer(picked);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFinished, current, lastFeedback, advanceHand, submitAnswer]);

  const copyScorecard = async () => {
    const squares = results.map((r) => (r.evLoss === 0 ? '🟩' : r.evLoss <= 0.8 ? '🟨' : '🟥')).join('');
    const totalLoss = results.reduce((a, b) => a + b.evLoss, 0).toFixed(2);
    const text = `FELT LABS Daily (${today})\n${squares}\nEV Loss: -${totalLoss}bb | IQ: ${progress.pokerIQ} | Streak: ${progress.daily.streak}🔥`;
    try {
      if (!navigator.clipboard?.writeText) return;
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const optionBtnClass = (val) => {
    if (!lastFeedback) return 'bg-slate-900 hover:bg-emerald-500 hover:text-slate-950 border-slate-700 text-white';
    if (val === lastFeedback.optimal) return 'bg-emerald-500 text-slate-950 border-emerald-400';
    if (val === lastFeedback.choice) return 'bg-rose-500/85 text-white border-rose-400';
    return 'bg-slate-900/40 text-slate-500 border-slate-800';
  };

  return (
    <div className="bg-[#111827] border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-emerald-400" /> Daily Spot Gauntlet
          </h2>
          <p className="text-xs font-mono text-slate-400">UTC Seed: {today}</p>
        </div>
        <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 font-mono text-xs font-bold flex items-center gap-1">
          <Flame className="w-3.5 h-3.5" /> {progress.daily.streak}
        </span>
      </div>

      <div className="flex gap-1.5">
        {[0, 1, 2, 3, 4].map((i) => {
          const r = results[i];
          const bg = !r ? (i === step && !isFinished ? 'bg-emerald-500/40 border-emerald-400' : 'bg-slate-800 border-slate-700')
            : r.evLoss === 0 ? 'bg-emerald-500 border-emerald-400' : r.evLoss <= 0.8 ? 'bg-amber-500 border-amber-400' : 'bg-rose-500 border-rose-400';
          return <div key={i} className={`h-2.5 flex-1 rounded-full border ${bg}`} />;
        })}
      </div>

      {isFinished ? (
        <div className="text-center py-5 space-y-4">
          <div className="text-4xl tracking-widest">{results.map((r) => (r.evLoss === 0 ? '🟩' : r.evLoss <= 0.8 ? '🟨' : '🟥')).join(' ')}</div>
          <div className="text-xl font-bold text-white">Gauntlet Complete!</div>
          <div className="text-xs font-mono text-slate-400">
            Total EV Loss: <span className="text-amber-400">-{results.reduce((a, b) => a + b.evLoss, 0).toFixed(2)}bb</span>
          </div>
          <button onClick={copyScorecard} className="w-full sm:w-auto min-h-[50px] px-6 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2">
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied Scorecard!' : 'Copy Shareable Scorecard'}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="text-xs font-mono text-emerald-400 uppercase">Hand {step + 1} / 5</div>
          {current.type === 'postflop' && (
            <div className="space-y-3">
              <div className="text-xs font-mono text-amber-200 bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-center">
                {current.data.currentStreetAction}
              </div>
              <div className="flex flex-wrap justify-center gap-4 bg-slate-900/80 p-3 rounded-xl border border-slate-800">
                <div className="flex gap-1">{current.data.heroHole.map((c) => <PlayingCard key={c.id} card={c} fourColor={fourColor} size="sm" />)}</div>
                <div className="flex gap-1">{current.data.board.map((c) => <PlayingCard key={c.id} card={c} fourColor={fourColor} size="sm" />)}</div>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 text-center">
                Hero {current.data.heroPos} ({current.data.heroIsIP ? 'IP' : 'OOP'}) · {current.data.handLabel} · Pot {current.data.pot}bb
              </p>
              <div className={`grid gap-2.5 ${current.data.actions.length === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'}`}>
                {current.data.actions.map((a, i) => (
                  <button key={a} disabled={!!lastFeedback} onClick={() => submitAnswer(a)} className={`min-h-[52px] px-2 rounded-xl border font-bold text-xs sm:text-sm transition active:scale-95 flex items-center justify-center gap-1.5 ${optionBtnClass(a)}`}>
                    <span className="hidden sm:inline font-mono text-[11px] opacity-60">[{i + 1}]</span>
                    {a}
                  </button>
                ))}
              </div>
            </div>
          )}
          {current.type === 'math' && (
            <div className="space-y-4">
              <p className="text-base font-semibold text-white text-center">{current.data.prompt}</p>
              <div className="grid grid-cols-2 gap-2.5">
                {current.data.options.map((o, i) => (
                  <button key={o} disabled={!!lastFeedback} onClick={() => submitAnswer(o)} className={`min-h-[54px] rounded-xl border font-mono font-bold text-base transition active:scale-95 flex items-center justify-center gap-1.5 ${optionBtnClass(o)}`}>
                    <span className="hidden sm:inline text-xs opacity-60">[{i + 1}]</span>
                    {o}
                  </button>
                ))}
              </div>
            </div>
          )}
          {current.type === 'blocker' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-400 text-center">{current.data.line}</p>
              <div className="flex flex-wrap justify-center gap-4 bg-slate-900/80 p-3 rounded-xl border border-slate-800">
                <div className="flex gap-1">{current.data.heroHole.map((s) => <PlayingCard key={s} card={parseCard(s)} fourColor={fourColor} size="sm" />)}</div>
                <div className="flex gap-1">{current.data.board.map((s) => <PlayingCard key={s} card={parseCard(s)} fourColor={fourColor} size="sm" />)}</div>
              </div>
              <p className="text-sm font-semibold text-white text-center">{current.data.prompt}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {current.data.options.map((o, i) => (
                  <button key={o} disabled={!!lastFeedback} onClick={() => submitAnswer(o)} className={`min-h-[52px] px-4 rounded-xl border font-bold text-sm transition active:scale-95 flex items-center gap-2 ${optionBtnClass(o)}`}>
                    <span className="hidden sm:inline font-mono text-[11px] opacity-60">[{i + 1}]</span>
                    {o}
                  </button>
                ))}
              </div>
            </div>
          )}

          {lastFeedback && (
            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className={`text-sm font-bold ${lastFeedback.isOptimal ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {lastFeedback.isOptimal ? 'OPTIMAL' : `LEAK (Best: ${lastFeedback.optimal})`} · -{lastFeedback.evLoss.toFixed(2)}bb
                </div>
                <p className="text-xs sm:text-sm text-slate-300">{lastFeedback.reason}</p>
              </div>
              <button onClick={advanceHand} className="w-full sm:w-auto min-h-[44px] px-5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs shrink-0">
                {results.length >= 5 ? 'View Scorecard' : 'Next Hand →'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
/* ============================================================================
14. SPACED REPETITION LEAK QUEUE (SRS "FIX MY LEAKS")
   ============================================================================ */

function SRSLeakQueue({ srsQueue, fourColor, onResolveSRS, onClose }) {
  const dueItems = srsQueue.filter((item) => item.nextDue <= Date.now());
  const [feedback, setFeedback] = useState(null);
  const current = dueItems[0];

  useEffect(() => {
    setFeedback(null);
  }, [current?.id]);

  const p = current?.payload;
  const options = current ? (current.type === 'postflop' ? p.actions : p.options) : [];
  const optimal = p?.optimal;

  const answer = useCallback(
    (choice) => {
      if (!current || feedback) return;
      const isCorrect = choice === optimal;
      if (isCorrect) { soundEngine.playCorrect(2); triggerHaptic(20); }
      else { soundEngine.playError(); triggerHaptic([35, 25, 35]); }
      setFeedback({ choice, isCorrect, optimal, reason: p.reason });
    },
    [current, feedback, optimal, p]
  );

  const advance = useCallback(() => {
    if (!current || !feedback) return;
    const wasCorrect = feedback.isCorrect;
    setFeedback(null);
    onResolveSRS(current.id, wasCorrect);
  }, [current, feedback, onResolveSRS]);

  useEffect(() => {
    const onKey = (e) => {
      if (!current || isEditableTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space' && feedback) {
        e.preventDefault();
        advance();
      } else if (!feedback && ['1', '2', '3', '4'].includes(e.key)) {
        const picked = options[Number(e.key) - 1];
        if (picked) answer(picked);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, feedback, options, answer, advance]);

  if (!current) {
    return (
      <div className="bg-[#111827] border border-slate-800 rounded-2xl p-7 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
          <Repeat className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-bold text-white">SRS Leak Queue Clear!</h3>
        <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
          Mistakes with EV loss ≥ 0.30bb in Preflop Dojo, Postflop Lab, or Blocker Detective are automatically queued here for spaced-repetition mastery.
        </p>
        <div className="text-xs font-mono text-slate-500">Tracked leak cards: {srsQueue.length}</div>
        {onClose && (
          <button onClick={onClose} className="min-h-[44px] px-5 rounded-xl bg-slate-800 text-slate-200 font-bold text-xs">
            Back to Analytics Overview
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="bg-[#111827] border border-amber-500/35 rounded-2xl p-4 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold">
          SRS BOX {current.box}/4 · {dueItems.length} DUE
        </span>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-slate-400 uppercase">{current.variant} · {current.type}</span>
          {onClose && (
            <button onClick={onClose} className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {current.type === 'postflop' && p.currentStreetAction && (
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-xs font-mono text-amber-200 text-center">
          {p.currentStreetAction}
        </div>
      )}

      <div className="flex flex-wrap justify-center gap-4 bg-slate-900/80 p-3.5 rounded-xl border border-slate-800">
        {current.type === 'preflop' && (
          <div className="flex gap-2">{p.cards.map((c) => <PlayingCard key={c.id} card={c} fourColor={fourColor} size="md" />)}</div>
        )}
        {current.type === 'postflop' && (
          <>
            <div className="flex gap-1">{p.heroHole.map((c) => <PlayingCard key={c.id} card={c} fourColor={fourColor} size="sm" />)}</div>
            <div className="flex gap-1">{p.board.map((c) => <PlayingCard key={c.id} card={c} fourColor={fourColor} size="sm" />)}</div>
          </>
        )}
        {current.type === 'blocker' && (
          <>
            <div className="flex gap-1">{p.heroHole.map((s) => <PlayingCard key={s} card={parseCard(s)} fourColor={fourColor} size="sm" />)}</div>
            <div className="flex gap-1">{p.board.map((s) => <PlayingCard key={s} card={parseCard(s)} fourColor={fourColor} size="sm" />)}</div>
          </>
        )}
      </div>

      <p className="text-sm sm:text-base font-semibold text-white text-center">
        {current.type === 'preflop'
          ? p.villainPos
            ? `HERO: ${p.pos} • vs. ${p.villainPos} ${p.openStr || '2.5bb'} Open • ${p.stackDepth || '100bb'}. Fix this -${Number(current.evLoss).toFixed(2)}bb leak:`
            : `Hero in ${p.pos} (${p.scenario || 'Open'}${p.openStr ? ` ${p.openStr}` : ''} ${p.stackDepth || ''}). Fix this -${Number(current.evLoss).toFixed(2)}bb leak:`
          : current.type === 'postflop'
          ? `Hero ${p.heroPos} (${p.heroIsIP ? 'IP' : 'OOP'}) vs ${p.villainPos} (${p.profile?.name || 'GTO'}) · ${p.handLabel}. Best play?`
          : p.prompt}
      </p>

      <div className={`grid gap-2.5 ${options.length === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'}`}>
        {options.map((opt, i) => {
          let cls = 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-white';
          if (feedback) {
            if (opt === optimal) cls = 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold';
            else if (opt === feedback.choice) cls = 'bg-rose-500/85 text-white border-rose-400';
            else cls = 'bg-slate-900/40 text-slate-500 border-slate-800';
          }
          return (
            <button key={opt} disabled={!!feedback} onClick={() => answer(opt)} className={`min-h-[52px] px-3 rounded-xl border text-xs sm:text-sm font-bold transition active:scale-95 flex items-center justify-center gap-1.5 ${cls}`}>
              <span className="hidden sm:inline font-mono text-[11px] opacity-60">[{i + 1}]</span>
              {opt}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className={`text-sm font-bold ${feedback.isCorrect ? 'text-emerald-400' : 'text-rose-400'}`}>
            {feedback.isCorrect
              ? current.box >= 4
                ? 'LEAK MASTERED & CLEARED!'
                : `LEAK PLUGGED! Promoted to Box ${current.box + 1}`
              : 'Reset to Box 1 — Queued to Retry'}
          </div>
          <p className="text-xs sm:text-sm text-slate-300">{feedback.reason}</p>
          <button onClick={advance} className="w-full sm:w-auto min-h-[48px] px-6 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm ml-auto flex items-center justify-center gap-1">
            Next Leak <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
15. MODE 7: ANALYTICS HUB (ELO, RADAR, SRS LEAK QUEUE, LEAK FINDER, BACKUP)
   ============================================================================ */

function AnalyticsHub({ progress, fourColor, onDrillLeak, onResolveSRS, onImportProgress, onResetProgress }) {
  const [showSRSDrill, setShowSRSDrill] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importMsg, setImportMsg] = useState('');
  const fileRef = useRef(null);
  const rank = getRankTier(progress.pokerIQ);

  const dueSRSCount = progress.srsQueue.filter((x) => x.nextDue <= Date.now()).length;
  const accuracy = progress.totalDecisions > 0 ? Math.round((progress.optimalDecisions / progress.totalDecisions) * 100) : 0;

  const rankedLeaks = useMemo(() => {
    return Object.entries(progress.leaks)
      .map(([name, d]) => ({
        name,
        ...d,
        bbPer100: d.hands > 0 ? Number(((d.evLoss / d.hands) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.bbPer100 - a.bbPer100);
  }, [progress.leaks]);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `felt-labs-v21-${getUTCDateString()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed && typeof parsed === 'object' && typeof parsed.pokerIQ === 'number' && parsed.skills && typeof parsed.skills === 'object') {
          onImportProgress(parsed);
          setImportMsg('Imported!');
        } else {
          setImportMsg('Invalid file.');
        }
      } catch {
        setImportMsg('Parse error.');
      }
      setTimeout(() => setImportMsg(''), 3000);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  if (showSRSDrill) {
    return (
      <SRSLeakQueue
        srsQueue={progress.srsQueue}
        fourColor={fourColor}
        onResolveSRS={onResolveSRS}
        onClose={() => setShowSRSDrill(false)}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Rank & Daily Goal Banner */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <DailyGoalRing count={progress.dailyHandsCount} goal={progress.dailyGoal} />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-lg font-mono font-bold text-white tabular-nums">IQ {progress.pokerIQ}</span>
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${rank.bg} ${rank.color}`}>
                {rank.name}
              </span>
            </div>
            <div className="text-xs text-slate-400">Daily Grind: {progress.dailyHandsCount}/{progress.dailyGoal} spots today</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums">
          <span className="text-emerald-400 font-bold">{accuracy}% Acc</span>
          <span className="text-amber-400 font-bold">-{progress.totalDecisions > 0 ? (progress.totalEvLoss / progress.totalDecisions).toFixed(2) : '0.00'}bb/spot</span>
          <span className="text-slate-300">
            Arena: <strong className={progress.arenaStats.netBB >= 0 ? 'text-emerald-400' : 'text-rose-400'}>{progress.arenaStats.netBB >= 0 ? '+' : ''}{progress.arenaStats.netBB}bb</strong> ({progress.arenaStats.handsPlayed}H)
          </span>
        </div>
      </div>

      {/* Spaced Repetition (SRS) Leak Queue Callout */}
      <div className="bg-[#111827] border border-amber-500/35 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
            <Repeat className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-white flex items-center gap-2">
              Spaced Repetition (SRS) Leak Queue
              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono text-[11px]">
                {dueSRSCount} Due
              </span>
            </div>
            <div className="text-xs text-slate-400">
              {dueSRSCount > 0
                ? 'Re-drill your exact past mistakes until mastered across 4 Leitner boxes.'
                : `All caught up! (${progress.srsQueue.length} cards tracked in memory)`}
            </div>
          </div>
        </div>
        <button
          onClick={() => setShowSRSDrill(true)}
          className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition shrink-0"
        >
          <Repeat className="w-3.5 h-3.5" /> {dueSRSCount > 0 ? `Review ${dueSRSCount} Leaks` : 'Open SRS Queue'}
        </button>
      </div>

      {/* Radar + Sparkline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">6-Axis Skill Radar</h3>
          <SkillRadarSVG skills={progress.skills} />
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Poker IQ Progression</h3>
            <EloSparklineSVG history={progress.eloHistory} />
          </div>
          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-800 text-xs font-mono">
            {Object.entries(progress.skills).map(([k, v]) => (
              <div key={k} className="bg-slate-900 rounded-lg p-2 flex justify-between">
                <span className="text-slate-400 capitalize">{k}</span>
                <span className="text-emerald-400 font-bold">{Math.round(v)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Automated Leak Finder */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-4 space-y-2.5">
        <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
          <AlertTriangle className="w-4 h-4 text-amber-400" /> Automated Leak Finder
        </h3>
        <div className="divide-y divide-slate-800/80">
          {rankedLeaks.slice(0, 6).map((leak) => (
            <div key={leak.name} className="py-2.5 flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold text-white">{leak.name}</div>
                <div className="text-xs font-mono text-slate-400">
                  {leak.hands} spots · <span className={leak.bbPer100 > 30 ? 'text-rose-400' : 'text-amber-400'}>-{leak.bbPer100} bb/100</span>
                </div>
              </div>
              <button
                onClick={() => onDrillLeak(leak)}
                className="px-3 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 hover:text-slate-950 border border-emerald-500/40 text-emerald-300 text-xs font-bold transition shrink-0"
              >
                Drill →
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Backup Controls */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={handleExport} className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> Export JSON
          </button>
          <button onClick={() => fileRef.current?.click()} className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5">
            <Upload className="w-3.5 h-3.5" /> Import JSON
          </button>
          <input ref={fileRef} type="file" accept=".json" onChange={handleImport} className="hidden" />
          {importMsg && <span className="text-xs text-emerald-400 font-mono">{importMsg}</span>}
        </div>
        {!confirmReset ? (
          <button onClick={() => setConfirmReset(true)} className="px-3 py-2 rounded-lg bg-rose-950/50 border border-rose-500/30 text-xs font-semibold text-rose-300 flex items-center gap-1.5">
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button onClick={() => { onResetProgress(); setConfirmReset(false); }} className="px-3 py-1.5 rounded-lg bg-rose-500 text-white text-xs font-bold">Confirm Wipe</button>
            <button onClick={() => setConfirmReset(false)} className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs">Cancel</button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
16. MAIN APP SHELL (DESKTOP TOP NAV + MOBILE STICKY BOTTOM NAV & SHEET)
   ============================================================================ */

export default function App() {
  const [mode, setMode] = useState('postflop');
  const [variant, setVariant] = useState('NLH');
  const [fourColor, setFourColor] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tiltBreathSec, setTiltBreathSec] = useState(0);
  const [drillPreset, setDrillPreset] = useState(null);
  const [arenaLocked, setArenaLocked] = useState(false);

  const [progress, setProgress] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('felt_labs_progress_v2');
      if (raw) return hydrateProgress(JSON.parse(raw));
    } catch {}
    return DEFAULT_PROGRESS;
  });

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); } catch {}
  }, [progress]);

  useEffect(() => { soundEngine.enabled = soundOn; }, [soundOn]);

  // Tilt Guard 5-second Box Breath timer
  useEffect(() => {
    if (tiltBreathSec <= 0) return;
    const t = setTimeout(() => setTiltBreathSec((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [tiltBreathSec]);

  const variantRelevant = ['preflop', 'postflop', 'blockers', 'arena'].includes(mode);
  const variantDisabled = !variantRelevant || (mode === 'arena' && arenaLocked);

  // Global keyboard shortcut: V toggles NLH / PLO (disabled when irrelevant or mid-Arena hand)
  useEffect(() => {
    const onKey = (e) => {
      if (variantDisabled || isEditableTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.toLowerCase() === 'v') setVariant((v) => (v === 'NLH' ? 'PLO' : 'NLH'));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [variantDisabled]);

  const dueSRSCount = progress.srsQueue.filter((x) => x.nextDue <= Date.now()).length;
  const rank = getRankTier(progress.pokerIQ);

  const consumePreset = useCallback(() => setDrillPreset(null), []);

  const handleRecordDecision = useCallback(({ skillKey, extraSkillKey, evLoss, leakCategory, extraLeak, mode: m }) => {
    setProgress((prev) => {
      const isOptimal = evLoss === 0;
      const isBlunder = evLoss > 1.25;
      const eloDelta = isOptimal ? 8 : isBlunder ? -14 : -7;
      const nextElo = Math.max(800, Math.min(2400, prev.pokerIQ + eloDelta));
      const today = getUTCDateString();

      const nextSkills = { ...prev.skills };
      if (skillKey && nextSkills[skillKey] !== undefined) {
        nextSkills[skillKey] = Math.max(10, Math.min(100, nextSkills[skillKey] + (isOptimal ? 2.5 : -3)));
      }
      if (extraSkillKey && extraSkillKey !== skillKey && nextSkills[extraSkillKey] !== undefined) {
        nextSkills[extraSkillKey] = Math.max(10, Math.min(100, nextSkills[extraSkillKey] + (isOptimal ? 1.5 : -2)));
      }
      if (prev.lastWasMistake) {
        nextSkills.tilt = Math.max(10, Math.min(100, nextSkills.tilt + (isOptimal ? 3.5 : -4)));
      }

      const nextLeaks = { ...prev.leaks };
      if (leakCategory && nextLeaks[leakCategory]) {
        nextLeaks[leakCategory] = {
          ...nextLeaks[leakCategory],
          hands: nextLeaks[leakCategory].hands + 1,
          evLoss: Number((nextLeaks[leakCategory].evLoss + evLoss).toFixed(2)),
        };
      }
      if (extraLeak?.category && nextLeaks[extraLeak.category]) {
        nextLeaks[extraLeak.category] = {
          ...nextLeaks[extraLeak.category],
          hands: nextLeaks[extraLeak.category].hands + 1,
          evLoss: Number((nextLeaks[extraLeak.category].evLoss + extraLeak.evLoss).toFixed(2)),
        };
      }

      return {
        ...prev,
        pokerIQ: nextElo,
        totalDecisions: prev.totalDecisions + 1,
        optimalDecisions: prev.optimalDecisions + (isOptimal ? 1 : 0),
        totalEvLoss: Number((prev.totalEvLoss + evLoss).toFixed(2)),
        lastWasMistake: !isOptimal,
        consecutiveOptimal: isOptimal ? prev.consecutiveOptimal + 1 : 0,
        consecutiveMistakes: isOptimal ? 0 : (prev.consecutiveMistakes || 0) + 1,
        dailyHandsDate: today,
        dailyHandsCount: prev.dailyHandsDate === today ? prev.dailyHandsCount + 1 : 1,
        skills: nextSkills,
        leaks: nextLeaks,
        eloHistory: [...prev.eloHistory.slice(-49), { ts: Date.now(), elo: nextElo, mode: m }],
      };
    });
  }, []);

  const handleQueueSRS = useCallback(({ type, variant: v, evLoss, payload }) => {
    const dedupeKey =
      type === 'blocker'
        ? `blocker:${payload.prompt}`
        : type === 'preflop'
        ? `preflop:${v}:${payload.pos}:${payload.villainPos || 'RFI'}:${payload.stackDepth || '100bb'}:${payload.scenario}:${payload.cards.map((c) => c.id).join('')}`
        : `postflop:${v}:${payload.heroPos}:${payload.villainPos}:${payload.board.map((c) => c.id).join('')}:${payload.heroHole.map((c) => c.id).join('')}`;

    setProgress((prev) => {
      const existing = prev.srsQueue.find((x) => x.dedupeKey === dedupeKey);
      const rest = existing ? prev.srsQueue.filter((x) => x.dedupeKey !== dedupeKey) : prev.srsQueue;
      const item = existing
        ? { ...existing, evLoss, box: 1, nextDue: Date.now() }
        : { id: `${Date.now()}-${Math.random()}`, dedupeKey, type, variant: v, evLoss, payload, box: 1, nextDue: Date.now() };
      return { ...prev, srsQueue: [item, ...rest].slice(0, 40) };
    });
  }, []);

  const handleResolveSRS = useCallback((id, isCorrect) => {
    const intervals = { 1: 0, 2: 86400000, 3: 259200000, 4: 604800000 };
    const skillMap = { preflop: 'preflop', postflop: 'postflop', blocker: 'blockers' };

    setProgress((prev) => {
      const target = prev.srsQueue.find((item) => item.id === id);
      if (!target) return prev;
      if (!isCorrect) {
        const rest = prev.srsQueue.filter((item) => item.id !== id);
        return { ...prev, srsQueue: [...rest, { ...target, box: 1, nextDue: Date.now() }] };
      }

      const nextSkills = { ...prev.skills };
      const sk = skillMap[target.type];
      if (sk && nextSkills[sk] !== undefined) nextSkills[sk] = Math.min(100, nextSkills[sk] + 1.5);
      if (target.variant === 'PLO') nextSkills.plo = Math.min(100, nextSkills.plo + 1);

      return {
        ...prev,
        skills: nextSkills,
        srsQueue: prev.srsQueue
          .map((item) => {
            if (item.id !== id) return item;
            const nextBox = item.box + 1;
            if (nextBox > 4) return null;
            return { ...item, box: nextBox, nextDue: Date.now() + intervals[nextBox] };
          })
          .filter(Boolean),
      };
    });
  }, []);

  const handleSaveDailyStep = useCallback((dateStr, resArr) => {
    setProgress((prev) => ({
      ...prev,
      daily: {
        ...prev.daily,
        inProgressByDate: { ...(prev.daily.inProgressByDate || {}), [dateStr]: resArr },
      },
    }));
  }, []);

  const handleCompleteDaily = useCallback((dateStr, resArr) => {
    setProgress((prev) => {
      if (prev.daily.completedByDate[dateStr]) return prev;
      const yesterday = getYesterdayUTCDateString(dateStr);
      const nextStreak = prev.daily.lastCompletedDate === yesterday ? prev.daily.streak + 1 : 1;
      const nextInProg = { ...(prev.daily.inProgressByDate || {}) };
      delete nextInProg[dateStr];
      return {
        ...prev,
        daily: {
          streak: nextStreak,
          lastCompletedDate: dateStr,
          completedByDate: { ...prev.daily.completedByDate, [dateStr]: resArr },
          inProgressByDate: nextInProg,
        },
      };
    });
  }, []);

  const handleRecordArenaHand = useCallback((netBB) => {
    setProgress((prev) => ({
      ...prev,
      arenaStats: { handsPlayed: prev.arenaStats.handsPlayed + 1, netBB: Number((prev.arenaStats.netBB + netBB).toFixed(1)) },
    }));
  }, []);

  const allModes = [
    { id: 'preflop', label: 'Preflop Dojo', icon: Layers },
    { id: 'postflop', label: 'Postflop Lab', icon: Target },
    { id: 'math', label: 'Math Blitz', icon: Calculator },
    { id: 'blockers', label: 'Blockers', icon: Eye },
    { id: 'arena', label: 'Bot Arena', icon: Swords },
    { id: 'daily', label: 'Daily Spot', icon: Calendar },
    { id: 'analytics', label: 'Analytics Hub', icon: BarChart3, badge: dueSRSCount },
  ];

  const selectMode = (id) => {
    setMode(id);
    setDrawerOpen(false);
    triggerHaptic(10);
  };

  return (
    <div className="min-h-[100dvh] bg-[#090D16] text-slate-100 font-sans selection:bg-emerald-500/30 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-8">
      {/* Top Status Bar */}
      <header className="sticky top-0 z-30 bg-[#090D16]/95 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-6xl mx-auto px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center text-slate-950 font-black text-xs shadow-lg shadow-emerald-500/20">
              FL
            </div>
            <div>
              <div className="font-black tracking-tight text-white leading-none text-sm sm:text-base">FELT LABS</div>
              <div className="text-[10px] font-mono text-emerald-400 uppercase tracking-widest">v2.1</div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* NLH / PLO Toggle */}
            <button
              disabled={variantDisabled}
              onClick={() => { setVariant((v) => (v === 'NLH' ? 'PLO' : 'NLH')); triggerHaptic(10); }}
              className="flex items-center bg-slate-900 border border-slate-700 rounded-lg p-0.5 text-[11px] font-mono font-bold touch-manipulation disabled:opacity-40 disabled:cursor-not-allowed"
              title={
                mode === 'arena' && arenaLocked
                  ? 'Finish current hand to switch NLH / PLO'
                  : !variantRelevant
                  ? 'Mode includes both NLH & PLO'
                  : 'Toggle NLH / PLO (Hotkey: V)'
              }
            >
              <span className={`px-2 py-1 rounded-md transition ${variant === 'NLH' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'}`}>NLH</span>
              <span className={`px-2 py-1 rounded-md transition ${variant === 'PLO' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'}`}>PLO</span>
            </button>

            {/* 4-Color Toggle */}
            <button
              onClick={() => setFourColor((f) => !f)}
              className={`px-2 py-1.5 rounded-lg border text-[11px] font-mono font-semibold ${fourColor ? 'bg-sky-500/15 border-sky-500/40 text-sky-300' : 'bg-slate-900 border-slate-700 text-slate-400'}`}
              title="Toggle 4-Color Deck"
            >
              {fourColor ? '4C' : '2C'}
            </button>

            {/* Sound Toggle */}
            <button onClick={() => setSoundOn((s) => !s)} className="p-1.5 sm:p-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-300" aria-label="Sound">
              {soundOn ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
            </button>

            {/* Poker IQ & Rank Pill */}
            <button onClick={() => selectMode('analytics')} className={`px-2.5 py-1.5 rounded-lg border font-mono text-xs font-bold flex items-center gap-1.5 tabular-nums ${rank.bg} ${rank.color}`}>
              <Brain className="w-3.5 h-3.5" />
              <span>{progress.pokerIQ}</span>
              <span className="hidden lg:inline text-[10px] opacity-80">· {rank.name}</span>
            </button>
          </div>
        </div>

        {/* Desktop Mode Tabs (All 7 Modes) */}
        <div className="hidden md:block max-w-6xl mx-auto px-5 pb-2.5 overflow-x-auto">
          <nav className="flex items-center gap-1.5 min-w-max">
            {allModes.map((item) => {
              const Icon = item.icon;
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => selectMode(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                    active ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white hover:bg-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                  {item.badge > 0 && (
                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold leading-none ${active ? 'bg-slate-950 text-amber-400' : 'bg-amber-500 text-slate-950'}`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-3 sm:px-5 pt-4 space-y-3">
        {/* Combo Multiplier Strip */}
        {progress.consecutiveOptimal >= 3 && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-1.5 flex items-center justify-between text-xs font-mono">
            <span className="text-emerald-300 font-bold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> IN THE ZONE: {progress.consecutiveOptimal} Optimal Streak!
            </span>
            <span className="text-amber-400 font-bold">{Math.min(5, 1 + Math.floor(progress.consecutiveOptimal / 3))}x Focus</span>
          </div>
        )}

        {/* Tilt Guard Banner (stays mounted during 5s breathing timer) */}
        {(progress.consecutiveMistakes >= 3 || tiltBreathSec > 0) && (
          <div className="bg-rose-950/50 border border-rose-500/40 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-rose-200">
              <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
              <span>
                <strong>Tilt Guard:</strong>{' '}
                {tiltBreathSec > 0
                  ? 'Resetting focus — slow inhale, slow exhale.'
                  : `${progress.consecutiveMistakes} consecutive mistakes detected. Take a 5s breath reset?`}
              </span>
            </div>
            {tiltBreathSec > 0 ? (
              <span className="px-3 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-mono text-xs font-bold flex items-center gap-1.5">
                <Wind className="w-3.5 h-3.5 animate-pulse" /> Breathe... {tiltBreathSec}s
              </span>
            ) : (
              <button
                onClick={() => {
                  setTiltBreathSec(5);
                  setProgress((p) => ({ ...p, consecutiveMistakes: 0 }));
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-500 text-white text-xs font-bold"
              >
                5s Reset
              </button>
            )}
          </div>
        )}

        {mode === 'preflop' && (
          <PreflopDojo
            variant={variant}
            fourColor={fourColor}
            preset={drillPreset}
            onConsumePreset={consumePreset}
            onRecordDecision={handleRecordDecision}
            onQueueSRS={handleQueueSRS}
          />
        )}
        {mode === 'postflop' && (
          <PostflopLab
            variant={variant}
            fourColor={fourColor}
            preset={drillPreset}
            onConsumePreset={consumePreset}
            onRecordDecision={handleRecordDecision}
            onQueueSRS={handleQueueSRS}
          />
        )}
        {mode === 'math' && (
          <MathBlitz
            fourColor={fourColor}
            preset={drillPreset}
            onConsumePreset={consumePreset}
            highScore={progress.mathHighScore}
            onUpdateHighScore={(s) => setProgress((p) => ({ ...p, mathHighScore: s }))}
            onRecordDecision={handleRecordDecision}
          />
        )}
        {mode === 'blockers' && (
          <BlockerDetective
            variant={variant}
            fourColor={fourColor}
            onRecordDecision={handleRecordDecision}
            onQueueSRS={handleQueueSRS}
          />
        )}
        {mode === 'arena' && (
          <BotArena
            variant={variant}
            fourColor={fourColor}
            arenaStats={progress.arenaStats}
            onRecordArenaHand={handleRecordArenaHand}
            onHandLockChange={setArenaLocked}
          />
        )}
        {mode === 'daily' && (
          <DailySpot
            fourColor={fourColor}
            progress={progress}
            onSaveDailyStep={handleSaveDailyStep}
            onCompleteDaily={handleCompleteDaily}
            onRecordDecision={handleRecordDecision}
          />
        )}
        {mode === 'analytics' && (
          <AnalyticsHub
            progress={progress}
            fourColor={fourColor}
            onDrillLeak={(leak) => {
              const presetMap = {
                'NLH Preflop RFI': { scenario: 'RFI' },
                'NLH 3-Betting': { scenario: '3-Bet' },
                'NLH Cold-Call & BB Def': { scenario: 'BB Defense' },
                'OOP Postflop Defense': { heroPosSetting: 'BB', villainPosSetting: 'BTN', villainStyle: 'gto' },
                'IP Postflop C-Betting': { heroPosSetting: 'BTN', villainPosSetting: 'BB', villainStyle: 'gto' },
                'Exploitative Postflop': { villainStyle: 'lag' },
                'PLO Pot-Limit Math': { mathCategory: 'PLOPot' },
                'Pot Odds & MDF': { mathCategory: 'PotOdds' },
              };
              setDrillPreset({ ...(presetMap[leak.name] || {}), ts: Date.now() });
              if (leak.variant) setVariant(leak.variant);
              selectMode(leak.mode || 'postflop');
            }}
            onResolveSRS={handleResolveSRS}
            onImportProgress={(p) => setProgress(hydrateProgress(p))}
            onResetProgress={() =>
              setProgress({
                ...DEFAULT_PROGRESS,
                dailyHandsDate: getUTCDateString(),
                eloHistory: [{ ts: Date.now(), elo: 1200, mode: 'start' }],
              })
            }
          />
        )}
      </main>

      {/* Mobile Sticky Bottom Tab Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0B1120]/95 backdrop-blur-lg border-t border-slate-800 pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-5 h-16">
          {[
            { id: 'preflop', label: 'Dojo', icon: Layers },
            { id: 'postflop', label: 'Postflop', icon: Target },
            { id: 'arena', label: 'Arena', icon: Swords },
            { id: 'analytics', label: 'Analytics', icon: BarChart3, badge: dueSRSCount },
            { id: 'more', label: 'More', icon: Menu },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = tab.id === 'more' ? drawerOpen || ['math', 'blockers', 'daily'].includes(mode) : mode === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => (tab.id === 'more' ? setDrawerOpen((o) => !o) : selectMode(tab.id))}
                className={`flex flex-col items-center justify-center gap-1 relative touch-manipulation select-none ${active ? 'text-emerald-400' : 'text-slate-400'}`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {tab.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 px-1 min-w-[16px] h-4 rounded-full bg-amber-500 text-slate-950 font-mono text-[10px] font-bold flex items-center justify-center">
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-semibold">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile Slide-Up "More Modes" Sheet */}
      {drawerOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/65 backdrop-blur-sm" onClick={() => setDrawerOpen(false)}>
          <div className="bg-[#111827] border-t border-slate-700 rounded-t-2xl p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">More Training Modes</span>
              <button onClick={() => setDrawerOpen(false)} className="p-1.5 rounded-lg bg-slate-800 text-slate-300"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-1 gap-2.5">
              {[
                { id: 'math', label: 'Math Blitz (60s Timed Arcade)', icon: Calculator },
                { id: 'blockers', label: 'Blocker & Nut-Reading Detective', icon: Eye },
                { id: 'daily', label: 'Daily Spot Gauntlet', icon: Calendar },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    onClick={() => selectMode(m.id)}
                    className={`min-h-[54px] px-4 rounded-xl border flex items-center gap-3 text-sm font-bold transition ${
                      mode === m.id ? 'bg-emerald-500 text-slate-950 border-emerald-400' : 'bg-slate-900 border-slate-800 text-slate-200'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}