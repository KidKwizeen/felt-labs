import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Volume2, VolumeX, Target, Calculator, Eye, Swords, Calendar,
  BarChart3, RotateCcw, Download, Upload, Copy, Check, ChevronRight,
  Flame, AlertTriangle, Play, Layers, Brain, X, Sparkles,
  ShieldAlert, Repeat, Wind, Paintbrush, Award, Menu
} from 'lucide-react';

/* ============================================================================
   1. CONSTANTS, RANKS & DEFAULT STATE
   ============================================================================ */

const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
const RANK_DESC = [...RANKS].reverse(); // A, K, Q ... 2
const SUITS = ['s', 'h', 'd', 'c'];
const SUIT_SYMBOLS = { s: '♠', h: '♥', d: '♦', c: '♣' };
const POSITIONS = ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'];
const STACK_DEPTHS = ['20bb', '40bb', '100bb'];
const NLH_SCENARIOS = ['RFI', '3-Bet', 'BB Defense'];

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

const STORAGE_KEY = 'felt_labs_progress_v2';

function getUTCDateString() {
  return new Date().toISOString().slice(0, 10);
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
  consecutiveBlunders: 0,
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
    'SB vs BTN 3-Bet': { hands: 0, evLoss: 0, mode: 'preflop', variant: 'NLH' },
    'PLO Hand Selection': { hands: 0, evLoss: 0, mode: 'preflop', variant: 'PLO' },
    'Monotone Board C-Bet': { hands: 0, evLoss: 0, mode: 'postflop', variant: 'NLH' },
    'Wet Board Postflop': { hands: 0, evLoss: 0, mode: 'postflop', variant: 'PLO' },
    'PLO Pot-Limit Math': { hands: 0, evLoss: 0, mode: 'math', variant: 'PLO' },
    'Pot Odds & MDF': { hands: 0, evLoss: 0, mode: 'math', variant: 'NLH' },
    'River Bluff-Catching': { hands: 0, evLoss: 0, mode: 'blockers', variant: 'NLH' },
  },
  srsQueue: [], // { id, type, variant, payload, box: 1..4, nextDue: ts, evLoss }
  daily: {
    streak: 0,
    lastCompletedDate: null,
    completedByDate: {},
  },
  mathHighScore: 0,
  arenaStats: { handsPlayed: 0, netBB: 0 },
};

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
      gain.gain.setValueAtTime(0.16, now);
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

  return { score, category, label: HAND_CATEGORIES[category] };
}

function evaluateNLH(hole, board) {
  const all = [...hole, ...board];
  const n = all.length;
  if (n < 5) return { score: 0, category: 0, label: 'Preflop' };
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
 * STRICT PLO Evaluator: EXACTLY 2 of 4 hole cards + EXACTLY 3 of board cards (60 combos on river).
 */
function evaluatePLO(hole, board) {
  if (hole.length !== 4 || board.length < 3) {
    return { score: 0, category: 0, label: 'Preflop' };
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
 * Exact PLO Pot-Limit Max Bet Calculator:
 * Max Raise Total = Pot + Trail + (2 * Call Amount) + Player Committed
 */
function calculateMaxPotBet(pot, currentBetToCall, playerCommitted = 0, trail = 0) {
  const callAmount = Math.max(0, currentBetToCall - playerCommitted);
  const maxRaiseTotal = pot + trail + 2 * callAmount + playerCommitted;
  return Math.round(maxRaiseTotal * 10) / 10;
}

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

function getNLHGTOAction(r1Desc, r2Desc, position, scenario, stackDepth) {
  const suited = r1Desc < r2Desc;
  const isPair = r1Desc === r2Desc;
  const strength = scoreNLHCanonical(r1Desc, r2Desc, suited);
  const stackMod = stackDepth === '20bb' ? (isPair || r1Desc <= 3 ? 4 : -5) : stackDepth === '40bb' ? 1 : 0;
  const eff = strength + stackMod;

  if (scenario === 'RFI') {
    const thresholds = { UTG: 69, HJ: 63, CO: 56, BTN: 43, SB: 46, BB: 40 };
    const t = thresholds[position] || 56;
    if (eff >= t + 4) {
      return { primary: 'Raise', freqs: { Raise: 100, Call: 0, Fold: 0 }, reason: `Clear value/equity open from ${position} at ${stackDepth}.` };
    }
    if (eff >= t - 2) {
      return { primary: 'Raise', freqs: { Raise: 65, Call: 0, Fold: 35 }, reason: `Borderline mixed-frequency open from ${position}; profits from fold equity and playability.` };
    }
    return { primary: 'Fold', freqs: { Raise: 0, Call: 0, Fold: 100 }, reason: `Too weak to profitably RFI from ${position} at ${stackDepth} given players left to act.` };
  }

  if (scenario === '3-Bet') {
    const valueT = position === 'BB' || position === 'SB' ? 81 : 83;
    const bluffLow = position === 'BTN' || position === 'SB' ? 62 : 66;
    if (eff >= valueT) {
      return { primary: '3-Bet', freqs: { '3-Bet': 100, Call: 0, Fold: 0 }, reason: `Premium value 3-bet from ${position} for isolation and pot-building.` };
    }
    if (suited && eff >= bluffLow && eff < valueT - 8 && (r1Desc === 0 || Math.abs(r1Desc - r2Desc) <= 2)) {
      return { primary: '3-Bet', freqs: { '3-Bet': 70, Call: 20, Fold: 10 }, reason: `Ideal polarized 3-bet bluff/semi-bluff with blocker value or board coverage.` };
    }
    if (eff >= 66 && position !== 'SB') {
      return { primary: 'Call', freqs: { '3-Bet': 15, Call: 85, Fold: 0 }, reason: `Strong medium-strength hand that realizes equity better as a flat call in position.` };
    }
    return { primary: 'Fold', freqs: { '3-Bet': 0, Call: 0, Fold: 100 }, reason: `Dominated vs. open-raise range; folding preserves EV.` };
  }

  // BB Defense
  if (eff >= 84) {
    return { primary: '3-Bet', freqs: { '3-Bet': 95, Call: 5, Fold: 0 }, reason: `Clear value 3-bet from the Big Blind against an open.` };
  }
  if (eff >= 45 || (suited && eff >= 38)) {
    return { primary: 'Call', freqs: { '3-Bet': 5, Call: 95, Fold: 0 }, reason: `Pot odds in the BB closing the action justify defending this hand.` };
  }
  return { primary: 'Fold', freqs: { '3-Bet': 0, Call: 0, Fold: 100 }, reason: `Even with BB discount, this combo under-realizes equity out of position.` };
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

  if (isDoubleSuited) { score += 20; badges.push({ label: 'Double-Suited', tone: 'emerald' }); }
  else if (isSingleSuited) { score += 9; badges.push({ label: 'Single-Suited', tone: 'sky' }); }
  else if (isTripleSuited) { score -= 4; badges.push({ label: 'Triple-Suited', tone: 'amber' }); }
  else if (isRainbow) { score -= 10; badges.push({ label: 'Rainbow', tone: 'rose' }); }

  if (hasNutSuit) { score += 11; badges.push({ label: 'Nut Flush Potential', tone: 'emerald' }); }
  if (hasAA) { score += 32; badges.push({ label: 'Pocket Aces', tone: 'gold' }); }
  else if (hasKK) { score += 20; badges.push({ label: 'Pocket Kings', tone: 'gold' }); }
  else if (isDoublePaired) { score += 14; badges.push({ label: 'Double-Paired', tone: 'sky' }); }
  if (isTripsOrQuads) { score -= 22; badges.push({ label: 'Dead Outs (Trips)', tone: 'rose' }); }
  if (isRundown) { score += 22; badges.push({ label: totalSpan === 3 ? '0-Gap Rundown' : '1-Gap Rundown', tone: 'emerald' }); }
  else if (isTightConnected) { score += 12; badges.push({ label: 'Connected', tone: 'sky' }); }
  if (hasDangler) { score -= 11; badges.push({ label: 'Dangler', tone: 'amber' }); }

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
   5. POSTFLOP, MATH BLITZ & BLOCKER PUZZLE GENERATORS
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

function generatePostflopSpot(variant = 'NLH', rng = Math.random) {
  const deck = shuffleDeck(createDeck(), rng);
  const holeCount = variant === 'PLO' ? 4 : 2;
  const heroHole = deck.slice(0, holeCount);
  const streets = ['Flop', 'Turn', 'River'];
  const street = streets[Math.floor(rng() * 3)];
  const boardLen = street === 'Flop' ? 3 : street === 'Turn' ? 4 : 5;
  const board = deck.slice(holeCount, holeCount + boardLen);

  const textures = analyzeBoardTexture(board);
  const evalRes = evaluateHand(variant, heroHole, board);
  const heroPos = rng() > 0.4 ? 'BTN' : 'CO';
  const villainPos = 'BB';
  const pot = Math.round((6 + rng() * 14) * 2) / 2;
  const spr = Math.round((2 + rng() * 8) * 10) / 10;

  const actions =
    variant === 'PLO'
      ? ['Check', '33% Pot', '66% Pot', '100% Pot']
      : ['Check', '33% Pot', '66% Pot', '125% Overbet'];

  const isMonotone = textures.includes('Monotone');
  const isPaired = textures.includes('Paired');
  const isDry = textures.includes('Dry');
  const isWet = textures.includes('Wet');
  const isBroadway = textures.includes('Broadway');

  const rangeAdvPct = isBroadway || isDry || isPaired ? 68 : isWet ? 44 : 55;
  const nutAdvPct = evalRes.category >= 3 ? 74 : isWet ? 40 : 58;

  let optimal = 'Check';
  let reason = '';

  if (evalRes.category >= 4) {
    optimal = variant === 'PLO' ? '100% Pot' : isDry ? '66% Pot' : '125% Overbet';
    reason = `You hold a ${evalRes.label} with strong nut advantage on a ${textures.join(', ')} board (SPR ${spr}). Polarized large sizing maximizes value against capped calling ranges.`;
  } else if (evalRes.category >= 2) {
    optimal = '66% Pot';
    reason = `Strong value (${evalRes.label}) on a ${textures.join(', ')} texture. Medium-large sizing charges draws while keeping worse pairs in.`;
  } else if (evalRes.category === 1) {
    if (isDry || isPaired) {
      optimal = '33% Pot';
      reason = `On a ${textures.join(', ')} board where ${heroPos} holds a clear range advantage, a small 33% range C-bet efficiently denies equity.`;
    } else if (isMonotone) {
      optimal = 'Check';
      reason = `On Monotone boards, single-pair hands without flush redraws should check back to control the pot and protect your checking range.`;
    } else {
      optimal = 'Check';
      reason = `Medium-strength One Pair on a dynamic texture plays best as a check-back to realize equity and avoid check-raises.`;
    }
  } else {
    if (isDry && isBroadway) {
      optimal = '33% Pot';
      reason = `High-frequency small 33% C-bet works profitably as a bluff on dry Broadway boards where the preflop aggressor crushes range advantage.`;
    } else {
      optimal = 'Check';
      reason = `Unimproved High Card on a ${textures.join(', ')} board lacks equity and fold equity; checking preserves chips.`;
    }
  }

  const evLossMap = {};
  actions.forEach((a) => {
    if (a === optimal) evLossMap[a] = 0;
    else if (
      (optimal === 'Check' && a === '33% Pot') ||
      (optimal === '33% Pot' && a === 'Check') ||
      (optimal === '66% Pot' && a !== 'Check')
    ) {
      evLossMap[a] = Number((0.45 + rng() * 0.35).toFixed(2));
    } else {
      evLossMap[a] = Number((1.35 + rng() * 1.45).toFixed(2));
    }
  });

  const leakCategory = isMonotone ? 'Monotone Board C-Bet' : variant === 'PLO' ? 'Wet Board Postflop' : 'Monotone Board C-Bet';

  return {
    variant, street, heroHole, board, heroPos, villainPos, pot, spr,
    textures, handLabel: evalRes.label, rangeAdvPct, nutAdvPct,
    actions, optimal, evLossMap, reason, leakCategory,
  };
}

function generateMathQuestion(category = 'Mixed', rng = Math.random) {
  const cats = ['Outs', 'PotOdds', 'MDF', 'PLOPot'];
  const chosen = category === 'Mixed' ? cats[Math.floor(rng() * cats.length)] : category;

  if (chosen === 'PLOPot') {
    const pot = (Math.floor(rng() * 12) + 4) * 5;
    const lastBet = (Math.floor(rng() * 8) + 2) * 5;
    const callers = rng() > 0.45 ? 1 : 0;
    const trail = callers * lastBet;
    const exact = calculateMaxPotBet(pot, lastBet, 0, trail);
    const distractors = new Set([exact]);
    const offsets = [-15, -10, -5, 5, 10, 15, 20];
    while (distractors.size < 4) {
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
    while (distractors.size < 4) {
      distractors.add(Math.max(8, Math.min(48, exact + (Math.floor(rng() * 5) - 2) * 4 + (rng() > 0.5 ? 2 : -2))));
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
    while (distractors.size < 4) {
      distractors.add(Math.max(20, Math.min(85, exact + (Math.floor(rng() * 5) - 2) * 5)));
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
  while (distractors.size < 4) {
    distractors.add(Math.max(8, Math.min(68, pick.exact + (Math.floor(rng() * 5) - 2) * 6)));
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
   6. SHARED UI: PLAYING CARD, SWIPE HOOK & SVG CHARTS
   ============================================================================ */

function useSwipe(onSwipeLeft, onSwipeRight, enabled = true) {
  const startX = useRef(null);
  const [deltaX, setDeltaX] = useState(0);

  const onTouchStart = (e) => {
    if (!enabled) return;
    startX.current = e.touches[0].clientX;
  };
  const onTouchMove = (e) => {
    if (!enabled || startX.current === null) return;
    const dx = e.touches[0].clientX - startX.current;
    if (Math.abs(dx) > 12) setDeltaX(Math.max(-90, Math.min(90, dx)));
  };
  const onTouchEnd = () => {
    if (!enabled || startX.current === null) return;
    if (deltaX < -55) onSwipeLeft?.();
    else if (deltaX > 55) onSwipeRight?.();
    startX.current = null;
    setDeltaX(0);
  };

  return { handlers: { onTouchStart, onTouchMove, onTouchEnd }, deltaX };
}

function PlayingCard({ card, fourColor = true, size = 'md', faceDown = false }) {
  // Sized so 4 PLO cards or 5 board cards fit cleanly on 360px screens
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
        <linearGradient id="eloFillV2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#10B981" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <polygon points={`10,${h - 15} ${pts.join(' ')} ${w - 10},${h - 15}`} fill="url(#eloFillV2)" />
      <polyline fill="none" stroke="#10B981" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" points={pts.join(' ')} />
      {pts.length > 0 && (() => {
        const [lx, ly] = pts[pts.length - 1].split(',');
        return <circle cx={lx} cy={ly} r="4" fill="#F59E0B" stroke="#090D16" strokeWidth="1.5" />;
      })()}
    </svg>
  );
}

/* ============================================================================
   7. MODE 1: PREFLOP DOJO (DRILL + 13x13 MATRIX + PAINT-THE-RANGE QUIZ)
   ============================================================================ */

function PreflopDojo({ variant, fourColor, onRecordDecision, onQueueSRS }) {
  const [subMode, setSubMode] = useState('drill'); // 'drill' | 'matrix' | 'paint'
  const [position, setPosition] = useState('CO');
  const [scenario, setScenario] = useState('RFI');
  const [stackDepth, setStackDepth] = useState('100bb');
  const [selectedCell, setSelectedCell] = useState(null);

  // Paint-the-Range state
  const [painted, setPainted] = useState(() => new Set());
  const [paintGrade, setPaintGrade] = useState(null);

  // Drill State
  const [drillHand, setDrillHand] = useState(null);
  const [drillResult, setDrillResult] = useState(null);

  const dealNewDrill = useCallback(() => {
    soundEngine.playCard();
    const deck = shuffleDeck(createDeck());
    const pos = POSITIONS[Math.floor(Math.random() * POSITIONS.length)];
    if (variant === 'PLO') {
      const cards = deck.slice(0, 4);
      const analysis = analyzePLOHand(cards, pos);
      setDrillHand({ variant: 'PLO', cards, pos, analysis });
    } else {
      const cards = deck.slice(0, 2);
      const r1 = RANK_DESC.indexOf(cards[0].rank);
      const r2 = RANK_DESC.indexOf(cards[1].rank);
      const hi = Math.min(r1, r2);
      const lo = Math.max(r1, r2);
      const suited = cards[0].suit === cards[1].suit;
      const gto = getNLHGTOAction(suited ? hi : lo, suited ? lo : hi, pos, scenario, stackDepth);
      setDrillHand({ variant: 'NLH', cards, pos, gto });
    }
    setDrillResult(null);
  }, [variant, scenario, stackDepth]);

  useEffect(() => {
    dealNewDrill();
  }, [dealNewDrill]);

  const actionOptions = variant === 'PLO'
    ? ['Fold', 'Call', 'Raise', '3-Bet']
    : scenario === 'RFI'
    ? ['Fold', 'Raise']
    : ['Fold', 'Call', '3-Bet'];

  const handleAnswer = useCallback(
    (choice) => {
      if (!drillHand || drillResult) return;
      const optimal = variant === 'PLO' ? drillHand.analysis.optimal : drillHand.gto.primary;
      const isCorrect = choice === optimal;
      const evLoss = isCorrect ? 0 : choice === 'Fold' || optimal === 'Fold' ? 0.85 : 1.4;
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
          payload: { cards: drillHand.cards, pos: drillHand.pos, scenario, stackDepth, optimal, reason: variant === 'PLO' ? drillHand.analysis.reason : drillHand.gto.reason, options: actionOptions },
        });
      }

      const reason = variant === 'PLO' ? drillHand.analysis.reason : drillHand.gto.reason;
      setDrillResult({ choice, optimal, isCorrect, evLoss, reason });
      onRecordDecision({
        skillKey: variant === 'PLO' ? 'plo' : 'preflop',
        evLoss,
        leakCategory: variant === 'PLO' ? 'PLO Hand Selection' : scenario === '3-Bet' ? 'SB vs BTN 3-Bet' : 'NLH Preflop RFI',
        mode: 'preflop',
      });
    },
    [drillHand, drillResult, variant, scenario, stackDepth, actionOptions, onRecordDecision, onQueueSRS]
  );

  // Swipe support on Drill card: Left = Fold, Right = Raise/3-Bet
  const { handlers: swipeHandlers, deltaX } = useSwipe(
    () => !drillResult && handleAnswer('Fold'),
    () => !drillResult && handleAnswer(actionOptions[actionOptions.length - 1]),
    (subMode === 'drill' || variant === 'PLO') && !drillResult
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (subMode !== 'drill' && variant === 'NLH') return;
      if (e.code === 'Space' && drillResult) {
        e.preventDefault();
        dealNewDrill();
      } else if (!drillResult && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (actionOptions[idx]) handleAnswer(actionOptions[idx]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [subMode, variant, drillResult, dealNewDrill, actionOptions, handleAnswer]);

  // Paint-the-Range Grading
  const togglePaintCell = (code) => {
    if (paintGrade) return;
    triggerHaptic(8);
    setPainted((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const gradePaintedRange = () => {
    let correct = 0;
    let totalTarget = 0;
    let overplayed = 0;
    let missed = 0;
    for (let r = 0; r < 13; r++) {
      for (let c = 0; c < 13; c++) {
        const code = getNLHHandCode(r, c);
        const gto = getNLHGTOAction(r, c, position, scenario, stackDepth);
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
      leakCategory: scenario === '3-Bet' ? 'SB vs BTN 3-Bet' : 'NLH Preflop RFI',
      mode: 'preflop',
    });
  };

  const resetPaint = () => {
    setPainted(new Set());
    setPaintGrade(null);
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Controls Bar */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-2.5 sm:p-3 flex flex-wrap items-center justify-between gap-2">
        {variant === 'NLH' && (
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
        )}

        {variant === 'NLH' && (
          <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto justify-between sm:justify-end">
            <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
              {NLH_SCENARIOS.map((s) => (
                <button
                  key={s}
                  onClick={() => { setScenario(s); resetPaint(); }}
                  className={`px-2 py-1 rounded text-[11px] font-medium transition ${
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
          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800 w-full justify-between sm:w-auto">
            {POSITIONS.map((p) => (
              <button
                key={p}
                onClick={() => { setPosition(p); resetPaint(); }}
                className={`flex-1 sm:flex-none px-2.5 py-1 rounded text-xs font-mono font-bold transition ${
                  position === p ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* NLH 13x13 Study OR Paint-the-Range Quiz */}
      {variant === 'NLH' && (subMode === 'matrix' || subMode === 'paint') ? (
        <div className="space-y-3">
          {subMode === 'paint' && (
            <div className="bg-[#111827] border border-emerald-500/30 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs sm:text-sm text-slate-200 flex items-center gap-2">
                <Paintbrush className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Tap cells to paint the GTO <strong>{position} {scenario}</strong> ({stackDepth}) continuing range.</span>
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

          {/* Touch-Friendly 13x13 Grid */}
          <div className="bg-[#111827] border border-slate-800 rounded-xl p-2 sm:p-3">
            <div className="grid gap-[2px]" style={{ gridTemplateColumns: 'repeat(13, minmax(0, 1fr))' }}>
              {RANK_DESC.map((_, r) =>
                RANK_DESC.map((__, c) => {
                  const code = getNLHHandCode(r, c);
                  const gto = getNLHGTOAction(r, c, position, scenario, stackDepth);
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
                      onClick={() => (subMode === 'paint' ? togglePaintCell(code) : setSelectedCell({ code, gto }))}
                      className={`aspect-square rounded-[2px] sm:rounded text-[8px] sm:text-[11px] font-mono font-bold flex items-center justify-center transition touch-manipulation select-none active:scale-90 ${bg} ${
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

          {/* Sticky Detail Strip for Matrix Study */}
          {subMode === 'matrix' && (
            <div className="bg-[#111827] border border-slate-800 rounded-xl p-3.5">
              {selectedCell ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="text-xl font-mono font-bold text-white bg-slate-900 px-3 py-1 rounded-lg border border-slate-700">
                      {selectedCell.code}
                    </span>
                    <div>
                      <div className="text-xs font-bold uppercase text-emerald-400">{selectedCell.gto.primary}</div>
                      <div className="text-xs text-slate-300">{selectedCell.gto.reason}</div>
                    </div>
                  </div>
                  <div className="flex gap-2 font-mono text-[11px] shrink-0">
                    {Object.entries(selectedCell.gto.freqs).map(([k, v]) => (
                      <span key={k} className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-300">
                        {k}: <strong className="text-white">{v}%</strong>
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-400 text-center">
                  Tap any cell above to inspect GTO frequencies and strategic rationale.
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Rapid-Fire Felt Drill (NLH & PLO) with Swipe Gestures */
        drillHand && (
          <div
            {...swipeHandlers}
            style={{ transform: `translateX(${deltaX * 0.35}px)` }}
            className="bg-[radial-gradient(ellipse_at_center,#064E3B_0%,#022C22_100%)] border-2 border-emerald-800/60 rounded-2xl p-4 sm:p-7 shadow-2xl relative transition-transform duration-75 touch-pan-y select-none"
          >
            {/* Swipe Visual Indicator */}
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
                <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold">
                  HERO: {drillHand.pos}
                </span>
                {variant === 'NLH' && (
                  <span className="px-2.5 py-1 rounded-full bg-slate-950/75 border border-slate-700 text-slate-300 font-mono text-xs">
                    {scenario} • {stackDepth}
                  </span>
                )}
              </div>
              <span className="text-[11px] text-emerald-200/70 font-mono">
                Swipe ← Fold / → Act
              </span>
            </div>

            {/* Cards */}
            <div className="flex justify-center gap-1.5 sm:gap-3 my-6">
              {drillHand.cards.map((c) => (
                <PlayingCard key={c.id} card={c} fourColor={fourColor} size="lg" />
              ))}
            </div>

            {/* PLO Structure Badges */}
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

            {/* Thumb-Zone Action Dock */}
            <div className={`grid gap-2.5 mt-5 ${actionOptions.length === 2 ? 'grid-cols-2' : actionOptions.length === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
              {actionOptions.map((act, idx) => {
                const isSelected = drillResult?.choice === act;
                const isOptimal = drillResult?.optimal === act;
                let style = 'bg-slate-950/85 hover:bg-slate-900 border-slate-700 text-white';
                if (drillResult) {
                  if (isOptimal) style = 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold';
                  else if (isSelected && !drillResult.isCorrect) style = 'bg-rose-500/85 text-white border-rose-400';
                  else style = 'bg-slate-950/40 text-slate-500 border-slate-800';
                }
                return (
                  <button
                    key={act}
                    disabled={!!drillResult}
                    onClick={() => handleAnswer(act)}
                    className={`min-h-[54px] px-4 rounded-xl border font-bold text-sm sm:text-base transition active:scale-95 touch-manipulation flex items-center justify-center gap-1.5 ${style}`}
                  >
                    <span className="hidden sm:inline text-[11px] font-mono opacity-60">[{idx + 1}]</span>
                    {act}
                  </button>
                );
              })}
            </div>

            {/* Coach's Breakdown */}
            {drillResult && (
              <div className="mt-5 bg-slate-950/90 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-sm font-bold ${drillResult.isCorrect ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {drillResult.isCorrect ? 'OPTIMAL PLAY' : `LEAK (Best: ${drillResult.optimal})`}
                    </span>
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-400 tabular-nums">
                      EV: -{drillResult.evLoss.toFixed(2)}bb
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{drillResult.reason}</p>
                </div>
                <button
                  onClick={dealNewDrill}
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
   8. MODE 2: POSTFLOP C-BET & TEXTURE LAB
   ============================================================================ */

function PostflopLab({ variant, fourColor, onRecordDecision, onQueueSRS }) {
  const [spot, setSpot] = useState(() => generatePostflopSpot(variant));
  const [result, setResult] = useState(null);

  const nextSpot = useCallback(() => {
    soundEngine.playCard();
    setSpot(generatePostflopSpot(variant));
    setResult(null);
  }, [variant]);

  useEffect(() => {
    nextSpot();
  }, [nextSpot]);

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
        if (evLoss >= 0.35) {
          onQueueSRS({
            type: 'postflop',
            variant: spot.variant,
            evLoss,
            payload: spot,
          });
        }
      }
      setResult({ action, isCorrect, evLoss });
      onRecordDecision({ skillKey: 'postflop', evLoss, leakCategory: spot.leakCategory, mode: 'postflop' });
    },
    [result, spot, onRecordDecision, onQueueSRS]
  );

  const { handlers: swipeHandlers, deltaX } = useSwipe(
    () => !result && handleAction('Check'),
    () => !result && handleAction(spot.actions[1]),
    !result
  );

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.code === 'Space' && result) { e.preventDefault(); nextSpot(); }
      else if (!result && ['1', '2', '3', '4'].includes(e.key)) {
        const act = spot.actions[Number(e.key) - 1];
        if (act) handleAction(act);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [result, nextSpot, spot, handleAction]);

  return (
    <div
      {...swipeHandlers}
      style={{ transform: `translateX(${deltaX * 0.3}px)` }}
      className="bg-[radial-gradient(ellipse_at_center,#064E3B_0%,#022C22_100%)] border-2 border-emerald-800/60 rounded-2xl p-4 sm:p-7 shadow-2xl space-y-5 transition-transform duration-75 touch-pan-y select-none"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="px-2.5 py-1 rounded-full bg-slate-950/75 border border-emerald-500/40 text-emerald-300 font-mono text-xs font-bold">
            {spot.street.toUpperCase()} • {spot.variant}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold tabular-nums">
            POT {spot.pot}bb • SPR {spot.spr}
          </span>
        </div>
        <div className="flex flex-wrap gap-1">
          {spot.textures.map((t) => (
            <span key={t} className="px-2 py-0.5 rounded bg-slate-950/70 border border-emerald-500/30 text-[11px] font-semibold text-emerald-200">
              {t}
            </span>
          ))}
        </div>
      </div>

      {/* Board */}
      <div className="text-center space-y-1.5">
        <div className="text-[11px] uppercase tracking-widest text-emerald-200/70 font-semibold">Board ({spot.heroPos} vs {spot.villainPos})</div>
        <div className="flex justify-center gap-1.5 sm:gap-2.5">
          {spot.board.map((c) => <PlayingCard key={c.id} card={c} fourColor={fourColor} size="sm" />)}
        </div>
      </div>

      {/* Hero Hand */}
      <div className="text-center space-y-1.5">
        <div className="text-[11px] uppercase tracking-widest text-emerald-200/70 font-semibold">Your Hand • {spot.handLabel}</div>
        <div className="flex justify-center gap-1.5 sm:gap-2.5">
          {spot.heroHole.map((c) => <PlayingCard key={c.id} card={c} fourColor={fourColor} size="md" />)}
        </div>
      </div>

      {/* Thumb-Zone Action Dock */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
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
              className={`min-h-[54px] px-3 rounded-xl border text-sm font-bold transition active:scale-95 touch-manipulation flex items-center justify-center gap-1.5 ${cls}`}
            >
              <span className="hidden sm:inline font-mono text-[11px] opacity-60">[{i + 1}]</span>
              {act}
            </button>
          );
        })}
      </div>

      {/* Coach's Breakdown */}
      {result && (
        <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`font-bold text-sm ${result.isCorrect ? 'text-emerald-400' : 'text-rose-400'}`}>
              {result.isCorrect ? 'OPTIMAL SIZING' : `SUBOPTIMAL (Best: ${spot.optimal})`}
            </span>
            <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-400 tabular-nums">
              EV Loss: -{result.evLoss.toFixed(2)}bb
            </span>
          </div>

          {/* Range / Nut Advantage Meters */}
          <div className="grid grid-cols-2 gap-3 text-[11px] font-mono">
            <div>
              <div className="flex justify-between text-slate-400 mb-1">
                <span>Range Adv</span><span className="text-emerald-400">{spot.rangeAdvPct}%</span>
              </div>
              <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-400" style={{ width: `${spot.rangeAdvPct}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-slate-400 mb-1">
                <span>Nut Adv</span><span className="text-amber-400">{spot.nutAdvPct}%</span>
              </div>
              <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-amber-400" style={{ width: `${spot.nutAdvPct}%` }} />
              </div>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{spot.reason}</p>
          <button
            onClick={nextSpot}
            className="w-full sm:w-auto min-h-[48px] px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5 ml-auto active:scale-95 transition"
          >
            Next Spot <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   9. MODE 3: MATH BLITZ (60s TIMED ARCADE)
   ============================================================================ */

function MathBlitz({ fourColor, highScore, onUpdateHighScore, onRecordDecision }) {
  const [category, setCategory] = useState('Mixed');
  const [active, setActive] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [question, setQuestion] = useState(() => generateMathQuestion('Mixed'));
  const [feedback, setFeedback] = useState(null);

  const multiplier = Math.min(5, 1 + Math.floor(streak / 3));

  useEffect(() => {
    if (!active) return;
    if (timeLeft <= 0) {
      setActive(false);
      if (score > highScore) onUpdateHighScore(score);
      return;
    }
    const t = setInterval(() => setTimeLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [active, timeLeft, score, highScore, onUpdateHighScore]);

  const startBlitz = () => {
    soundEngine.playChip();
    triggerHaptic(15);
    setScore(0);
    setStreak(0);
    setTimeLeft(60);
    setFeedback(null);
    setQuestion(generateMathQuestion(category));
    setActive(true);
  };

  const handleOption = useCallback(
    (opt) => {
      if (!active || feedback) return;
      if (opt === question.correct) {
        soundEngine.playCorrect(streak + 1);
        triggerHaptic(15);
        setScore((s) => s + 100 * multiplier);
        setStreak((st) => st + 1);
        onRecordDecision({ skillKey: 'math', evLoss: 0, leakCategory: question.leakCategory, mode: 'math' });
        setQuestion(generateMathQuestion(category));
      } else {
        soundEngine.playError();
        triggerHaptic([35, 25, 35]);
        setStreak(0);
        setFeedback({ picked: opt, correct: question.correct, formula: question.formula });
        onRecordDecision({ skillKey: 'math', evLoss: 0.9, leakCategory: question.leakCategory, mode: 'math' });
      }
    },
    [active, feedback, question, streak, multiplier, category, onRecordDecision]
  );

  const continueAfterMiss = useCallback(() => {
    setFeedback(null);
    setQuestion(generateMathQuestion(category));
  }, [category]);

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
              <div className="text-xs text-slate-400 uppercase">Final Score</div>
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
            {question.options.map((opt) => {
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
                  className={`min-h-[60px] rounded-xl border font-mono text-lg font-bold transition active:scale-95 touch-manipulation ${cls}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {feedback && (
            <div className="bg-rose-950/40 border border-rose-500/40 rounded-xl p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-xs sm:text-sm text-rose-200 font-mono"><strong>Formula:</strong> {feedback.formula}</div>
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
   10. MODE 4: BLOCKER & NUT-READING DETECTIVE
   ============================================================================ */

function BlockerDetective({ fourColor, onRecordDecision, onQueueSRS }) {
  const [idx, setIdx] = useState(0);
  const [result, setResult] = useState(null);
  const scenario = BLOCKER_SCENARIOS[idx % BLOCKER_SCENARIOS.length];

  const handleSelect = (opt) => {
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
    onRecordDecision({ skillKey: 'blockers', evLoss, leakCategory: 'River Bluff-Catching', mode: 'blockers' });
  };

  const nextPuzzle = () => {
    soundEngine.playCard();
    setIdx((i) => (i + 1) % BLOCKER_SCENARIOS.length);
    setResult(null);
  };

  return (
    <div className="bg-[radial-gradient(ellipse_at_center,#064E3B_0%,#022C22_100%)] border-2 border-emerald-800/60 rounded-2xl p-4 sm:p-7 shadow-2xl space-y-5">
      <div className="flex items-center justify-between">
        <span className="px-2.5 py-1 rounded-full bg-slate-950/75 border border-emerald-500/40 text-emerald-300 font-mono text-xs font-bold">
          {scenario.variant} • BLOCKER #{(idx % BLOCKER_SCENARIOS.length) + 1}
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
        {scenario.options.map((opt) => {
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
              className={`min-h-[52px] px-4 rounded-xl border text-sm font-bold transition active:scale-95 touch-manipulation text-left ${cls}`}
            >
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
   11. MODE 5: HEADS-UP BOT ARENA ("THE GAUNTLET")
   ============================================================================ */

const BOT_PROFILES = {
  nit: { name: 'The Nit', vpip: '18%', agg: 'Low', foldRate: 0.55, bluffRate: 0.08, desc: 'Tight, value-heavy. Exploit by over-bluffing.' },
  station: { name: 'Calling Station', vpip: '68%', agg: 'Passive', foldRate: 0.12, bluffRate: 0.1, desc: 'Rarely folds. Value-bet thinner, cut bluffs.' },
  lag: { name: 'LAG Maniac', vpip: '58%', agg: 'Extreme', foldRate: 0.3, bluffRate: 0.42, desc: 'Relentless barrels. Bluff-catch wider.' },
  gto: { name: 'GTO Solver-Lite', vpip: '42%', agg: 'Balanced', foldRate: 0.36, bluffRate: 0.24, desc: 'Equity-aware balanced frequencies.' },
};

function BotArena({ variant, fourColor, onRecordArenaHand }) {
  const [botKey, setBotKey] = useState('gto');
  const [showHud, setShowHud] = useState(true);
  const [equity, setEquity] = useState(null);
  const [hand, setHand] = useState(null);
  const bot = BOT_PROFILES[botKey];

  const dealHand = useCallback(() => {
    soundEngine.playCard();
    const deck = shuffleDeck(createDeck());
    const n = variant === 'PLO' ? 4 : 2;
    setHand({
      variant, street: 0, heroHole: deck.slice(0, n), botHole: deck.slice(n, n * 2), fullBoard: deck.slice(n * 2, n * 2 + 5),
      pot: 3, heroStack: 99, botStack: 98, toCall: 1, status: 'playing',
      message: `Preflop: Blinds 1bb/2bb. ${bot.name} posts 2bb.`, replay: [],
    });
  }, [variant, bot.name]);

  useEffect(() => { dealHand(); }, [dealHand]);

  useEffect(() => {
    if (!hand || !showHud || hand.status !== 'playing') return;
    let cancelled = false;
    const vb = hand.street === 0 ? [] : hand.street === 1 ? hand.fullBoard.slice(0, 3) : hand.street === 2 ? hand.fullBoard.slice(0, 4) : hand.fullBoard;
    simulateEquityAsync(hand.variant, hand.heroHole, vb, 500).then((eq) => { if (!cancelled) setEquity(eq); });
    return () => { cancelled = true; };
  }, [hand?.street, hand?.heroHole, hand?.status, showHud]);

  const visibleBoard = useMemo(() => {
    if (!hand || hand.street === 0) return [];
    if (hand.street === 1) return hand.fullBoard.slice(0, 3);
    if (hand.street === 2) return hand.fullBoard.slice(0, 4);
    return hand.fullBoard;
  }, [hand]);

  const maxBet = useMemo(() => {
    if (!hand) return 10;
    return hand.variant === 'PLO' ? Math.min(hand.heroStack, calculateMaxPotBet(hand.pot, hand.toCall, 0, 0)) : hand.heroStack;
  }, [hand]);

  const act = (type) => {
    if (!hand || hand.status !== 'playing') return;
    const streetNames = ['Preflop', 'Flop', 'Turn', 'River'];
    const stName = streetNames[hand.street];
    const eqNow = equity ?? 50;

    if (type === 'fold') {
      soundEngine.playError();
      triggerHaptic([30, 20, 30]);
      const evDelta = eqNow > 45 ? -1.8 : 0;
      const replay = [...hand.replay, { street: stName, action: 'Fold', evDelta, advice: eqNow > 45 ? `Folded with ~${eqNow}% equity.` : 'Disciplined fold.' }];
      setHand({ ...hand, status: 'lost', message: `You folded. ${bot.name} wins ${hand.pot}bb.`, replay });
      onRecordArenaHand(-(100 - hand.heroStack));
      return;
    }

    soundEngine.playChip();
    triggerHaptic(14);
    let betSize = 0;
    let actionLabel = 'Check/Call';
    if (type === 'call') {
      betSize = Math.min(hand.heroStack, hand.toCall);
      actionLabel = hand.toCall > 0 ? `Call ${betSize}bb` : 'Check';
    } else if (type === '33') {
      betSize = Math.min(maxBet, Math.max(2, Math.round(hand.pot * 0.33)));
      actionLabel = `Bet 33% (${betSize}bb)`;
    } else if (type === '66') {
      betSize = Math.min(maxBet, Math.max(2, Math.round(hand.pot * 0.66)));
      actionLabel = `Bet 66% (${betSize}bb)`;
    } else if (type === 'pot') {
      betSize = Math.min(maxBet, Math.max(3, Math.round(hand.pot)));
      actionLabel = `Pot (${betSize}bb)`;
    } else if (type === 'jam') {
      betSize = maxBet;
      actionLabel = hand.variant === 'PLO' ? `Max Pot (${betSize}bb)` : `All-In (${betSize}bb)`;
    }

    const evDelta = (type === 'pot' || type === 'jam') && eqNow < 35 ? -1.35 : type === 'call' && eqNow > 72 ? -0.65 : 0;
    const advice = evDelta === 0 ? 'Solid equity-aligned sizing.' : type === 'call' ? `Missed thin value (${eqNow}% eq).` : `Over-sized with ${eqNow}% equity.`;
    const newReplay = [...hand.replay, { street: stName, action: actionLabel, evDelta, advice }];

    const botEval = evaluateHand(hand.variant, hand.botHole, visibleBoard);
    const botStrength = visibleBoard.length === 0 ? Math.random() : botEval.category / 6;
    const botFolds = betSize > 0 && botStrength < 0.25 && Math.random() < bot.foldRate;

    if (botFolds) {
      soundEngine.playCorrect();
      const wonPot = hand.pot + betSize;
      setHand({ ...hand, pot: wonPot, heroStack: hand.heroStack - betSize + wonPot, status: 'won', message: `${bot.name} folds! You win ${wonPot}bb.`, replay: newReplay });
      onRecordArenaHand(wonPot - (100 - (hand.heroStack - betSize)));
      return;
    }

    const botCall = Math.min(hand.botStack, betSize);
    const nextPot = hand.pot + betSize + botCall;
    const nextHeroStack = hand.heroStack - betSize;
    const nextBotStack = hand.botStack - botCall;

    if (hand.street >= 3 || nextHeroStack <= 0 || nextBotStack <= 0) {
      const hEval = evaluateHand(hand.variant, hand.heroHole, hand.fullBoard);
      const bEval = evaluateHand(hand.variant, hand.botHole, hand.fullBoard);
      let status = 'tie', msg = `Split Pot (${hEval.label}).`, net = 0;
      if (hEval.score > bEval.score) {
        status = 'won'; soundEngine.playCorrect(2); msg = `You WIN ${nextPot}bb! ${hEval.label} > ${bEval.label}.`; net = nextHeroStack + nextPot - 100;
      } else if (bEval.score > hEval.score) {
        status = 'lost'; soundEngine.playError(); msg = `${bot.name} wins ${nextPot}bb (${bEval.label} > ${hEval.label}).`; net = nextHeroStack - 100;
      }
      setHand({ ...hand, street: 4, pot: nextPot, heroStack: status === 'won' ? nextHeroStack + nextPot : nextHeroStack, botStack: nextBotStack, status, message: msg, replay: newReplay });
      onRecordArenaHand(net);
      return;
    }

    const nextStreet = hand.street + 1;
    const botLeads = Math.random() < bot.bluffRate + (botStrength > 0.35 ? 0.35 : 0);
    const botLeadAmt = botLeads ? Math.min(nextBotStack, Math.max(2, Math.round(nextPot * 0.5))) : 0;
    setHand({
      ...hand, street: nextStreet, pot: nextPot + botLeadAmt, heroStack: nextHeroStack, botStack: nextBotStack - botLeadAmt, toCall: botLeadAmt,
      message: botLeadAmt > 0 ? `${bot.name} bets ${botLeadAmt}bb on the ${streetNames[nextStreet]}.` : `${bot.name} checks the ${streetNames[nextStreet]}.`,
      replay: newReplay,
    });
  };

  if (!hand) return null;

  return (
    <div className="space-y-3">
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {Object.entries(BOT_PROFILES).map(([k, p]) => (
            <button
              key={k}
              onClick={() => setBotKey(k)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${botKey === k ? 'bg-emerald-500 text-slate-950' : 'bg-slate-900 text-slate-400'}`}
            >
              {p.name}
            </button>
          ))}
        </div>
        <button
          onClick={() => setShowHud((s) => !s)}
          className={`px-2.5 py-1.5 rounded-lg text-xs font-mono border ${showHud ? 'bg-amber-500/15 border-amber-500/40 text-amber-300' : 'bg-slate-900 border-slate-700 text-slate-400'}`}
        >
          HUD: {showHud ? 'ON' : 'OFF'}
        </button>
      </div>

      <div className="bg-[radial-gradient(ellipse_at_center,#064E3B_0%,#022C22_100%)] border-2 border-emerald-800/60 rounded-2xl p-4 sm:p-6 shadow-2xl space-y-5">
        {/* Villain */}
        <div className="flex items-center justify-between gap-2 bg-slate-950/65 border border-emerald-900/60 rounded-xl p-2.5">
          <div>
            <div className="text-xs sm:text-sm font-bold text-white">{bot.name} <span className="font-mono text-[10px] text-emerald-400 ml-1">VPIP {bot.vpip}</span></div>
            <div className="text-[11px] text-slate-400">{bot.desc}</div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex gap-1">
              {hand.botHole.map((c, i) => <PlayingCard key={i} card={c} fourColor={fourColor} size="xs" faceDown={hand.status === 'playing' || hand.street < 4} />)}
            </div>
            <span className="font-mono text-xs font-bold text-amber-400 tabular-nums">{hand.botStack}bb</span>
          </div>
        </div>

        {/* Pot & Board */}
        <div className="text-center space-y-2.5">
          <div className="inline-flex items-center gap-2.5 px-3.5 py-1 rounded-full bg-slate-950/80 border border-amber-500/40 font-mono text-xs sm:text-sm tabular-nums">
            <span className="text-amber-400 font-bold">POT: {hand.pot}bb</span>
            {hand.variant === 'PLO' && <span className="text-emerald-300 border-l border-slate-700 pl-2.5">Max: {maxBet}bb</span>}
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

        {/* Hero */}
        <div className="flex flex-col items-center gap-2">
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

        {/* Thumb-Friendly Quick-Sizing Action Dock */}
        {hand.status === 'playing' ? (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => act('fold')} className="min-h-[50px] rounded-xl bg-rose-950/85 hover:bg-rose-900 border border-rose-500/40 text-rose-200 font-bold text-sm active:scale-95 transition">
                Fold
              </button>
              <button onClick={() => act('call')} className="min-h-[50px] rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-600 text-white font-bold text-sm active:scale-95 transition">
                {hand.toCall > 0 ? `Call ${hand.toCall}bb` : 'Check'}
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              <button onClick={() => act('33')} className="min-h-[46px] rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-slate-950 font-bold text-xs active:scale-95 transition">33%</button>
              <button onClick={() => act('66')} className="min-h-[46px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs active:scale-95 transition">66%</button>
              <button onClick={() => act('pot')} className="min-h-[46px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs active:scale-95 transition">POT</button>
              <button onClick={() => act('jam')} className="min-h-[46px] rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs active:scale-95 transition">{hand.variant === 'PLO' ? 'MAX' : 'ALL-IN'}</button>
            </div>
          </div>
        ) : (
          <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-emerald-400">EV Leak Replay</span>
              <button onClick={dealHand} className="min-h-[40px] px-4 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs flex items-center gap-1">
                Next Hand <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-1.5">
              {hand.replay.map((r, i) => (
                <div key={i} className="flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-900/80 px-2.5 py-2 rounded-lg border border-slate-800">
                  <div><span className="font-mono text-slate-400 mr-2">{r.street}</span><strong className="text-white">{r.action}</strong></div>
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
   12. MODE 6: DAILY "SPOT OF THE DAY"
   ============================================================================ */

function DailySpot({ fourColor, progress, onCompleteDaily, onRecordDecision }) {
  const today = getUTCDateString();
  const savedToday = progress.daily.completedByDate[today];

  const gauntlet = useMemo(() => {
    const rng = mulberry32(hashString(`felt-labs-daily-${today}`));
    return [
      { type: 'postflop', data: generatePostflopSpot('NLH', rng) },
      { type: 'math', data: generateMathQuestion('PLOPot', rng) },
      { type: 'postflop', data: generatePostflopSpot('PLO', rng) },
      { type: 'math', data: generateMathQuestion('PotOdds', rng) },
      { type: 'blocker', data: BLOCKER_SCENARIOS[Math.floor(rng() * BLOCKER_SCENARIOS.length)] },
    ];
  }, [today]);

  const [step, setStep] = useState(0);
  const [results, setResults] = useState(savedToday || []);
  const [copied, setCopied] = useState(false);
  const isFinished = results.length >= 5;
  const current = gauntlet[step];

  const submitAnswer = (choice) => {
    if (isFinished) return;
    let evLoss = 0, isOptimal = false;
    if (current.type === 'postflop') { evLoss = current.data.evLossMap[choice] ?? 1.2; isOptimal = choice === current.data.optimal; }
    else if (current.type === 'math') { isOptimal = choice === current.data.correct; evLoss = isOptimal ? 0 : 1.0; }
    else { isOptimal = choice === current.data.optimal; evLoss = isOptimal ? 0 : 1.5; }

    if (isOptimal) { soundEngine.playCorrect(); triggerHaptic(18); }
    else { soundEngine.playError(); triggerHaptic([30, 25, 30]); }

    const nextResults = [...results, { evLoss, isOptimal }];
    setResults(nextResults);
    onRecordDecision({ skillKey: 'postflop', evLoss, leakCategory: 'NLH Preflop RFI', mode: 'daily' });
    if (nextResults.length === 5) onCompleteDaily(today, nextResults);
    else setStep((s) => s + 1);
  };

  const copyScorecard = () => {
    const squares = results.map((r) => (r.evLoss === 0 ? '🟩' : r.evLoss <= 0.8 ? '🟨' : '🟥')).join('');
    const totalLoss = results.reduce((a, b) => a + b.evLoss, 0).toFixed(2);
    const text = `FELT LABS Daily (${today})\n${squares}\nEV Loss: -${totalLoss}bb | IQ: ${progress.pokerIQ} | Streak: ${progress.daily.streak}🔥`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
            <div className="space-y-4">
              <div className="flex flex-wrap justify-center gap-4 bg-slate-900/80 p-3 rounded-xl border border-slate-800">
                <div className="flex gap-1">{current.data.heroHole.map((c) => <PlayingCard key={c.id} card={c} fourColor={fourColor} size="sm" />)}</div>
                <div className="flex gap-1">{current.data.board.map((c) => <PlayingCard key={c.id} card={c} fourColor={fourColor} size="sm" />)}</div>
              </div>
              <p className="text-sm text-slate-200 text-center">{current.data.street} ({current.data.textures.join(', ')}) • Pot {current.data.pot}bb • {current.data.handLabel}</p>
              <div className="grid grid-cols-2 gap-2.5">
                {current.data.actions.map((a) => (
                  <button key={a} onClick={() => submitAnswer(a)} className="min-h-[52px] rounded-xl bg-slate-900 hover:bg-emerald-500 hover:text-slate-950 border border-slate-700 font-bold text-sm transition active:scale-95">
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
                {current.data.options.map((o) => (
                  <button key={o} onClick={() => submitAnswer(o)} className="min-h-[54px] rounded-xl bg-slate-900 hover:bg-emerald-500 hover:text-slate-950 border border-slate-700 font-mono font-bold text-base transition active:scale-95">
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
                {current.data.options.map((o) => (
                  <button key={o} onClick={() => submitAnswer(o)} className="min-h-[52px] px-4 rounded-xl bg-slate-900 hover:bg-emerald-500 hover:text-slate-950 border border-slate-700 font-bold text-sm transition active:scale-95">
                    {o}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   13. MODE 7: SPACED REPETITION LEAK QUEUE (SRS "FIX MY LEAKS")
   ============================================================================ */

function SRSLeakQueue({ srsQueue, fourColor, onResolveSRS, onGoPractice }) {
  const now = Date.now();
  const dueItems = useMemo(() => srsQueue.filter((item) => item.nextDue <= now), [srsQueue, now]);
  const [feedback, setFeedback] = useState(null);
  const current = dueItems[0];

  if (!current) {
    return (
      <div className="bg-[#111827] border border-slate-800 rounded-2xl p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
          <Repeat className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-white">SRS Leak Queue Clear!</h2>
        <p className="text-sm text-slate-400 max-w-md mx-auto">
          Any mistake with EV loss ≥ 0.35bb in Preflop Dojo, Postflop Lab, or Blocker Detective is automatically queued here using Leitner spaced repetition.
        </p>
        <div className="text-xs font-mono text-slate-500">Total cards tracked: {srsQueue.length}</div>
        <button onClick={onGoPractice} className="min-h-[48px] px-6 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm">
          Grind Preflop Dojo
        </button>
      </div>
    );
  }

  const p = current.payload;
  const options = current.type === 'preflop' ? p.options : current.type === 'postflop' ? p.actions : p.options;
  const optimal = p.optimal;

  const answer = (choice) => {
    if (feedback) return;
    const isCorrect = choice === optimal;
    if (isCorrect) { soundEngine.playCorrect(2); triggerHaptic(20); }
    else { soundEngine.playError(); triggerHaptic([35, 25, 35]); }
    setFeedback({ choice, isCorrect, optimal, reason: p.reason });
  };

  const advance = () => {
    onResolveSRS(current.id, feedback.isCorrect);
    setFeedback(null);
  };

  return (
    <div className="bg-[#111827] border border-amber-500/30 rounded-2xl p-4 sm:p-6 space-y-5">
      <div className="flex items-center justify-between">
        <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold">
          SRS BOX {current.box}/4 • {dueItems.length} DUE
        </span>
        <span className="text-xs font-mono text-slate-400 uppercase">{current.variant} • {current.type}</span>
      </div>

      <div className="flex flex-wrap justify-center gap-4 bg-slate-900/80 p-4 rounded-xl border border-slate-800">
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
          ? `Hero in ${p.pos} (${p.scenario || 'Open'} ${p.stackDepth || ''}). Fix this previous -${current.evLoss}bb leak:`
          : current.type === 'postflop'
          ? `${p.street} (${p.textures.join(', ')}) • Pot ${p.pot}bb • ${p.handLabel}. Optimal sizing?`
          : p.prompt}
      </p>

      <div className="grid grid-cols-2 gap-2.5">
        {options.map((opt) => {
          let cls = 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-white';
          if (feedback) {
            if (opt === optimal) cls = 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold';
            else if (opt === feedback.choice) cls = 'bg-rose-500/85 text-white border-rose-400';
            else cls = 'bg-slate-900/40 text-slate-500 border-slate-800';
          }
          return (
            <button key={opt} disabled={!!feedback} onClick={() => answer(opt)} className={`min-h-[52px] px-3 rounded-xl border text-sm font-bold transition active:scale-95 ${cls}`}>
              {opt}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className={`text-sm font-bold ${feedback.isCorrect ? 'text-emerald-400' : 'text-rose-400'}`}>
            {feedback.isCorrect ? `LEAK PLUGGED! Promoted to Box ${Math.min(4, current.box + 1)}` : 'Reset to Box 1 — Review & Retry'}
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
   14. MODE 8: ANALYTICS HUB
   ============================================================================ */

function AnalyticsHub({ progress, onDrillLeak, onImportProgress, onResetProgress }) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [importMsg, setImportMsg] = useState('');
  const fileRef = useRef(null);
  const rank = getRankTier(progress.pokerIQ);

  const accuracy = progress.totalDecisions > 0 ? Math.round((progress.optimalDecisions / progress.totalDecisions) * 100) : 0;

  const rankedLeaks = useMemo(() => {
    return Object.entries(progress.leaks)
      .map(([name, d]) => ({
        name, ...d,
        bbPer100: d.hands > 0 ? Number(((d.evLoss / d.hands) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.bbPer100 - a.bbPer100);
  }, [progress.leaks]);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `felt-labs-v2-${getUTCDateString()}.json`;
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
        if (typeof parsed.pokerIQ === 'number' && parsed.skills) {
          onImportProgress(parsed);
          setImportMsg('Imported!');
        } else setImportMsg('Invalid file.');
      } catch { setImportMsg('Parse error.'); }
      setTimeout(() => setImportMsg(''), 3000);
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-4">
      {/* Rank & Daily Goal Banner */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <DailyGoalRing count={progress.dailyHandsCount} goal={progress.dailyGoal} />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-mono font-bold text-white tabular-nums">IQ {progress.pokerIQ}</span>
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${rank.bg} ${rank.color}`}>
                {rank.name}
              </span>
            </div>
            <div className="text-xs text-slate-400">Daily Grind: {progress.dailyHandsCount}/{progress.dailyGoal} spots today</div>
          </div>
        </div>
        <div className="flex items-center gap-3 font-mono text-xs">
          <span className="text-emerald-400 font-bold">{accuracy}% Acc</span>
          <span className="text-amber-400 font-bold">-{progress.totalDecisions > 0 ? (progress.totalEvLoss / progress.totalDecisions).toFixed(2) : '0.00'}bb/spot</span>
        </div>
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
          {rankedLeaks.slice(0, 5).map((leak) => (
            <div key={leak.name} className="py-2.5 flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold text-white">{leak.name}</div>
                <div className="text-xs font-mono text-slate-400">
                  {leak.hands} spots • <span className={leak.bbPer100 > 30 ? 'text-rose-400' : 'text-amber-400'}>-{leak.bbPer100} bb/100</span>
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
            <Download className="w-3.5 h-3.5" /> Export
          </button>
          <button onClick={() => fileRef.current?.click()} className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5">
            <Upload className="w-3.5 h-3.5" /> Import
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
   15. MAIN APP SHELL (DESKTOP HEADER + MOBILE STICKY BOTTOM NAV & SHEET)
   ============================================================================ */

export default function App() {
  const [mode, setMode] = useState('preflop');
  const [variant, setVariant] = useState('NLH');
  const [fourColor, setFourColor] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tiltBreathSec, setTiltBreathSec] = useState(0);

  const [progress, setProgress] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const today = getUTCDateString();
        const sameDay = parsed.dailyHandsDate === today;
        return {
          ...DEFAULT_PROGRESS,
          ...parsed,
          dailyHandsDate: today,
          dailyHandsCount: sameDay ? parsed.dailyHandsCount || 0 : 0,
          skills: { ...DEFAULT_PROGRESS.skills, ...parsed.skills },
          leaks: { ...DEFAULT_PROGRESS.leaks, ...parsed.leaks },
          srsQueue: Array.isArray(parsed.srsQueue) ? parsed.srsQueue : [],
        };
      }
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

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.key.toLowerCase() === 'v') setVariant((v) => (v === 'NLH' ? 'PLO' : 'NLH'));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const dueSRSCount = useMemo(() => {
    const now = Date.now();
    return progress.srsQueue.filter((x) => x.nextDue <= now).length;
  }, [progress.srsQueue]);

  const rank = getRankTier(progress.pokerIQ);

  const handleRecordDecision = useCallback(({ skillKey, evLoss, leakCategory, mode: m }) => {
    setProgress((prev) => {
      const isOptimal = evLoss === 0;
      const isBlunder = evLoss > 1.25;
      const eloDelta = isOptimal ? 8 : isBlunder ? -14 : -7;
      const nextElo = Math.max(800, Math.min(2400, prev.pokerIQ + eloDelta));
      const today = getUTCDateString();

      const nextSkills = { ...prev.skills };
      if (nextSkills[skillKey] !== undefined) {
        nextSkills[skillKey] = Math.max(10, Math.min(100, nextSkills[skillKey] + (isOptimal ? 2.5 : -3)));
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

      return {
        ...prev,
        pokerIQ: nextElo,
        totalDecisions: prev.totalDecisions + 1,
        optimalDecisions: prev.optimalDecisions + (isOptimal ? 1 : 0),
        totalEvLoss: Number((prev.totalEvLoss + evLoss).toFixed(2)),
        lastWasMistake: !isOptimal,
        consecutiveOptimal: isOptimal ? prev.consecutiveOptimal + 1 : 0,
        consecutiveBlunders: isBlunder ? prev.consecutiveBlunders + 1 : isOptimal ? 0 : prev.consecutiveBlunders,
        dailyHandsDate: today,
        dailyHandsCount: prev.dailyHandsDate === today ? prev.dailyHandsCount + 1 : 1,
        skills: nextSkills,
        leaks: nextLeaks,
        eloHistory: [...prev.eloHistory.slice(-49), { ts: Date.now(), elo: nextElo, mode: m }],
      };
    });
  }, []);

  const handleQueueSRS = useCallback(({ type, variant: v, evLoss, payload }) => {
    setProgress((prev) => {
      const item = { id: `${Date.now()}-${Math.random()}`, type, variant: v, evLoss, payload, box: 1, nextDue: Date.now() };
      return { ...prev, srsQueue: [item, ...prev.srsQueue].slice(0, 40) };
    });
  }, []);

  const handleResolveSRS = useCallback((id, isCorrect) => {
    const intervals = { 1: 0, 2: 86400000, 3: 259200000, 4: 604800000 };
    setProgress((prev) => ({
      ...prev,
      srsQueue: prev.srsQueue
        .map((item) => {
          if (item.id !== id) return item;
          if (!isCorrect) return { ...item, box: 1, nextDue: Date.now() + 5000 };
          const nextBox = item.box + 1;
          if (nextBox > 4) return null; // Mastered!
          return { ...item, box: nextBox, nextDue: Date.now() + intervals[nextBox] };
        })
        .filter(Boolean),
    }));
  }, []);

  const handleCompleteDaily = useCallback((dateStr, resArr) => {
    setProgress((prev) => {
      if (prev.daily.completedByDate[dateStr]) return prev;
      return {
        ...prev,
        daily: { streak: prev.daily.streak + 1, lastCompletedDate: dateStr, completedByDate: { ...prev.daily.completedByDate, [dateStr]: resArr } },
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
    { id: 'arena', label: 'Bot Arena', icon: Swords },
    { id: 'srs', label: 'SRS Leaks', icon: Repeat, badge: dueSRSCount },
    { id: 'math', label: 'Math Blitz', icon: Calculator },
    { id: 'blockers', label: 'Blockers', icon: Eye },
    { id: 'daily', label: 'Daily Spot', icon: Calendar },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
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
            <div className="hidden xs:block sm:block">
              <div className="font-black tracking-tight text-white leading-none text-sm sm:text-base">FELT LABS</div>
              <div className="text-[10px] font-mono text-emerald-400 uppercase tracking-widest">v2.0</div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* NLH / PLO Toggle */}
            <button
              onClick={() => { setVariant((v) => (v === 'NLH' ? 'PLO' : 'NLH')); triggerHaptic(10); }}
              className="flex items-center bg-slate-900 border border-slate-700 rounded-lg p-0.5 text-[11px] font-mono font-bold touch-manipulation"
            >
              <span className={`px-2 py-1 rounded-md transition ${variant === 'NLH' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'}`}>NLH</span>
              <span className={`px-2 py-1 rounded-md transition ${variant === 'PLO' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'}`}>PLO</span>
            </button>

            {/* 4-Color Toggle */}
            <button
              onClick={() => setFourColor((f) => !f)}
              className={`px-2 py-1.5 rounded-lg border text-[11px] font-mono font-semibold ${fourColor ? 'bg-sky-500/15 border-sky-500/40 text-sky-300' : 'bg-slate-900 border-slate-700 text-slate-400'}`}
            >
              {fourColor ? '4C' : '2C'}
            </button>

            {/* Sound Toggle */}
            <button onClick={() => setSoundOn((s) => !s)} className="p-1.5 sm:p-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-300" aria-label="Sound">
              {soundOn ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
            </button>

            {/* Poker IQ Pill */}
            <button onClick={() => selectMode('analytics')} className={`px-2.5 py-1.5 rounded-lg border font-mono text-xs font-bold flex items-center gap-1.5 tabular-nums ${rank.bg} ${rank.color}`}>
              <Brain className="w-3.5 h-3.5" />
              {progress.pokerIQ}
            </button>
          </div>
        </div>

        {/* Desktop Mode Tabs */}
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
                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${active ? 'bg-slate-950 text-amber-400' : 'bg-amber-500 text-slate-950'}`}>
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

        {/* Tilt Guard Banner */}
        {progress.consecutiveBlunders >= 2 && (
          <div className="bg-rose-950/50 border border-rose-500/40 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-rose-200">
              <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
              <span><strong>Tilt Guard:</strong> 2+ consecutive blunders detected. Take a 5s breath reset?</span>
            </div>
            {tiltBreathSec > 0 ? (
              <span className="px-3 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-mono text-xs font-bold flex items-center gap-1.5">
                <Wind className="w-3.5 h-3.5 animate-pulse" /> Breathe... {tiltBreathSec}s
              </span>
            ) : (
              <button
                onClick={() => {
                  setTiltBreathSec(5);
                  setProgress((p) => ({ ...p, consecutiveBlunders: 0 }));
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-500 text-white text-xs font-bold"
              >
                5s Reset
              </button>
            )}
          </div>
        )}

        {mode === 'preflop' && <PreflopDojo variant={variant} fourColor={fourColor} onRecordDecision={handleRecordDecision} onQueueSRS={handleQueueSRS} />}
        {mode === 'postflop' && <PostflopLab variant={variant} fourColor={fourColor} onRecordDecision={handleRecordDecision} onQueueSRS={handleQueueSRS} />}
        {mode === 'math' && <MathBlitz fourColor={fourColor} highScore={progress.mathHighScore} onUpdateHighScore={(s) => setProgress((p) => ({ ...p, mathHighScore: s }))} onRecordDecision={handleRecordDecision} />}
        {mode === 'blockers' && <BlockerDetective fourColor={fourColor} onRecordDecision={handleRecordDecision} onQueueSRS={handleQueueSRS} />}
        {mode === 'arena' && <BotArena variant={variant} fourColor={fourColor} onRecordArenaHand={handleRecordArenaHand} />}
        {mode === 'daily' && <DailySpot fourColor={fourColor} progress={progress} onCompleteDaily={handleCompleteDaily} onRecordDecision={handleRecordDecision} />}
        {mode === 'srs' && <SRSLeakQueue srsQueue={progress.srsQueue} fourColor={fourColor} onResolveSRS={handleResolveSRS} onGoPractice={() => selectMode('preflop')} />}
        {mode === 'analytics' && (
          <AnalyticsHub
            progress={progress}
            onDrillLeak={(leak) => { if (leak.variant) setVariant(leak.variant); selectMode(leak.mode || 'preflop'); }}
            onImportProgress={(p) => setProgress(p)}
            onResetProgress={() => setProgress(DEFAULT_PROGRESS)}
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
            { id: 'srs', label: 'Leaks', icon: Repeat, badge: dueSRSCount },
            { id: 'more', label: 'More', icon: Menu },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = tab.id === 'more' ? drawerOpen || ['math', 'blockers', 'daily', 'analytics'].includes(mode) : mode === tab.id;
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

      {/* Mobile Slide-Up "All Modes" Sheet */}
      {drawerOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/65 backdrop-blur-sm" onClick={() => setDrawerOpen(false)}>
          <div className="bg-[#111827] border-t border-slate-700 rounded-t-2xl p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">All Training Modes</span>
              <button onClick={() => setDrawerOpen(false)} className="p-1.5 rounded-lg bg-slate-800 text-slate-300"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { id: 'math', label: 'Math Blitz (60s)', icon: Calculator },
                { id: 'blockers', label: 'Blocker Detective', icon: Eye },
                { id: 'daily', label: 'Daily Spot', icon: Calendar },
                { id: 'analytics', label: 'Analytics Hub', icon: BarChart3 },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    onClick={() => selectMode(m.id)}
                    className={`min-h-[56px] p-3 rounded-xl border flex items-center gap-2.5 text-sm font-bold transition ${
                      mode === m.id ? 'bg-emerald-500 text-slate-950 border-emerald-400' : 'bg-slate-900 border-slate-800 text-slate-200'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="text-left leading-tight">{m.label}</span>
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