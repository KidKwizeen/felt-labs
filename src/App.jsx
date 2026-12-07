import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Volume2, VolumeX, Zap, Target, Calculator, Eye, Swords, Calendar,
  BarChart3, RotateCcw, Download, Upload, Copy, Check, ChevronRight,
  Flame, Trophy, Shield, AlertTriangle, Sparkles, Play, Layers,
  TrendingUp, Award, RefreshCw, Brain, Crosshair, ChevronDown
} from 'lucide-react';

/* ============================================================================
   1. CONSTANTS, TYPES & PALETTE
   ============================================================================ */

const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
const RANK_DESC = [...RANKS].reverse(); // A, K, Q ... 2
const SUITS = ['s', 'h', 'd', 'c'];
const SUIT_SYMBOLS = { s: '♠', h: '♥', d: '♦', c: '♣' };
const POSITIONS = ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'];
const STACK_DEPTHS = ['20bb', '40bb', '100bb'];
const NLH_SCENARIOS = ['RFI', '3-Bet', 'Cold-Call', 'BB Defense'];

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

const STORAGE_KEY = 'felt_labs_progress_v1';

const DEFAULT_PROGRESS = {
  pokerIQ: 1200,
  totalDecisions: 0,
  optimalDecisions: 0,
  totalEvLoss: 0,
  lastWasMistake: false,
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
  daily: {
    streak: 0,
    lastCompletedDate: null,
    completedByDate: {},
  },
  mathHighScore: 0,
  arenaStats: { handsPlayed: 0, netBB: 0 },
};

/* ============================================================================
   2. PROCEDURAL WEB AUDIO ENGINE (ZERO EXTERNAL FILES)
   ============================================================================ */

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
      const bufferSize = this.ctx.sampleRate * 0.045;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1800, now);
      filter.Q.value = 1.2;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.18, now);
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
      [2400, 3650].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.015);
        gain.gain.setValueAtTime(0.08, now + idx * 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09 + idx * 0.015);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + idx * 0.015);
        osc.stop(now + 0.1 + idx * 0.015);
      });
    } catch {}
  }

  playCorrect() {
    if (!this.enabled) return;
    try {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [523.25, 659.25].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.06);
        gain.gain.setValueAtTime(0.09, now + idx * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22 + idx * 0.06);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + idx * 0.06);
        osc.stop(now + 0.25 + idx * 0.06);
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
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.16);
      gain.gain.setValueAtTime(0.08, now);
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
   3. CORE POKER ENGINE: DECK, SEEDED PRNG, STRICT NLH & PLO EVALUATORS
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

function getUTCDateString() {
  return new Date().toISOString().slice(0, 10);
}

function createDeck() {
  const deck = [];
  for (let r = 0; r < 13; r++) {
    for (let s = 0; s < 4; s++) {
      deck.push({
        rank: RANKS[r],
        rankIdx: r, // 0='2' ... 12='A'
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
 * Fast 5-card hand evaluator.
 * Returns { score: number, category: 0..9, label: string }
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

  // Check straight (including wheel A-5-4-3-2)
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
    straightHigh = 3; // 5-high straight
  }

  // Count rank frequencies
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

/**
 * Evaluate NLH hand (best 5 of hole + board, supports 5, 6, or 7 cards)
 */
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
 * STRICT PLO Evaluator:
 * MUST use EXACTLY 2 of 4 hole cards and EXACTLY 3 of board cards.
 * Evaluates all C(4,2) * C(board.length, 3) combinations (60 on river).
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
            const res = evaluate5([
              hole[h1],
              hole[h2],
              board[b1],
              board[b2],
              board[b3],
            ]);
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
 * Exact PLO Pot-Limit Max Bet Calculator
 * Formula: Max Raise Total = Pot + Trail + (2 * Call Amount) + Player Committed
 * Simplifies to (3 * Last Bet + Trail + Pot) when facing a single bet with 0 committed.
 */
function calculateMaxPotBet(pot, currentBetToCall, playerCommitted = 0, trail = 0) {
  const callAmount = Math.max(0, currentBetToCall - playerCommitted);
  const maxRaiseTotal = pot + trail + 2 * callAmount + playerCommitted;
  return Math.round(maxRaiseTotal * 10) / 10;
}

/**
 * Asynchronous Monte Carlo Equity Simulator (non-blocking chunked execution)
 */
function simulateEquityAsync(variant, heroHole, board, iterations = 800) {
  return new Promise((resolve) => {
    const usedIds = new Set([...heroHole, ...board].map((c) => c.id));
    const remaining = createDeck().filter((c) => !usedIds.has(c.id));
    const villainCount = variant === 'PLO' ? 4 : 2;
    const neededBoard = 5 - board.length;

    let wins = 0;
    let ties = 0;
    let done = 0;
    const chunkSize = 200;

    function runChunk() {
      const target = Math.min(iterations, done + chunkSize);
      for (; done < target; done++) {
        // Partial Fisher-Yates for only the cards we need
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

      if (done < iterations) {
        setTimeout(runChunk, 0);
      } else {
        const equity = ((wins + ties * 0.5) / iterations) * 100;
        resolve(Math.round(equity * 10) / 10);
      }
    }
    setTimeout(runChunk, 0);
  });
}

/* ============================================================================
   4. GTO PREFLOP MATRICES (NLH 169-HAND) & PLO HAND STRUCTURE ANALYZER
   ============================================================================ */

function getNLHHandCode(r1Idx, r2Idx) {
  // r1Idx, r2Idx are indices into RANK_DESC (0='A', 12='2')
  const a = RANK_DESC[r1Idx];
  const b = RANK_DESC[r2Idx];
  if (r1Idx === r2Idx) return `${a}${b}`;
  if (r1Idx < r2Idx) return `${a}${b}s`;
  return `${b}${a}o`;
}

function scoreNLHCanonical(r1Desc, r2Desc, suited) {
  // Higher = stronger (0..100)
  const hi = 12 - Math.min(r1Desc, r2Desc); // 12=A, 0=2
  const lo = 12 - Math.max(r1Desc, r2Desc);
  const gap = hi - lo;
  if (hi === lo) {
    // Pairs: AA=100, KK=97, QQ=94, JJ=90, TT=85, 99=79, 88=74, 77=68, 66=63, 55=58, 22=46
    return Math.min(100, 46 + hi * 4.5);
  }
  let score = hi * 4.4 + lo * 2.2;
  if (suited) score += 11;
  if (gap === 1) score += 7;
  else if (gap === 2) score += 4;
  else if (gap === 3) score += 1;
  else if (gap >= 5) score -= 5;
  if (hi === 12 && suited) score += 8; // Ax suited wheel/nut flush bonus
  return Math.max(5, Math.min(99, Math.round(score)));
}

function getNLHGTOAction(r1Desc, r2Desc, position, scenario, stackDepth) {
  const suited = r1Desc < r2Desc;
  const isPair = r1Desc === r2Desc;
  const strength = scoreNLHCanonical(r1Desc, r2Desc, suited);

  // Stack depth modifier: shallower stacks favor high-card equity over speculative suited connectors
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

  if (scenario === 'Cold-Call') {
    if (eff >= 85) {
      return { primary: '3-Bet', freqs: { '3-Bet': 90, Call: 10, Fold: 0 }, reason: `Too strong to flat; 3-betting builds the pot and denies equity.` };
    }
    if (eff >= 62 && (suited || isPair || (r1Desc <= 3 && r2Desc <= 4))) {
      return { primary: 'Call', freqs: { '3-Bet': 10, Call: 90, Fold: 0 }, reason: `High implied odds and playability make this a profitable cold-call at ${stackDepth}.` };
    }
    return { primary: 'Fold', freqs: { '3-Bet': 0, Call: 0, Fold: 100 }, reason: `Lacks equity realization and suffers from reverse implied odds.` };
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

/**
 * PLO 4-Card Hand Structure Analyzer
 */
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

  // Check nut suit (Ace suited with at least one other card of same suit)
  const aceCards = sorted.filter((c) => c.rankIdx === 12);
  const hasNutSuit = aceCards.some((ac) => suitCounts[ac.suit] === 2);

  // Pairs
  const pairEntries = Object.entries(rankCounts)
    .filter(([, c]) => c >= 2)
    .map(([r, c]) => ({ r: Number(r), c }))
    .sort((a, b) => b.r - a.r);

  const hasAA = pairEntries.some((p) => p.r === 12 && p.c === 2);
  const hasKK = pairEntries.some((p) => p.r === 11 && p.c === 2);
  const isDoublePaired = pairEntries.length === 2;
  const isTripsOrQuads = pairEntries.some((p) => p.c >= 3);

  // Connectedness (unique ranks)
  const uniqueRanks = [...new Set(sorted.map((c) => c.rankIdx))].sort((a, b) => b - a);
  let totalSpan = uniqueRanks.length === 4 ? uniqueRanks[0] - uniqueRanks[3] : 99;
  const isRundown = uniqueRanks.length === 4 && totalSpan <= 4;
  const isTightConnected = uniqueRanks.length === 4 && totalSpan <= 5;

  // Dangler detection (lowest card disconnected by >= 4 ranks from next card)
  const hasDangler =
    uniqueRanks.length === 4 &&
    uniqueRanks[2] - uniqueRanks[3] >= 4 &&
    !hasAA;

  let score = 32;
  const badges = [];

  if (isDoubleSuited) {
    score += 20;
    badges.push({ label: 'Double-Suited', tone: 'emerald' });
  } else if (isSingleSuited) {
    score += 9;
    badges.push({ label: 'Single-Suited', tone: 'sky' });
  } else if (isTripleSuited) {
    score -= 4;
    badges.push({ label: 'Triple-Suited (Blocked)', tone: 'amber' });
  } else if (isRainbow) {
    score -= 10;
    badges.push({ label: 'Rainbow', tone: 'rose' });
  }

  if (hasNutSuit) {
    score += 11;
    badges.push({ label: 'Nut Flush Potential', tone: 'emerald' });
  }

  if (hasAA) {
    score += 32;
    badges.push({ label: 'Pocket Aces', tone: 'gold' });
  } else if (hasKK) {
    score += 20;
    badges.push({ label: 'Pocket Kings', tone: 'gold' });
  } else if (isDoublePaired) {
    score += 14;
    badges.push({ label: 'Double-Paired', tone: 'sky' });
  }

  if (isTripsOrQuads) {
    score -= 22;
    badges.push({ label: 'Trips/Quads (Dead Outs)', tone: 'rose' });
  }

  if (isRundown) {
    score += 22;
    badges.push({ label: totalSpan === 3 ? '0-Gap Rundown' : '1-Gap Rundown', tone: 'emerald' });
  } else if (isTightConnected) {
    score += 12;
    badges.push({ label: 'Connected', tone: 'sky' });
  }

  if (hasDangler) {
    score -= 11;
    badges.push({ label: 'Dangler', tone: 'amber' });
  }

  // High card bonus
  const highCards = sorted.filter((c) => c.rankIdx >= 8).length; // T+
  score += highCards * 3.5;

  score = Math.max(5, Math.min(100, Math.round(score)));

  const openThreshold = { UTG: 65, HJ: 59, CO: 53, BTN: 45, SB: 48, BB: 42 }[position] || 55;
  let optimal = 'Fold';
  if (score >= 78) optimal = '3-Bet';
  else if (score >= openThreshold) optimal = 'Raise';
  else if (score >= openThreshold - 10 && (position === 'BTN' || position === 'BB')) optimal = 'Call';

  const reason =
    optimal === '3-Bet'
      ? `Elite PLO structure (Score ${score}/100). Strong nut potential and equity realization justify building the pot.`
      : optimal === 'Raise'
      ? `Solid ${position} open (Score ${score}/100). Good coordination between suits, connectivity, and high cards.`
      : optimal === 'Call'
      ? `Playable speculative hand (Score ${score}/100) that realizes equity well in ${position} without bloating the pot.`
      : `Disconnected or low-nut structure (Score ${score}/100). Playing this from ${position} leads to dominated draws and reverse implied odds.`;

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
  if (broadways >= 2) tags.push('Broadway-Heavy');
  if (span <= 4 && maxRank === 1) tags.push('Wet/Dynamic');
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

  // Determine range/nut advantage & optimal sizing
  const isMonotone = textures.includes('Monotone');
  const isPaired = textures.includes('Paired');
  const isDry = textures.includes('Dry');
  const isWet = textures.includes('Wet/Dynamic');
  const isBroadway = textures.includes('Broadway-Heavy');

  let rangeAdv = isBroadway || isDry || isPaired ? 'Hero' : 'Neutral';
  let nutAdv = evalRes.category >= 3 ? 'Hero' : isWet ? 'Villain' : 'Hero';

  let optimal = 'Check';
  let reason = '';

  if (evalRes.category >= 4) {
    // Straight or better
    optimal = variant === 'PLO' ? '100% Pot' : isDry ? '66% Pot' : '125% Overbet';
    reason = `You hold a ${evalRes.label} with strong nut advantage on a ${textures.join(', ')} board. Polarized large sizing maximizes value against capped calling ranges.`;
  } else if (evalRes.category >= 2) {
    // Two pair or sets
    optimal = isWet || isMonotone ? '66% Pot' : '66% Pot';
    reason = `Strong value hand (${evalRes.label}) on a ${textures.join(', ')} texture. Medium-large sizing charges draws while keeping worse pairs in.`;
  } else if (evalRes.category === 1) {
    // One pair
    if (isDry || isPaired) {
      optimal = '33% Pot';
      reason = `On a ${textures.join(', ')} board where ${heroPos} holds a clear range advantage, a small 33% range C-bet efficiently denies equity and extracts thin value.`;
    } else if (isMonotone) {
      optimal = 'Check';
      reason = `On Monotone boards, single-pair hands without flush redraws should check back to control the pot and protect your checking range.`;
    } else {
      optimal = 'Check';
      reason = `Medium-strength One Pair on a dynamic texture plays best as a check-back to realize equity and avoid getting check-raised off your hand.`;
    }
  } else {
    // High card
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
      (optimal === '66% Pot' && (a === '33% Pot' || a === '100% Pot' || a === '125% Overbet'))
    ) {
      evLossMap[a] = Number((0.45 + rng() * 0.35).toFixed(2));
    } else {
      evLossMap[a] = Number((1.35 + rng() * 1.45).toFixed(2));
    }
  });

  const leakCategory = isMonotone
    ? 'Monotone Board C-Bet'
    : variant === 'PLO'
    ? 'Wet Board Postflop'
    : 'Monotone Board C-Bet';

  return {
    variant,
    street,
    heroHole,
    board,
    heroPos,
    villainPos,
    pot,
    spr,
    textures,
    handLabel: evalRes.label,
    rangeAdv,
    nutAdv,
    actions,
    optimal,
    evLossMap,
    reason,
    leakCategory,
  };
}

function generateMathQuestion(category = 'Mixed', rng = Math.random) {
  const cats = ['Outs', 'PotOdds', 'MDF', 'PLOPot'];
  const chosen = category === 'Mixed' ? cats[Math.floor(rng() * cats.length)] : category;

  if (chosen === 'PLOPot') {
    const pot = (Math.floor(rng() * 12) + 4) * 5; // 20..75
    const lastBet = (Math.floor(rng() * 8) + 2) * 5; // 10..45
    const callers = rng() > 0.45 ? 1 : 0;
    const trail = callers * lastBet;
    const exact = calculateMaxPotBet(pot, lastBet, 0, trail);
    const distractors = new Set([exact]);
    const offsets = [-15, -10, -5, 5, 10, 15, 20];
    while (distractors.size < 4) {
      const off = offsets[Math.floor(rng() * offsets.length)];
      if (exact + off > lastBet) distractors.add(exact + off);
    }
    const options = [...distractors].sort((a, b) => a - b).map((v) => `$${v}`);
    return {
      category: 'PLO Pot-Limit Math',
      leakCategory: 'PLO Pot-Limit Math',
      prompt: `Pot is $${pot}. Villain bets $${lastBet}${callers ? `, and 1 player calls $${lastBet} (Trail = $${trail})` : ''}. What is your EXACT Pot-Sized Max Raise total?`,
      options,
      correct: `$${exact}`,
      formula: `Max Raise = 3 × Last Bet + Trail + Pot = 3 × $${lastBet} + $${trail} + $${pot} = $${exact}`,
      cards: null,
    };
  }

  if (chosen === 'PotOdds') {
    const pot = (Math.floor(rng() * 10) + 4) * 10; // 40..130
    const betFrac = [0.25, 0.33, 0.5, 0.75, 1.0, 1.5][Math.floor(rng() * 6)];
    const bet = Math.round(pot * betFrac);
    const exact = Math.round((bet / (pot + 2 * bet)) * 100);
    const distractors = new Set([exact]);
    while (distractors.size < 4) {
      const cand = Math.max(8, Math.min(48, exact + (Math.floor(rng() * 5) - 2) * 4 + (rng() > 0.5 ? 2 : -2)));
      distractors.add(cand);
    }
    const options = [...distractors].sort((a, b) => a - b).map((v) => `${v}%`);
    return {
      category: 'Pot Odds Equity',
      leakCategory: 'Pot Odds & MDF',
      prompt: `Pot is $${pot}. Villain bets $${bet}. What minimum equity % do you need to make a break-even call?`,
      options,
      correct: `${exact}%`,
      formula: `Break-Even Equity = Call / (Pot + Bet + Call) = ${bet} / (${pot} + ${bet} + ${bet}) = ${exact}%`,
      cards: null,
    };
  }

  if (chosen === 'MDF') {
    const pot = (Math.floor(rng() * 8) + 4) * 10;
    const bet = [Math.round(pot * 0.33), Math.round(pot * 0.5), Math.round(pot * 0.75), pot, Math.round(pot * 1.5)][
      Math.floor(rng() * 5)
    ];
    const exact = Math.round((pot / (pot + bet)) * 100);
    const distractors = new Set([exact]);
    while (distractors.size < 4) {
      const cand = Math.max(20, Math.min(85, exact + (Math.floor(rng() * 5) - 2) * 5));
      distractors.add(cand);
    }
    const options = [...distractors].sort((a, b) => a - b).map((v) => `${v}%`);
    return {
      category: 'Minimum Defense Frequency',
      leakCategory: 'Pot Odds & MDF',
      prompt: `Pot is $${pot}. Villain bets $${bet}. What is your Minimum Defense Frequency (MDF) to prevent Villain from auto-profiting with bluffs?`,
      options,
      correct: `${exact}%`,
      formula: `MDF = Pot / (Pot + Bet) = ${pot} / (${pot} + ${bet}) = ${exact}%`,
      cards: null,
    };
  }

  // Outs & Rule of 2/4
  const scenarios = [
    {
      name: 'Flush Draw on Flop',
      hole: ['As', 'Qs'],
      board: ['Ks', '7s', '2d'],
      outs: 9,
      street: 'Flop (2 cards to come)',
      exact: 36,
      formula: '9 flush outs × 4 (Rule of 4 on Flop) ≈ 36%',
    },
    {
      name: 'Open-Ended Straight Draw on Turn',
      hole: ['Jh', 'Th'],
      board: ['9c', '8d', '2s', 'Kc'],
      outs: 8,
      street: 'Turn (1 card to come)',
      exact: 16,
      formula: '8 straight outs × 2 (Rule of 2 on Turn) ≈ 16%',
    },
    {
      name: 'Combo Draw (Flush + OESD) on Flop',
      hole: ['Jd', 'Td'],
      board: ['9d', '8d', '2c'],
      outs: 15,
      street: 'Flop (2 cards to come)',
      exact: 54,
      formula: '15 clean outs (~54% actual equity with 2 cards to come)',
    },
    {
      name: 'Gutshot Straight Draw on Flop',
      hole: ['Ah', 'Kh'],
      board: ['Qc', 'Td', '4s'],
      outs: 4,
      street: 'Flop (2 cards to come)',
      exact: 16,
      formula: '4 Jack outs × 4 (Rule of 4 on Flop) ≈ 16%',
    },
    {
      name: 'Flush Draw on Turn',
      hole: ['Ac', '9c'],
      board: ['Kc', '6c', '3h', '2d'],
      outs: 9,
      street: 'Turn (1 card to come)',
      exact: 18,
      formula: '9 flush outs × 2 (Rule of 2 on Turn) ≈ 18%',
    },
  ];
  const pick = scenarios[Math.floor(rng() * scenarios.length)];
  const distractors = new Set([pick.exact]);
  while (distractors.size < 4) {
    const cand = Math.max(8, Math.min(68, pick.exact + (Math.floor(rng() * 5) - 2) * 6));
    distractors.add(cand);
  }
  const options = [...distractors].sort((a, b) => a - b).map((v) => `${v}%`);
  return {
    category: 'Outs & Rule of 2/4',
    leakCategory: 'Pot Odds & MDF',
    prompt: `${pick.name} on the ${pick.street}. Using the Rule of 2 & 4, what is your approximate equity to hit?`,
    options,
    correct: `${pick.exact}%`,
    formula: pick.formula,
    cards: { hole: pick.hole.map(parseCard), board: pick.board.map(parseCard) },
  };
}

const BLOCKER_SCENARIOS = [
  {
    variant: 'NLH',
    street: 'River',
    heroHole: ['As', 'Kc'],
    board: ['Qs', '9s', '4s', '2d', '7h'],
    line: 'Villain (BTN) checks flop, calls turn, and overbets 125% pot on the river.',
    puzzleType: 'action',
    prompt: 'You hold A♠ K♣ on a 3-spade board. Based on card removal, what is the highest-EV play?',
    options: ['Bluff-Raise Jam', 'Bluff-Catch (Call)', 'Fold', 'Min-Click'],
    optimal: 'Bluff-Raise Jam',
    blocked: ['All Nut Flushes (A♠ x♠)'],
    unblocked: ['Missed heart/diamond draws', 'K♠/J♠ second flushes'],
    reason: 'Holding the A♠ removes every single Nut Flush combo from Villain’s range, making A♠ K♣ the premier river bluff-raise candidate.',
  },
  {
    variant: 'NLH',
    street: 'River',
    heroHole: ['Kd', 'Qc'],
    board: ['Qh', 'Jh', '8c', '3d', '2h'],
    line: 'Villain (CO) barrels Flop 66%, Turn 75%, and Jams River.',
    puzzleType: 'action',
    prompt: 'You hold Top Pair (K♦ Q♣) with no heart. How does card removal affect your decision?',
    options: ['Bluff-Catch (Call)', 'Fold', 'Bluff-Raise', 'Value-Bet'],
    optimal: 'Fold',
    blocked: ['K♦/Q♣ missed broadway bluffs'],
    unblocked: ['All Nut & High Flushes (A♥x♥, K♥x♥)'],
    reason: 'You unblock all of Villain’s value flushes while blocking missed KQ/KT/QJ bluffs—this is a textbook river fold.',
  },
  {
    variant: 'PLO',
    street: 'River',
    heroHole: ['Ah', 'Kh', 'Qd', 'Jc'],
    board: ['Th', '9h', '4h', '4c', '2s'],
    line: 'Villain (BB) leads 75% pot on the river after checking turn.',
    puzzleType: 'blocker',
    prompt: 'Which critical nut combos does your PLO hand (A♥ K♥ Q♦ J♣) block?',
    options: [
      'Nut Flush (A♥x♥) & Second Nut Flush (K♥x♥)',
      'Full Houses (TT, 99, 44)',
      'Only Straight Draws',
      'None of Villain’s Value Range',
    ],
    optimal: 'Nut Flush (A♥x♥) & Second Nut Flush (K♥x♥)',
    blocked: ['A♥x♥ Nut Flushes', 'K♥x♥ Second Flushes'],
    unblocked: ['TT / 99 / T4 Full Houses'],
    reason: 'In PLO, holding both A♥ and K♥ locks up the top two flush ranks, severely capping Villain’s flush value range (though Full Houses remain unblocked).',
  },
  {
    variant: 'NLH',
    street: 'River',
    heroHole: ['Ah', 'Jd'],
    board: ['Ac', 'Tc', '6s', '3d', '2c'],
    line: 'Villain (SB) checks turn and fires 80% pot on the club river.',
    puzzleType: 'action',
    prompt: 'You hold A♥ J♦ (Top Pair, no club). What is the optimal play?',
    options: ['Bluff-Catch (Call)', 'Fold', 'Bluff-Raise', 'Value-Raise'],
    optimal: 'Bluff-Catch (Call)',
    blocked: ['Two Pair combos (AT, A6)'],
    unblocked: ['Missed QJ/KJ/98 straight draws'],
    reason: 'You block Villain’s Ace-high value hands while unblocking missed straight draws; calling beats Villain’s river bluffs.',
  },
  {
    variant: 'PLO',
    street: 'River',
    heroHole: ['As', 'Ks', 'Jd', 'Tc'],
    board: ['Qh', '9d', '8c', '3s', '2h'],
    line: 'Villain checks to you on the river in a 3-bet pot.',
    puzzleType: 'action',
    prompt: 'You hold A♠ K♠ J♦ T♣ (Nut Straight with J-T). What is the optimal play?',
    options: ['Value-Bet 75% Pot', 'Check Back', 'Bluff-Raise', 'Fold'],
    optimal: 'Value-Bet 75% Pot',
    blocked: ['Other JT Nut Straights'],
    unblocked: ['Sets (QQ, 99, 88) & Two Pairs'],
    reason: 'You hold the Nut Straight (JT) while unblocking all sets and two-pair hands that will station a 75% pot value bet.',
  },
];

/* ============================================================================
   6. SHARED UI COMPONENTS: PLAYING CARD & SVG CHARTS
   ============================================================================ */

function PlayingCard({ card, fourColor = true, size = 'md', faceDown = false }) {
  const sizeClasses = {
    xs: 'w-8 h-11 text-xs rounded',
    sm: 'w-11 h-16 text-sm rounded-md',
    md: 'w-14 h-20 sm:w-16 sm:h-24 text-base sm:text-lg rounded-lg',
    lg: 'w-16 h-24 sm:w-20 sm:h-28 text-lg sm:text-xl rounded-xl',
  }[size];

  if (faceDown || !card) {
    return (
      <div
        className={`${sizeClasses} bg-gradient-to-br from-slate-800 via-emerald-950 to-slate-900 border border-emerald-500/40 shadow-lg flex items-center justify-center select-none relative overflow-hidden`}
      >
        <div className="w-4/5 h-4/5 rounded border border-emerald-400/20 bg-[radial-gradient(#10b981_1px,transparent_1px)] [background-size:6px_6px] opacity-40" />
      </div>
    );
  }

  const colorClass = fourColor
    ? {
        s: 'text-slate-100',
        h: 'text-rose-500',
        d: 'text-sky-400',
        c: 'text-emerald-400',
      }[card.suit]
    : {
        s: 'text-slate-100',
        h: 'text-rose-500',
        d: 'text-rose-500',
        c: 'text-slate-100',
      }[card.suit];

  const borderTint = fourColor
    ? {
        s: 'border-slate-600/80',
        h: 'border-rose-500/40',
        d: 'border-sky-400/40',
        c: 'border-emerald-400/40',
      }[card.suit]
    : 'border-slate-600/80';

  const sym = SUIT_SYMBOLS[card.suit];

  return (
    <div
      className={`${sizeClasses} bg-gradient-to-b from-slate-900 to-[#0B1120] border ${borderTint} shadow-[0_6px_16px_rgba(0,0,0,0.55)] flex flex-col justify-between p-1.5 select-none transition-transform duration-150 hover:-translate-y-0.5`}
    >
      <div className={`font-mono font-bold leading-none flex items-center justify-between ${colorClass}`}>
        <span>{card.rank}</span>
        <span className="text-[0.8em]">{sym}</span>
      </div>
      <div className={`text-center leading-none text-[1.45em] ${colorClass} drop-shadow-sm`}>
        {sym}
      </div>
      <div className={`font-mono font-bold leading-none text-right text-[0.7em] opacity-75 ${colorClass}`}>
        {card.rank}
      </div>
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
  const cx = 150;
  const cy = 140;
  const maxR = 95;

  const getPoint = (idx, pct) => {
    const angle = (Math.PI * 2 * idx) / axes.length - Math.PI / 2;
    const r = (pct / 100) * maxR;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  };

  const dataPoints = axes.map((a, i) => getPoint(i, Math.max(12, skills[a.key] || 50)));
  const polygonStr = dataPoints.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

  return (
    <svg viewBox="0 0 300 280" className="w-full max-w-[300px] mx-auto overflow-visible">
      {[25, 50, 75, 100].map((lvl) => {
        const pts = axes.map((_, i) => getPoint(i, lvl).join(',')).join(' ');
        return (
          <polygon
            key={lvl}
            points={pts}
            fill="none"
            stroke="#1E293B"
            strokeWidth="1"
          />
        );
      })}
      {axes.map((a, i) => {
        const [x2, y2] = getPoint(i, 100);
        const [lx, ly] = getPoint(i, 120);
        return (
          <g key={a.key}>
            <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="#1E293B" strokeWidth="1" />
            <text
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-slate-400 text-[10px] font-medium"
            >
              {a.label}
            </text>
          </g>
        );
      })}
      <polygon
        points={polygonStr}
        fill="rgba(16, 185, 129, 0.22)"
        stroke="#10B981"
        strokeWidth="2"
      />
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
  const w = 360;
  const h = 110;

  const pts = data.map((d, i) => {
    const x = (i / Math.max(1, data.length - 1)) * (w - 20) + 10;
    const y = h - 15 - ((d.elo - minElo) / range) * (h - 30);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-28">
      <defs>
        <linearGradient id="eloFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#10B981" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <polygon
        points={`10,${h - 15} ${pts.join(' ')} ${w - 10},${h - 15}`}
        fill="url(#eloFill)"
      />
      <polyline
        fill="none"
        stroke="#10B981"
        strokeWidth="2.2"
        strokeLinejoin="round"
        strokeLinecap="round"
        points={pts.join(' ')}
      />
      {pts.length > 0 && (() => {
        const [lx, ly] = pts[pts.length - 1].split(',');
        return <circle cx={lx} cy={ly} r="4" fill="#F59E0B" stroke="#090D16" strokeWidth="1.5" />;
      })()}
    </svg>
  );
}

/* ============================================================================
   7. MODE 1: PREFLOP RANGE DOJO (NLH 13x13 MATRIX + PLO 4-CARD DRILL)
   ============================================================================ */

function PreflopDojo({ variant, fourColor, onRecordDecision }) {
  const [subMode, setSubMode] = useState('drill'); // 'matrix' | 'drill'
  const [position, setPosition] = useState('CO');
  const [scenario, setScenario] = useState('RFI');
  const [stackDepth, setStackDepth] = useState('100bb');
  const [hoveredCell, setHoveredCell] = useState(null);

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
      const evLoss = isCorrect ? 0 : choice === 'Fold' || optimal === 'Fold' ? 0.85 : 1.35;
      if (isCorrect) soundEngine.playCorrect();
      else soundEngine.playError();

      const reason = variant === 'PLO' ? drillHand.analysis.reason : drillHand.gto.reason;
      setDrillResult({ choice, optimal, isCorrect, evLoss, reason });
      onRecordDecision({
        skillKey: variant === 'PLO' ? 'plo' : 'preflop',
        evLoss,
        leakCategory: variant === 'PLO' ? 'PLO Hand Selection' : scenario === '3-Bet' ? 'SB vs BTN 3-Bet' : 'NLH Preflop RFI',
        mode: 'preflop',
      });
    },
    [drillHand, drillResult, variant, scenario, onRecordDecision]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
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

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {variant === 'NLH' && (
            <div className="flex bg-slate-900 p-1 rounded-lg border border-slate-800">
              {['drill', 'matrix'].map((m) => (
                <button
                  key={m}
                  onClick={() => setSubMode(m)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                    subMode === m ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {m === 'drill' ? 'Rapid-Fire Drill' : '13×13 Study Matrix'}
                </button>
              ))}
            </div>
          )}

          {variant === 'NLH' && (
            <>
              <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
                {NLH_SCENARIOS.map((s) => (
                  <button
                    key={s}
                    onClick={() => setScenario(s)}
                    className={`px-2.5 py-1 rounded text-xs font-medium transition ${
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
                    onClick={() => setStackDepth(sd)}
                    className={`px-2 py-1 rounded text-xs font-mono transition ${
                      stackDepth === sd ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {sd}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {variant === 'NLH' && subMode === 'matrix' && (
          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
            {POSITIONS.map((p) => (
              <button
                key={p}
                onClick={() => setPosition(p)}
                className={`px-2.5 py-1 rounded text-xs font-mono font-bold transition ${
                  position === p ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* NLH 13x13 Study Matrix */}
      {variant === 'NLH' && subMode === 'matrix' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-[#111827] border border-slate-800 rounded-xl p-3 overflow-x-auto">
            <div className="grid grid-cols-13 gap-0.5 min-w-[460px]" style={{ gridTemplateColumns: 'repeat(13, minmax(0, 1fr))' }}>
              {RANK_DESC.map((_, r) =>
                RANK_DESC.map((__, c) => {
                  const code = getNLHHandCode(r, c);
                  const gto = getNLHGTOAction(r, c, position, scenario, stackDepth);
                  const bg =
                    gto.primary === 'Raise' || gto.primary === '3-Bet'
                      ? 'bg-emerald-500/80 text-slate-950 hover:bg-emerald-400'
                      : gto.primary === 'Call'
                      ? 'bg-amber-500/75 text-slate-950 hover:bg-amber-400'
                      : 'bg-slate-800/80 text-slate-400 hover:bg-slate-700';
                  return (
                    <button
                      key={`${r}-${c}`}
                      onMouseEnter={() => setHoveredCell({ code, gto })}
                      onClick={() => setHoveredCell({ code, gto })}
                      className={`aspect-square rounded-[3px] text-[10px] sm:text-xs font-mono font-bold flex items-center justify-center transition ${bg}`}
                    >
                      {code}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="bg-[#111827] border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
            <div>
              <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold mb-1">
                GTO Range Inspector
              </div>
              <div className="text-lg font-bold text-white mb-4">
                {position} • {scenario} • <span className="text-amber-400 font-mono">{stackDepth}</span>
              </div>

              {hoveredCell ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between bg-slate-900 p-3 rounded-lg border border-slate-800">
                    <span className="text-2xl font-mono font-bold text-white">{hoveredCell.code}</span>
                    <span
                      className={`px-2.5 py-1 rounded text-xs font-bold uppercase ${
                        hoveredCell.gto.primary === 'Fold'
                          ? 'bg-slate-700 text-slate-300'
                          : hoveredCell.gto.primary === 'Call'
                          ? 'bg-amber-500/20 text-amber-400'
                          : 'bg-emerald-500/20 text-emerald-400'
                      }`}
                    >
                      {hoveredCell.gto.primary}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {Object.entries(hoveredCell.gto.freqs).map(([act, pct]) => (
                      <div key={act}>
                        <div className="flex justify-between text-xs font-mono mb-1">
                          <span className="text-slate-300">{act}</span>
                          <span className="text-slate-400">{pct}%</span>
                        </div>
                        <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${
                              act === 'Fold' ? 'bg-slate-500' : act === 'Call' ? 'bg-amber-400' : 'bg-emerald-400'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed bg-slate-900/70 p-3 rounded-lg border border-slate-800">
                    {hoveredCell.gto.reason}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-slate-400">
                  Hover or tap any of the 169 combos in the matrix to inspect exact GTO frequencies and strategic rationale.
                </p>
              )}
            </div>

            <div className="flex items-center gap-3 text-xs pt-4 border-t border-slate-800 mt-4">
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-emerald-500" /> Raise / 3-Bet</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-amber-500" /> Call</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-slate-700" /> Fold</span>
            </div>
          </div>
        </div>
      ) : (
        /* Felt Drill View (NLH & PLO) */
        drillHand && (
          <div className="bg-[radial-gradient(ellipse_at_center,#064E3B_0%,#022C22_100%)] border-2 border-emerald-800/60 rounded-2xl p-5 sm:p-8 shadow-2xl relative overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-slate-950/70 border border-emerald-500/40 text-emerald-300 font-mono text-xs font-bold">
                  6-MAX • {variant}
                </span>
                <span className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold">
                  HERO: {drillHand.pos}
                </span>
                {variant === 'NLH' && (
                  <span className="px-3 py-1 rounded-full bg-slate-950/70 border border-slate-700 text-slate-300 font-mono text-xs">
                    {scenario} • {stackDepth}
                  </span>
                )}
              </div>
              <span className="text-xs text-emerald-200/70 font-mono hidden sm:inline">
                Hotkeys: [1-{actionOptions.length}] Act • [Space] Next
              </span>
            </div>

            {/* Cards */}
            <div className="flex justify-center gap-2 sm:gap-3 my-6">
              {drillHand.cards.map((c) => (
                <PlayingCard key={c.id} card={c} fourColor={fourColor} size="lg" />
              ))}
            </div>

            {/* PLO Structure Badges (shown after answer or as hints) */}
            {variant === 'PLO' && drillResult && (
              <div className="flex flex-wrap justify-center gap-2 mb-5">
                <span className="px-2.5 py-1 rounded-md bg-slate-950/80 border border-slate-700 text-xs font-mono text-amber-400 font-bold">
                  Structure Score: {drillHand.analysis.score}/100
                </span>
                {drillHand.analysis.badges.map((b, i) => (
                  <span
                    key={i}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold border ${
                      b.tone === 'emerald'
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                        : b.tone === 'gold'
                        ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                        : b.tone === 'rose'
                        ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                        : 'bg-sky-500/20 border-sky-500/40 text-sky-300'
                    }`}
                  >
                    {b.label}
                  </span>
                ))}
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap justify-center gap-3 mt-6">
              {actionOptions.map((act, idx) => {
                const isSelected = drillResult?.choice === act;
                const isOptimal = drillResult?.optimal === act;
                let style = 'bg-slate-950/80 hover:bg-slate-900 border-slate-700 text-white';
                if (drillResult) {
                  if (isOptimal) style = 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold';
                  else if (isSelected && !drillResult.isCorrect) style = 'bg-rose-500/80 text-white border-rose-400';
                  else style = 'bg-slate-950/40 text-slate-500 border-slate-800';
                }
                return (
                  <button
                    key={act}
                    disabled={!!drillResult}
                    onClick={() => handleAnswer(act)}
                    className={`px-6 py-3 rounded-xl border font-semibold text-sm transition flex items-center gap-2 min-w-[120px] justify-center ${style}`}
                  >
                    <span className="text-[11px] font-mono opacity-60">[{idx + 1}]</span>
                    {act}
                  </button>
                );
              })}
            </div>

            {/* Coach's Breakdown */}
            {drillResult && (
              <div className="mt-6 bg-slate-950/85 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-sm font-bold ${
                        drillResult.isCorrect ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {drillResult.isCorrect ? 'OPTIMAL PLAY' : `LEAK DETECTED (Best: ${drillResult.optimal})`}
                    </span>
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-400">
                      EV Delta: -{drillResult.evLoss.toFixed(2)}bb
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300">{drillResult.reason}</p>
                </div>
                <button
                  onClick={dealNewDrill}
                  className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center gap-1.5 shrink-0 transition"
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

function PostflopLab({ variant, fourColor, onRecordDecision }) {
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
      if (isCorrect) soundEngine.playCorrect();
      else soundEngine.playError();

      setResult({ action, isCorrect, evLoss });
      onRecordDecision({
        skillKey: 'postflop',
        evLoss,
        leakCategory: spot.leakCategory,
        mode: 'postflop',
      });
    },
    [result, spot, onRecordDecision]
  );

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT') return;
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

  return (
    <div className="bg-[radial-gradient(ellipse_at_center,#064E3B_0%,#022C22_100%)] border-2 border-emerald-800/60 rounded-2xl p-5 sm:p-7 shadow-2xl space-y-6">
      {/* Top Info Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1 rounded-full bg-slate-950/75 border border-emerald-500/40 text-emerald-300 font-mono text-xs font-bold">
            {spot.street.toUpperCase()} • {spot.variant}
          </span>
          <span className="px-3 py-1 rounded-full bg-slate-950/75 border border-slate-700 text-slate-200 font-mono text-xs">
            {spot.heroPos} vs {spot.villainPos}
          </span>
          <span className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold">
            POT: {spot.pot}bb • SPR: {spot.spr}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {spot.textures.map((t) => (
            <span key={t} className="px-2 py-0.5 rounded bg-slate-950/70 border border-emerald-500/30 text-[11px] font-semibold text-emerald-200">
              {t}
            </span>
          ))}
        </div>
      </div>

      {/* Board */}
      <div className="text-center space-y-2">
        <div className="text-xs uppercase tracking-widest text-emerald-200/70 font-semibold">Community Board</div>
        <div className="flex justify-center gap-2 sm:gap-3">
          {spot.board.map((c) => (
            <PlayingCard key={c.id} card={c} fourColor={fourColor} size="md" />
          ))}
        </div>
      </div>

      {/* Hero Hand */}
      <div className="text-center space-y-2">
        <div className="text-xs uppercase tracking-widest text-emerald-200/70 font-semibold">
          Your Hand ({spot.handLabel})
        </div>
        <div className="flex justify-center gap-2 sm:gap-3">
          {spot.heroHole.map((c) => (
            <PlayingCard key={c.id} card={c} fourColor={fourColor} size="md" />
          ))}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto">
        {spot.actions.map((act, i) => {
          const isOpt = result && act === spot.optimal;
          const isPicked = result && act === result.action;
          let cls = 'bg-slate-950/80 hover:bg-slate-900 border-slate-700 text-white';
          if (result) {
            if (isOpt) cls = 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold';
            else if (isPicked) cls = 'bg-rose-500/80 text-white border-rose-400';
            else cls = 'bg-slate-950/40 text-slate-500 border-slate-800';
          }
          return (
            <button
              key={act}
              disabled={!!result}
              onClick={() => handleAction(act)}
              className={`py-3 px-3 rounded-xl border text-sm font-semibold transition flex items-center justify-center gap-1.5 ${cls}`}
            >
              <span className="font-mono text-[11px] opacity-60">[{i + 1}]</span>
              {act}
            </button>
          );
        })}
      </div>

      {/* Coach's Breakdown */}
      {result && (
        <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className={`font-bold text-sm ${result.isCorrect ? 'text-emerald-400' : 'text-rose-400'}`}>
                {result.isCorrect ? 'OPTIMAL SIZING' : `SUBOPTIMAL (Best: ${spot.optimal})`}
              </span>
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-400">
                EV Loss: -{result.evLoss.toFixed(2)}bb
              </span>
            </div>
            <div className="flex gap-2 text-xs font-mono">
              <span className="text-slate-400">Range Adv: <strong className="text-emerald-400">{spot.rangeAdv}</strong></span>
              <span className="text-slate-400">Nut Adv: <strong className="text-amber-400">{spot.nutAdv}</strong></span>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{spot.reason}</p>
          <div className="flex justify-end">
            <button
              onClick={nextSpot}
              className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center gap-1.5 transition"
            >
              Next Spot <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   9. MODE 3: ODDS, OUTS & POT-LIMIT MATH BLITZ (60s TIMED ARCADE)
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
      const isCorrect = opt === question.correct;
      if (isCorrect) {
        soundEngine.playCorrect();
        setScore((s) => s + 100 * multiplier);
        setStreak((st) => st + 1);
        onRecordDecision({ skillKey: 'math', evLoss: 0, leakCategory: question.leakCategory, mode: 'math' });
        setQuestion(generateMathQuestion(category));
      } else {
        soundEngine.playError();
        setStreak(0);
        setFeedback({ picked: opt, correct: question.correct, formula: question.formula });
        onRecordDecision({ skillKey: 'math', evLoss: 0.9, leakCategory: question.leakCategory, mode: 'math' });
      }
    },
    [active, feedback, question, multiplier, category, onRecordDecision]
  );

  const continueAfterMiss = useCallback(() => {
    setFeedback(null);
    setQuestion(generateMathQuestion(category));
  }, [category]);

  useEffect(() => {
    const onKey = (e) => {
      if (!active) return;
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
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'Mixed', label: 'Mixed Blitz' },
            { id: 'PLOPot', label: 'PLO Pot Math' },
            { id: 'PotOdds', label: 'Pot Odds' },
            { id: 'MDF', label: 'MDF' },
            { id: 'Outs', label: 'Outs (2 & 4)' },
          ].map((c) => (
            <button
              key={c.id}
              disabled={active}
              onClick={() => setCategory(c.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                category === c.id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-900 text-slate-400 hover:text-white disabled:opacity-50'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4 font-mono text-sm">
          <span className="text-slate-400">BEST: <strong className="text-amber-400">{Math.max(highScore, score)}</strong></span>
          <span className="text-slate-400">SCORE: <strong className="text-emerald-400">{score}</strong></span>
          <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 text-xs font-bold">{multiplier}x</span>
          <span className={`px-3 py-1 rounded-lg font-bold ${timeLeft <= 10 && active ? 'bg-rose-500/20 text-rose-400 animate-pulse' : 'bg-slate-900 text-white'}`}>
            {timeLeft}s
          </span>
        </div>
      </div>

      {!active ? (
        <div className="bg-[#111827] border border-slate-800 rounded-2xl p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
            <Calculator className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white">60-Second Poker Math Blitz</h2>
            <p className="text-sm text-slate-400 mt-1 max-w-md mx-auto">
              Drill exact PLO Pot-Sized Max Bets (<code className="text-emerald-400">3×Bet + Trail + Pot</code>), Pot Odds, MDF, and Rule of 2 & 4 under pressure.
            </p>
          </div>
          {timeLeft === 0 && (
            <div className="inline-block bg-slate-900 border border-amber-500/40 rounded-xl px-6 py-3">
              <div className="text-xs text-slate-400 uppercase">Final Score</div>
              <div className="text-3xl font-mono font-bold text-amber-400">{score}</div>
            </div>
          )}
          <div>
            <button
              onClick={startBlitz}
              className="px-8 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-base inline-flex items-center gap-2 transition shadow-lg shadow-emerald-500/20"
            >
              <Play className="w-5 h-5 fill-current" /> {timeLeft === 0 ? 'Play Again' : 'Start 60s Blitz'}
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-1 rounded bg-emerald-500/15 text-emerald-400 font-mono text-xs font-bold">
              {question.category}
            </span>
            <span className="text-xs font-mono text-slate-400">Streak: {streak} 🔥</span>
          </div>

          {question.cards && (
            <div className="flex flex-wrap items-center justify-center gap-6 bg-slate-900/70 p-4 rounded-xl border border-slate-800">
              <div className="flex gap-1.5">
                {question.cards.hole.map((c) => (
                  <PlayingCard key={c.id} card={c} fourColor={fourColor} size="sm" />
                ))}
              </div>
              <div className="h-10 w-px bg-slate-700" />
              <div className="flex gap-1.5">
                {question.cards.board.map((c) => (
                  <PlayingCard key={c.id} card={c} fourColor={fourColor} size="sm" />
                ))}
              </div>
            </div>
          )}

          <p className="text-lg sm:text-xl font-semibold text-white text-center leading-snug">
            {question.prompt}
          </p>

          <div className="grid grid-cols-2 gap-3 max-w-lg mx-auto">
            {question.options.map((opt, idx) => {
              let cls = 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-white';
              if (feedback) {
                if (opt === feedback.correct) cls = 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold';
                else if (opt === feedback.picked) cls = 'bg-rose-500/80 text-white border-rose-400';
                else cls = 'bg-slate-900/40 text-slate-500 border-slate-800';
              }
              return (
                <button
                  key={opt}
                  disabled={!!feedback}
                  onClick={() => handleOption(opt)}
                  className={`py-4 px-4 rounded-xl border font-mono text-lg font-bold transition flex items-center justify-center gap-2 ${cls}`}
                >
                  <span className="text-xs opacity-50">[{idx + 1}]</span>
                  {opt}
                </button>
              );
            })}
          </div>

          {feedback && (
            <div className="bg-rose-950/40 border border-rose-500/40 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-xs sm:text-sm text-rose-200 font-mono">
                <strong>Formula:</strong> {feedback.formula}
              </div>
              <button
                onClick={continueAfterMiss}
                className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs shrink-0"
              >
                Continue [Space]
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

function BlockerDetective({ fourColor, onRecordDecision }) {
  const [idx, setIdx] = useState(0);
  const [result, setResult] = useState(null);

  const scenario = BLOCKER_SCENARIOS[idx % BLOCKER_SCENARIOS.length];

  const handleSelect = useCallback(
    (opt) => {
      if (result) return;
      const isCorrect = opt === scenario.optimal;
      const evLoss = isCorrect ? 0 : 1.45;
      if (isCorrect) soundEngine.playCorrect();
      else soundEngine.playError();
      setResult({ opt, isCorrect, evLoss });
      onRecordDecision({
        skillKey: 'blockers',
        evLoss,
        leakCategory: 'River Bluff-Catching',
        mode: 'blockers',
      });
    },
    [result, scenario, onRecordDecision]
  );

  const nextPuzzle = useCallback(() => {
    soundEngine.playCard();
    setIdx((i) => (i + 1) % BLOCKER_SCENARIOS.length);
    setResult(null);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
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
    <div className="bg-[radial-gradient(ellipse_at_center,#064E3B_0%,#022C22_100%)] border-2 border-emerald-800/60 rounded-2xl p-5 sm:p-7 shadow-2xl space-y-6">
      <div className="flex items-center justify-between">
        <span className="px-3 py-1 rounded-full bg-slate-950/75 border border-emerald-500/40 text-emerald-300 font-mono text-xs font-bold">
          {scenario.variant} • {scenario.street.toUpperCase()} BLOCKER PUZZLE #{(idx % BLOCKER_SCENARIOS.length) + 1}
        </span>
        <span className="text-xs font-mono text-emerald-200/70">Card Removal Analysis</span>
      </div>

      <div className="bg-slate-950/60 border border-emerald-900/60 rounded-xl p-3.5 text-sm text-emerald-100 text-center">
        {scenario.line}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
        <div className="text-center space-y-2">
          <div className="text-xs uppercase tracking-wider text-emerald-200/70 font-semibold">Board Runout</div>
          <div className="flex justify-center gap-1.5 sm:gap-2">
            {scenario.board.map((s) => (
              <PlayingCard key={s} card={parseCard(s)} fourColor={fourColor} size="sm" />
            ))}
          </div>
        </div>
        <div className="text-center space-y-2">
          <div className="text-xs uppercase tracking-wider text-emerald-200/70 font-semibold">Hero Hole Cards</div>
          <div className="flex justify-center gap-1.5 sm:gap-2">
            {scenario.heroHole.map((s) => (
              <PlayingCard key={s} card={parseCard(s)} fourColor={fourColor} size="sm" />
            ))}
          </div>
        </div>
      </div>

      <p className="text-base sm:text-lg font-semibold text-white text-center">{scenario.prompt}</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl mx-auto">
        {scenario.options.map((opt, i) => {
          let cls = 'bg-slate-950/80 hover:bg-slate-900 border-slate-700 text-white';
          if (result) {
            if (opt === scenario.optimal) cls = 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold';
            else if (opt === result.opt) cls = 'bg-rose-500/80 text-white border-rose-400';
            else cls = 'bg-slate-950/40 text-slate-500 border-slate-800';
          }
          return (
            <button
              key={opt}
              disabled={!!result}
              onClick={() => handleSelect(opt)}
              className={`py-3 px-4 rounded-xl border text-sm font-semibold transition text-left flex items-center gap-2 ${cls}`}
            >
              <span className="font-mono text-xs opacity-60">[{i + 1}]</span>
              {opt}
            </button>
          );
        })}
      </div>

      {result && (
        <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="bg-emerald-950/40 border border-emerald-500/30 rounded-lg p-3">
              <div className="text-emerald-400 font-bold uppercase mb-1">Combos You Block</div>
              <ul className="list-disc list-inside text-slate-200 space-y-0.5">
                {scenario.blocked.map((b) => <li key={b}>{b}</li>)}
              </ul>
            </div>
            <div className="bg-amber-950/40 border border-amber-500/30 rounded-lg p-3">
              <div className="text-amber-400 font-bold uppercase mb-1">Combos Unblocked</div>
              <ul className="list-disc list-inside text-slate-200 space-y-0.5">
                {scenario.unblocked.map((u) => <li key={u}>{u}</li>)}
              </ul>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-slate-300">{scenario.reason}</p>
          <div className="flex justify-end">
            <button
              onClick={nextPuzzle}
              className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center gap-1.5"
            >
              Next Puzzle <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   11. MODE 5: HEADS-UP BOT ARENA ("THE GAUNTLET")
   ============================================================================ */

const BOT_PROFILES = {
  nit: { name: 'The Nit', vpip: '18%', agg: 'Low', foldRate: 0.55, bluffRate: 0.08, desc: 'Tight, value-heavy. Exploit by over-bluffing and folding to big raises.' },
  station: { name: 'Calling Station', vpip: '68%', agg: 'Passive', foldRate: 0.12, bluffRate: 0.1, desc: 'Rarely folds pairs or draws. Exploit by value-betting thinner and cutting bluffs.' },
  lag: { name: 'LAG Maniac', vpip: '58%', agg: 'Extreme', foldRate: 0.3, bluffRate: 0.42, desc: 'Relentless barrels and wide opens. Exploit by bluff-catching wider.' },
  gto: { name: 'GTO Solver-Lite', vpip: '42%', agg: 'Balanced', foldRate: 0.36, bluffRate: 0.24, desc: 'Equity-aware balanced frequencies across all streets.' },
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
    const heroHole = deck.slice(0, n);
    const botHole = deck.slice(n, n * 2);
    const fullBoard = deck.slice(n * 2, n * 2 + 5);

    setHand({
      variant,
      street: 0, // 0=Pre, 1=Flop, 2=Turn, 3=River, 4=Showdown
      heroHole,
      botHole,
      fullBoard,
      pot: 3, // SB 1bb + BB 2bb
      heroStack: 99,
      botStack: 98,
      toCall: 1,
      status: 'playing', // 'playing' | 'won' | 'lost' | 'tie'
      message: `Preflop: Blinds 1bb/2bb. ${bot.name} posts 2bb. Action on you.`,
      replay: [],
    });
  }, [variant, bot.name]);

  useEffect(() => {
    dealHand();
  }, [dealHand]);

  // Live Monte Carlo Equity HUD
  useEffect(() => {
    if (!hand || !showHud || hand.status !== 'playing') return;
    let cancelled = false;
    const visibleBoard =
      hand.street === 0 ? [] : hand.street === 1 ? hand.fullBoard.slice(0, 3) : hand.street === 2 ? hand.fullBoard.slice(0, 4) : hand.fullBoard;
    simulateEquityAsync(hand.variant, hand.heroHole, visibleBoard, 600).then((eq) => {
      if (!cancelled) setEquity(eq);
    });
    return () => {
      cancelled = true;
    };
  }, [hand?.street, hand?.heroHole, hand?.status, showHud]);

  const visibleBoard = useMemo(() => {
    if (!hand) return [];
    if (hand.street === 0) return [];
    if (hand.street === 1) return hand.fullBoard.slice(0, 3);
    if (hand.street === 2) return hand.fullBoard.slice(0, 4);
    return hand.fullBoard;
  }, [hand]);

  const maxBet = useMemo(() => {
    if (!hand) return 10;
    if (hand.variant === 'PLO') {
      return Math.min(hand.heroStack, calculateMaxPotBet(hand.pot, hand.toCall, 0, 0));
    }
    return hand.heroStack;
  }, [hand]);

  const act = (type) => {
    if (!hand || hand.status !== 'playing') return;
    const streetNames = ['Preflop', 'Flop', 'Turn', 'River'];
    const stName = streetNames[hand.street];
    const eqNow = equity ?? 50;

    if (type === 'fold') {
      soundEngine.playError();
      const evDelta = eqNow > 45 ? -1.8 : 0;
      const replay = [
        ...hand.replay,
        {
          street: stName,
          action: 'Fold',
          evDelta,
          advice: eqNow > 45 ? `You folded with ~${eqNow}% equity—too tight here.` : 'Disciplined fold.',
        },
      ];
      setHand({ ...hand, status: 'lost', message: `You folded. ${bot.name} wins ${hand.pot}bb.`, replay });
      onRecordArenaHand(-(100 - hand.heroStack));
      return;
    }

    soundEngine.playChip();
    let betSize = 0;
    let actionLabel = 'Check/Call';
    if (type === 'call') {
      betSize = Math.min(hand.heroStack, hand.toCall);
      actionLabel = hand.toCall > 0 ? `Call ${betSize}bb` : 'Check';
    } else if (type === 'half') {
      betSize = Math.min(maxBet, Math.max(2, Math.round(hand.pot * 0.5)));
      actionLabel = `Bet ${betSize}bb`;
    } else if (type === 'pot') {
      betSize = Math.min(maxBet, Math.max(3, Math.round(hand.pot)));
      actionLabel = `Pot ${betSize}bb`;
    }

    const evDelta =
      type === 'pot' && eqNow < 35
        ? -1.25
        : type === 'call' && eqNow > 72
        ? -0.65
        : 0;

    const advice =
      evDelta === 0
        ? 'Solid equity-aligned sizing.'
        : type === 'pot'
        ? `Over-sizing with ${eqNow}% equity risks bloating the pot behind.`
        : `Missed thin value with ${eqNow}% equity.`;

    const newReplay = [...hand.replay, { street: stName, action: actionLabel, evDelta, advice }];

    // Bot response
    const botEval = evaluateHand(hand.variant, hand.botHole, visibleBoard);
    const botStrength = visibleBoard.length === 0 ? Math.random() : botEval.category / 6;
    const botFolds = betSize > 0 && botStrength < 0.25 && Math.random() < bot.foldRate;

    if (botFolds) {
      soundEngine.playCorrect();
      const wonPot = hand.pot + betSize;
      setHand({
        ...hand,
        pot: wonPot,
        heroStack: hand.heroStack - betSize + wonPot,
        status: 'won',
        message: `${bot.name} folds to your ${betSize}bb bet! You win ${wonPot}bb.`,
        replay: newReplay,
      });
      onRecordArenaHand(wonPot - (100 - (hand.heroStack - betSize)));
      return;
    }

    const botCall = Math.min(hand.botStack, betSize);
    const nextPot = hand.pot + betSize + botCall;
    const nextHeroStack = hand.heroStack - betSize;
    const nextBotStack = hand.botStack - botCall;

    if (hand.street >= 3 || nextHeroStack <= 0 || nextBotStack <= 0) {
      // Showdown
      const hEval = evaluateHand(hand.variant, hand.heroHole, hand.fullBoard);
      const bEval = evaluateHand(hand.variant, hand.botHole, hand.fullBoard);
      let status = 'tie';
      let msg = `Split Pot! Both hold ${hEval.label}.`;
      let net = 0;
      if (hEval.score > bEval.score) {
        status = 'won';
        soundEngine.playCorrect();
        msg = `You WIN ${nextPot}bb! Your ${hEval.label} beats ${bot.name}'s ${bEval.label}.`;
        net = nextHeroStack + nextPot - 100;
      } else if (bEval.score > hEval.score) {
        status = 'lost';
        soundEngine.playError();
        msg = `${bot.name} wins ${nextPot}bb with ${bEval.label} vs your ${hEval.label}.`;
        net = nextHeroStack - 100;
      }
      setHand({
        ...hand,
        street: 4,
        pot: nextPot,
        heroStack: status === 'won' ? nextHeroStack + nextPot : status === 'tie' ? nextHeroStack + nextPot / 2 : nextHeroStack,
        botStack: nextBotStack,
        status,
        message: msg,
        replay: newReplay,
      });
      onRecordArenaHand(net);
      return;
    }

    // Advance street & optional bot lead
    const nextStreet = hand.street + 1;
    const botLeads = Math.random() < bot.bluffRate + (botStrength > 0.35 ? 0.35 : 0);
    const botLeadAmt = botLeads ? Math.min(nextBotStack, Math.max(2, Math.round(nextPot * 0.5))) : 0;

    setHand({
      ...hand,
      street: nextStreet,
      pot: nextPot + botLeadAmt,
      heroStack: nextHeroStack,
      botStack: nextBotStack - botLeadAmt,
      toCall: botLeadAmt,
      message: botLeadAmt > 0 ? `${bot.name} bets ${botLeadAmt}bb on the ${streetNames[nextStreet]}.` : `${bot.name} checks the ${streetNames[nextStreet]}. Action on you.`,
      replay: newReplay,
    });
  };

  if (!hand) return null;

  return (
    <div className="space-y-4">
      {/* Bot Selector & HUD Toggle */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(BOT_PROFILES).map(([k, p]) => (
            <button
              key={k}
              onClick={() => setBotKey(k)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                botKey === k ? 'bg-emerald-500 text-slate-950' : 'bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowHud((s) => !s)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition ${
              showHud ? 'bg-amber-500/15 border-amber-500/40 text-amber-300' : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            Equity HUD: {showHud ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* Felt Table */}
      <div className="bg-[radial-gradient(ellipse_at_center,#064E3B_0%,#022C22_100%)] border-2 border-emerald-800/60 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-6">
        {/* Villain Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950/60 border border-emerald-900/60 rounded-xl p-3">
          <div>
            <div className="text-sm font-bold text-white flex items-center gap-2">
              {bot.name}
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-emerald-400">
                VPIP {bot.vpip} • {bot.agg}
              </span>
            </div>
            <div className="text-xs text-slate-400 mt-0.5">{bot.desc}</div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex gap-1">
              {hand.botHole.map((c, i) => (
                <PlayingCard key={i} card={c} fourColor={fourColor} size="xs" faceDown={hand.status === 'playing' || hand.street < 4} />
              ))}
            </div>
            <div className="font-mono text-sm font-bold text-amber-400">{hand.botStack}bb</div>
          </div>
        </div>

        {/* Pot & Board */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-3 px-4 py-1.5 rounded-full bg-slate-950/80 border border-amber-500/40 font-mono text-sm">
            <span className="text-amber-400 font-bold">POT: {hand.pot}bb</span>
            {hand.variant === 'PLO' && (
              <span className="text-xs text-emerald-300 border-l border-slate-700 pl-3">
                Max Pot Bet: {maxBet}bb
              </span>
            )}
          </div>
          <div className="flex justify-center gap-2 min-h-[84px] items-center">
            {visibleBoard.length === 0 ? (
              <span className="text-xs font-mono text-emerald-200/50 uppercase tracking-widest">Preflop Action</span>
            ) : (
              visibleBoard.map((c) => <PlayingCard key={c.id} card={c} fourColor={fourColor} size="md" />)
            )}
          </div>
          <div className="text-sm font-medium text-emerald-100">{hand.message}</div>
        </div>

        {/* Hero Row */}
        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center gap-3">
            <div className="flex gap-2">
              {hand.heroHole.map((c) => (
                <PlayingCard key={c.id} card={c} fourColor={fourColor} size="md" />
              ))}
            </div>
          </div>
          <div className="flex items-center gap-4 font-mono text-xs">
            <span className="text-slate-300">STACK: <strong className="text-white">{hand.heroStack}bb</strong></span>
            {showHud && equity !== null && hand.status === 'playing' && (
              <span className="px-2.5 py-1 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold">
                Live Equity: {equity}%
              </span>
            )}
          </div>
        </div>

        {/* Controls */}
        {hand.status === 'playing' ? (
          <div className="flex flex-wrap justify-center gap-2.5">
            <button onClick={() => act('fold')} className="px-5 py-2.5 rounded-xl bg-rose-950/80 hover:bg-rose-900 border border-rose-500/40 text-rose-200 font-semibold text-sm">
              Fold
            </button>
            <button onClick={() => act('call')} className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-600 text-white font-semibold text-sm">
              {hand.toCall > 0 ? `Call ${hand.toCall}bb` : 'Check'}
            </button>
            <button onClick={() => act('half')} className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-sm">
              Bet 50% ({Math.min(maxBet, Math.max(2, Math.round(hand.pot * 0.5)))}bb)
            </button>
            <button onClick={() => act('pot')} className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm">
              Bet Pot ({Math.min(maxBet, Math.max(3, Math.round(hand.pot)))}bb)
            </button>
          </div>
        ) : (
          /* Post-Hand EV Leak Replay */
          <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Post-Hand EV Leak Replay
              </span>
              <button
                onClick={dealHand}
                className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
              >
                Deal Next Hand <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-1.5">
              {hand.replay.map((r, i) => (
                <div key={i} className="flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-900/80 px-3 py-2 rounded-lg border border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-slate-400 w-14">{r.street}</span>
                    <span className="font-semibold text-white">{r.action}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-slate-400">{r.advice}</span>
                    <span className={`font-mono font-bold ${r.evDelta === 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {r.evDelta === 0 ? '0.00bb' : `${r.evDelta.toFixed(2)}bb`}
                    </span>
                  </div>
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
   12. MODE 6: DAILY "SPOT OF THE DAY" (UTC-DATE SEEDED 5-HAND GAUNTLET)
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
    let evLoss = 0;
    let isOptimal = false;

    if (current.type === 'postflop') {
      evLoss = current.data.evLossMap[choice] ?? 1.2;
      isOptimal = choice === current.data.optimal;
    } else if (current.type === 'math') {
      isOptimal = choice === current.data.correct;
      evLoss = isOptimal ? 0 : 1.0;
    } else {
      isOptimal = choice === current.data.optimal;
      evLoss = isOptimal ? 0 : 1.5;
    }

    if (isOptimal) soundEngine.playCorrect();
    else soundEngine.playError();

    const nextResults = [...results, { evLoss, isOptimal }];
    setResults(nextResults);
    onRecordDecision({ skillKey: 'postflop', evLoss, leakCategory: 'NLH Preflop RFI', mode: 'daily' });

    if (nextResults.length === 5) {
      onCompleteDaily(today, nextResults);
    } else {
      setStep((s) => s + 1);
    }
  };

  const copyScorecard = () => {
    const squares = results.map((r) => (r.evLoss === 0 ? '🟩' : r.evLoss <= 0.8 ? '🟨' : '🟥')).join('');
    const totalLoss = results.reduce((a, b) => a + b.evLoss, 0).toFixed(2);
    const text = `FELT LABS Daily Gauntlet (${today})\n${squares}\nEV Loss: -${totalLoss}bb | Poker IQ: ${progress.pokerIQ} | Streak: ${progress.daily.streak}🔥`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-emerald-400" /> Daily Spot Gauntlet
          </h2>
          <p className="text-xs font-mono text-slate-400">UTC Seed: {today} • Same 5 hands for all players</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 font-mono text-xs font-bold flex items-center gap-1">
            <Flame className="w-3.5 h-3.5" /> Streak: {progress.daily.streak}
          </span>
        </div>
      </div>

      {/* Progress Dots */}
      <div className="flex gap-2">
        {[0, 1, 2, 3, 4].map((i) => {
          const r = results[i];
          const bg = !r
            ? i === step && !isFinished
              ? 'bg-emerald-500/40 border-emerald-400'
              : 'bg-slate-800 border-slate-700'
            : r.evLoss === 0
            ? 'bg-emerald-500 border-emerald-400'
            : r.evLoss <= 0.8
            ? 'bg-amber-500 border-amber-400'
            : 'bg-rose-500 border-rose-400';
          return <div key={i} className={`h-2.5 flex-1 rounded-full border ${bg}`} />;
        })}
      </div>

      {isFinished ? (
        <div className="text-center py-6 space-y-5">
          <div className="text-4xl tracking-widest">
            {results.map((r) => (r.evLoss === 0 ? '🟩' : r.evLoss <= 0.8 ? '🟨' : '🟥')).join(' ')}
          </div>
          <div>
            <div className="text-2xl font-bold text-white">Daily Gauntlet Complete!</div>
            <div className="text-sm font-mono text-slate-400 mt-1">
              Total EV Loss: <span className="text-amber-400">-{results.reduce((a, b) => a + b.evLoss, 0).toFixed(2)}bb</span> • Poker IQ: <span className="text-emerald-400">{progress.pokerIQ}</span>
            </div>
          </div>
          <button
            onClick={copyScorecard}
            className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm inline-flex items-center gap-2 transition"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied Scorecard!' : 'Copy Shareable Scorecard'}
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="text-xs font-mono text-emerald-400 uppercase">
            Hand {step + 1} of 5 • {current.type === 'postflop' ? `${current.data.variant} Postflop` : current.type === 'math' ? current.data.category : 'Blocker Detective'}
          </div>

          {current.type === 'postflop' && (
            <div className="space-y-4">
              <div className="flex flex-wrap justify-center gap-6 bg-slate-900/80 p-4 rounded-xl border border-slate-800">
                <div className="flex gap-1.5">
                  {current.data.heroHole.map((c) => <PlayingCard key={c.id} card={c} fourColor={fourColor} size="sm" />)}
                </div>
                <div className="flex gap-1.5">
                  {current.data.board.map((c) => <PlayingCard key={c.id} card={c} fourColor={fourColor} size="sm" />)}
                </div>
              </div>
              <p className="text-sm text-slate-200 text-center">
                {current.data.street} ({current.data.textures.join(', ')}) • Pot {current.data.pot}bb • You hold {current.data.handLabel}. Select optimal action:
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {current.data.actions.map((a) => (
                  <button key={a} onClick={() => submitAnswer(a)} className="py-3 rounded-xl bg-slate-900 hover:bg-emerald-500 hover:text-slate-950 border border-slate-700 font-semibold text-sm transition">
                    {a}
                  </button>
                ))}
              </div>
            </div>
          )}

          {current.type === 'math' && (
            <div className="space-y-4">
              <p className="text-base font-semibold text-white text-center">{current.data.prompt}</p>
              <div className="grid grid-cols-2 gap-3 max-w-md mx-auto">
                {current.data.options.map((o) => (
                  <button key={o} onClick={() => submitAnswer(o)} className="py-3 rounded-xl bg-slate-900 hover:bg-emerald-500 hover:text-slate-950 border border-slate-700 font-mono font-bold text-base transition">
                    {o}
                  </button>
                ))}
              </div>
            </div>
          )}

          {current.type === 'blocker' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-400 text-center">{current.data.line}</p>
              <div className="flex flex-wrap justify-center gap-6 bg-slate-900/80 p-4 rounded-xl border border-slate-800">
                <div className="flex gap-1.5">
                  {current.data.heroHole.map((s) => <PlayingCard key={s} card={parseCard(s)} fourColor={fourColor} size="sm" />)}
                </div>
                <div className="flex gap-1.5">
                  {current.data.board.map((s) => <PlayingCard key={s} card={parseCard(s)} fourColor={fourColor} size="sm" />)}
                </div>
              </div>
              <p className="text-sm font-semibold text-white text-center">{current.data.prompt}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {current.data.options.map((o) => (
                  <button key={o} onClick={() => submitAnswer(o)} className="py-3 px-4 rounded-xl bg-slate-900 hover:bg-emerald-500 hover:text-slate-950 border border-slate-700 font-semibold text-sm transition">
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
   13. MODE 7: ANALYTICS HUB (POKER IQ, 6-AXIS RADAR, LEAK FINDER, BACKUP)
   ============================================================================ */

function AnalyticsHub({ progress, onDrillLeak, onImportProgress, onResetProgress }) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [importMsg, setImportMsg] = useState('');
  const fileRef = useRef(null);

  const accuracy =
    progress.totalDecisions > 0
      ? Math.round((progress.optimalDecisions / progress.totalDecisions) * 100)
      : 0;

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
    a.download = `felt-labs-backup-${getUTCDateString()}.json`;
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
          setImportMsg('Progress imported successfully!');
        } else {
          setImportMsg('Invalid backup file format.');
        }
      } catch {
        setImportMsg('Could not parse JSON file.');
      }
      setTimeout(() => setImportMsg(''), 3000);
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400 uppercase font-semibold">Poker IQ Rating</div>
          <div className="text-3xl font-mono font-bold text-emerald-400 mt-1">{progress.pokerIQ}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Range: 800 – 2400 Elo</div>
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400 uppercase font-semibold">Optimal Accuracy</div>
          <div className="text-3xl font-mono font-bold text-white mt-1">{accuracy}%</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{progress.totalDecisions} decisions logged</div>
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400 uppercase font-semibold">Avg EV Loss / Spot</div>
          <div className="text-3xl font-mono font-bold text-amber-400 mt-1">
            -{progress.totalDecisions > 0 ? (progress.totalEvLoss / progress.totalDecisions).toFixed(2) : '0.00'}bb
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Lower is sharper</div>
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400 uppercase font-semibold">Arena Net Profit</div>
          <div className={`text-3xl font-mono font-bold mt-1 ${progress.arenaStats.netBB >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {progress.arenaStats.netBB >= 0 ? '+' : ''}{progress.arenaStats.netBB.toFixed(1)}bb
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">{progress.arenaStats.handsPlayed} HU hands played</div>
        </div>
      </div>

      {/* Radar + Elo Sparkline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-2">6-Axis Skill Radar</h3>
          <SkillRadarSVG skills={progress.skills} />
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-2">Poker IQ Progression</h3>
            <EloSparklineSVG history={progress.eloHistory} />
          </div>
          <div className="grid grid-cols-3 gap-2 pt-4 border-t border-slate-800 text-xs font-mono">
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
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" /> Automated Leak Finder
          </h3>
          <span className="text-xs text-slate-400">Ranked by EV Loss (bb/100)</span>
        </div>
        <div className="divide-y divide-slate-800/80">
          {rankedLeaks.slice(0, 5).map((leak) => (
            <div key={leak.name} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-white">{leak.name}</div>
                <div className="text-xs font-mono text-slate-400">
                  {leak.hands} spots • {leak.variant} • <span className={leak.bbPer100 > 30 ? 'text-rose-400' : 'text-amber-400'}>-{leak.bbPer100} bb/100</span>
                </div>
              </div>
              <button
                onClick={() => onDrillLeak(leak)}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 hover:text-slate-950 border border-emerald-500/40 text-emerald-300 text-xs font-bold transition"
              >
                Drill This Leak →
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Persistence Controls */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExport}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export JSON
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" /> Import JSON
          </button>
          <input ref={fileRef} type="file" accept=".json" onChange={handleImport} className="hidden" />
          {importMsg && <span className="text-xs text-emerald-400 font-mono">{importMsg}</span>}
        </div>

        {!confirmReset ? (
          <button
            onClick={() => setConfirmReset(true)}
            className="px-3.5 py-2 rounded-lg bg-rose-950/50 hover:bg-rose-900/70 border border-rose-500/30 text-xs font-semibold text-rose-300 flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Progress
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-xs text-rose-300">Confirm wipe?</span>
            <button
              onClick={() => {
                onResetProgress();
                setConfirmReset(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-rose-500 text-white text-xs font-bold"
            >
              Yes, Reset
            </button>
            <button
              onClick={() => setConfirmReset(false)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   14. MAIN APP SHELL
   ============================================================================ */

export default function App() {
  const [mode, setMode] = useState('preflop');
  const [variant, setVariant] = useState('NLH');
  const [fourColor, setFourColor] = useState(true);
  const [soundOn, setSoundOn] = useState(true);

  const [progress, setProgress] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return { ...DEFAULT_PROGRESS, ...parsed, skills: { ...DEFAULT_PROGRESS.skills, ...parsed.skills }, leaks: { ...DEFAULT_PROGRESS.leaks, ...parsed.leaks } };
      }
    } catch {}
    return DEFAULT_PROGRESS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {}
  }, [progress]);

  useEffect(() => {
    soundEngine.enabled = soundOn;
  }, [soundOn]);

  // Global hotkey 'V' to toggle NLH/PLO
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key.toLowerCase() === 'v') {
        setVariant((v) => (v === 'NLH' ? 'PLO' : 'NLH'));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleRecordDecision = useCallback(({ skillKey, evLoss, leakCategory, mode: m }) => {
    setProgress((prev) => {
      const isOptimal = evLoss === 0;
      const eloDelta = isOptimal ? 8 : evLoss > 1.2 ? -14 : -7;
      const nextElo = Math.max(800, Math.min(2400, prev.pokerIQ + eloDelta));

      const nextSkills = { ...prev.skills };
      if (nextSkills[skillKey] !== undefined) {
        nextSkills[skillKey] = Math.max(10, Math.min(100, nextSkills[skillKey] + (isOptimal ? 2.5 : -3)));
      }
      // Tilt resistance tracks accuracy immediately following a mistake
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
        skills: nextSkills,
        leaks: nextLeaks,
        eloHistory: [...prev.eloHistory.slice(-49), { ts: Date.now(), elo: nextElo, mode: m }],
      };
    });
  }, []);

  const handleCompleteDaily = useCallback((dateStr, resArr) => {
    setProgress((prev) => {
      if (prev.daily.completedByDate[dateStr]) return prev;
      return {
        ...prev,
        daily: {
          streak: prev.daily.streak + 1,
          lastCompletedDate: dateStr,
          completedByDate: { ...prev.daily.completedByDate, [dateStr]: resArr },
        },
      };
    });
  }, []);

  const handleRecordArenaHand = useCallback((netBB) => {
    setProgress((prev) => ({
      ...prev,
      arenaStats: {
        handsPlayed: prev.arenaStats.handsPlayed + 1,
        netBB: Number((prev.arenaStats.netBB + netBB).toFixed(1)),
      },
    }));
  }, []);

  const handleDrillLeak = useCallback((leak) => {
    if (leak.variant) setVariant(leak.variant);
    setMode(leak.mode || 'preflop');
  }, []);

  const navItems = [
    { id: 'preflop', label: 'Preflop Dojo', icon: Layers },
    { id: 'postflop', label: 'Postflop Lab', icon: Target },
    { id: 'math', label: 'Math Blitz', icon: Calculator },
    { id: 'blockers', label: 'Blockers', icon: Eye },
    { id: 'arena', label: 'Bot Arena', icon: Swords },
    { id: 'daily', label: 'Daily Spot', icon: Calendar },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  ];

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 font-sans selection:bg-emerald-500/30">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-[#090D16]/90 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-6xl mx-auto px-3 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Logo */}
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center text-slate-950 font-black text-sm shadow-lg shadow-emerald-500/20">
              FL
            </div>
            <div>
              <div className="font-black tracking-tight text-white leading-none text-base">FELT LABS</div>
              <div className="text-[10px] font-mono text-emerald-400 uppercase tracking-widest">NLH & PLO Trainer</div>
            </div>
          </div>

          {/* Global Toggles + Poker IQ */}
          <div className="flex flex-wrap items-center gap-2">
            {/* NLH / PLO Toggle */}
            <button
              onClick={() => setVariant((v) => (v === 'NLH' ? 'PLO' : 'NLH'))}
              title="Toggle Variant (Hotkey: V)"
              className="flex items-center bg-slate-900 border border-slate-700 rounded-lg p-0.5 text-xs font-mono font-bold"
            >
              <span className={`px-2.5 py-1 rounded-md transition ${variant === 'NLH' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'}`}>
                NLH
              </span>
              <span className={`px-2.5 py-1 rounded-md transition ${variant === 'PLO' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'}`}>
                PLO
              </span>
            </button>

            {/* 4-Color Deck Toggle */}
            <button
              onClick={() => setFourColor((f) => !f)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono font-semibold transition ${
                fourColor ? 'bg-sky-500/15 border-sky-500/40 text-sky-300' : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              {fourColor ? '4-Color' : '2-Color'}
            </button>

            {/* Sound Toggle */}
            <button
              onClick={() => setSoundOn((s) => !s)}
              className="p-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white transition"
              aria-label="Toggle Sound"
            >
              {soundOn ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
            </button>

            {/* Poker IQ Badge */}
            <button
              onClick={() => setMode('analytics')}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-mono text-xs font-bold flex items-center gap-1.5"
            >
              <Brain className="w-3.5 h-3.5" />
              IQ {progress.pokerIQ}
            </button>
          </div>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="max-w-6xl mx-auto px-3 sm:px-5 pb-2.5 overflow-x-auto">
          <nav className="flex items-center gap-1.5 min-w-max">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setMode(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                    active
                      ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/15'
                      : 'text-slate-400 hover:text-white hover:bg-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-3 sm:px-5 py-6">
        {mode === 'preflop' && (
          <PreflopDojo variant={variant} fourColor={fourColor} onRecordDecision={handleRecordDecision} />
        )}
        {mode === 'postflop' && (
          <PostflopLab variant={variant} fourColor={fourColor} onRecordDecision={handleRecordDecision} />
        )}
        {mode === 'math' && (
          <MathBlitz
            fourColor={fourColor}
            highScore={progress.mathHighScore}
            onUpdateHighScore={(s) => setProgress((p) => ({ ...p, mathHighScore: s }))}
            onRecordDecision={handleRecordDecision}
          />
        )}
        {mode === 'blockers' && (
          <BlockerDetective fourColor={fourColor} onRecordDecision={handleRecordDecision} />
        )}
        {mode === 'arena' && (
          <BotArena variant={variant} fourColor={fourColor} onRecordArenaHand={handleRecordArenaHand} />
        )}
        {mode === 'daily' && (
          <DailySpot
            fourColor={fourColor}
            progress={progress}
            onCompleteDaily={handleCompleteDaily}
            onRecordDecision={handleRecordDecision}
          />
        )}
        {mode === 'analytics' && (
          <AnalyticsHub
            progress={progress}
            onDrillLeak={handleDrillLeak}
            onImportProgress={(p) => setProgress(p)}
            onResetProgress={() => setProgress(DEFAULT_PROGRESS)}
          />
        )}
      </main>
    </div>
  );
}