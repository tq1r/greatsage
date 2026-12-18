import { Chess } from 'chess.js';

/**
 * Sage Brain — Great Sage's own lightweight chess intelligence layer.
 *
 * Unlike the Stockfish WASM engine (which powers deep analysis), the Sage
 * Brain is written entirely in TypeScript on top of chess.js. It trades
 * strength for explainability: every score it produces can be traced back to
 * concrete concepts beginners understand — material, hanging pieces, checks,
 * and mates. That is what makes it the engine behind the puzzle hint ladder.
 */

export const PIECE_VALUES: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

export const PIECE_NAMES: Record<string, string> = {
  p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king',
};

const MATE_SCORE = 100000;

/** Board square representation from chess.js. */
type Piece = { square: string; type: string; color: 'w' | 'b' };

/** Flip the side to move in a FEN so we can enumerate the other side's moves. */
function fenWithTurn(fen: string, turn: 'w' | 'b'): string {
  const parts = fen.split(' ');
  parts[1] = turn;
  parts[3] = '-';
  return parts.join(' ');
}

/** Material count for one side, in centipawns. */
export function materialFor(chess: Chess, color: 'w' | 'b'): number {
  let total = 0;
  for (const piece of chess.board().flat()) {
    if (piece && piece.color === color) total += PIECE_VALUES[piece.type] || 0;
  }
  return total;
}

/** Pieces of `color` that the opponent can capture and the capture is worth doing. */
export function hangingPieces(fen: string, color: 'w' | 'b'): Piece[] {
  const chess = new Chess(fen);
  const opponent: 'w' | 'b' = color === 'w' ? 'b' : 'w';
  const attackers = captureTargetsOf(chess, fen, opponent);
  const defenders = moveTargetsOf(chess, fen, color);
  const hanging: Piece[] = [];
  for (const piece of chess.board().flat()) {
    if (!piece || piece.color !== color || piece.type === 'k') continue;
    if (!attackers.has(piece.square)) continue;
    // A piece is "hanging" when the opponent can take it and it is not defended.
    if (!defenders.has(piece.square)) hanging.push(piece);
  }
  return hanging;
}

/** Squares of enemy pieces that `color` can legally capture, with one move generation. */
function captureTargetsOf(chess: Chess, fen: string, color: 'w' | 'b'): Set<string> {
  const targets = new Set<string>();
  for (const move of movesFor(chess, fen, color)) {
    if (move.captured) targets.add(move.to);
  }
  return targets;
}

/** All squares `color`'s pieces can legally move to, with one move generation. */
function moveTargetsOf(chess: Chess, fen: string, color: 'w' | 'b'): Set<string> {
  const targets = new Set<string>();
  for (const move of movesFor(chess, fen, color)) targets.add(move.to);
  return targets;
}

/** Moves for `color`, generating them directly when it is the side to move. */
function movesFor(chess: Chess, fen: string, color: 'w' | 'b') {
  if (chess.turn() === color) return chess.moves({ verbose: true });
  return new Chess(fenWithTurn(fen, color)).moves({ verbose: true });
}

export interface BrainEvaluation {
  /** White-relative score in centipawns. Positive = better for White. */
  score: number;
  whiteMaterial: number;
  blackMaterial: number;
  whiteHanging: Piece[];
  blackHanging: Piece[];
}

/** Static evaluation on an existing Chess instance (avoids re-parsing FEN). */
function evaluateChess(chess: Chess): BrainEvaluation {
  const turn = chess.turn();
  // One move generation per side: attacks and defenses for both colors.
  const stmMoves = chess.moves({ verbose: true });
  const stmCaptures = new Set(stmMoves.filter((m) => m.captured).map((m) => m.to));
  const stmTargets = new Set(stmMoves.map((m) => m.to));
  const probe = new Chess(fenWithTurn(chess.fen(), turn === 'w' ? 'b' : 'w'));
  const probeMoves = probe.moves({ verbose: true });
  const probeCaptures = new Set(probeMoves.filter((m) => m.captured).map((m) => m.to));
  const probeTargets = new Set(probeMoves.map((m) => m.to));
  const attackerOf: Record<'w' | 'b', Set<string>> = turn === 'w'
    ? { w: stmCaptures, b: probeCaptures }
    : { w: probeCaptures, b: stmCaptures };
  const defenderOf: Record<'w' | 'b', Set<string>> = turn === 'w'
    ? { w: stmTargets, b: probeTargets }
    : { w: probeTargets, b: stmTargets };

  const hangingFor = (color: 'w' | 'b'): Piece[] => {
    const list: Piece[] = [];
    for (const piece of chess.board().flat()) {
      if (!piece || piece.color !== color || piece.type === 'k') continue;
      if (attackerOf[color].has(piece.square) && !defenderOf[color].has(piece.square)) list.push(piece);
    }
    return list;
  };

  const whiteMaterial = materialFor(chess, 'w');
  const blackMaterial = materialFor(chess, 'b');
  const whiteHanging = hangingFor('w');
  const blackHanging = hangingFor('b');
  let score = whiteMaterial - blackMaterial;
  for (const piece of whiteHanging) score -= Math.round(PIECE_VALUES[piece.type] * 0.6);
  for (const piece of blackHanging) score += Math.round(PIECE_VALUES[piece.type] * 0.6);
  if (chess.isCheckmate()) score = chess.turn() === 'w' ? -MATE_SCORE : MATE_SCORE;
  else if (chess.isGameOver()) score = 0;
  return { score, whiteMaterial, blackMaterial, whiteHanging, blackHanging };
}

/** Static evaluation: material minus the value of your own hanging pieces. */
export function evaluate(fen: string): BrainEvaluation {
  return evaluateChess(new Chess(fen));
}

export interface BrainMove {
  uci: string;
  san: string;
  /** Score from the perspective of the side that is moving, in centipawns. */
  score: number;
  capture: boolean;
  check: boolean;
  mate: boolean;
}

function moveOf(chess: Chess, m: { from: string; to: string; promotion?: string }) {
  return chess.move({ from: m.from, to: m.to, promotion: m.promotion || 'q' });
}

function uciOf(m: { from: string; to: string; promotion?: string }): string {
  return `${m.from}${m.to}${m.promotion && m.promotion !== 'q' ? m.promotion : ''}`;
}

/** Score of the position from the perspective of `mover`, searching `remaining` plies. */
function negamax(fen: string, mover: 'w' | 'b', remaining: number): number {
  const chess = new Chess(fen);
  if (chess.isCheckmate()) return chess.turn() === mover ? -MATE_SCORE : MATE_SCORE;
  if (chess.isGameOver()) return 0;
  let best = -Infinity;
  for (const m of chess.moves({ verbose: true })) {
    chess.move({ from: m.from, to: m.to, promotion: m.promotion || 'q' });
    let score: number;
    if (remaining <= 1) {
      const evalNow = evaluateChess(chess).score;
      score = mover === 'w' ? evalNow : -evalNow;
    } else {
      score = negamax(chess.fen(), mover, remaining - 1);
    }
    chess.undo();
    if (score > best) best = score;
  }
  return best === -Infinity ? 0 : best;
}

/** Every legal move for the side to move, scored by a shallow negamax search. */
export function scoreMoves(fen: string, depth = 1): BrainMove[] {
  const chess = new Chess(fen);
  const mover = chess.turn();
  const results: BrainMove[] = [];
  for (const m of chess.moves({ verbose: true })) {
    const made = chess.move({ from: m.from, to: m.to, promotion: m.promotion || 'q' });
    let score: number;
    if (chess.isCheckmate()) score = MATE_SCORE;
    else if (chess.isGameOver()) score = 0;
    else if (depth <= 1) {
      // Static eval is turn-independent; the sign depends only on the mover's color.
      const evalNow = evaluateChess(chess).score;
      score = mover === 'w' ? evalNow : -evalNow;
    }
    else score = negamax(chess.fen(), mover, depth - 1);
    chess.undo();
    results.push({
      uci: uciOf(m),
      san: made.san,
      score,
      capture: Boolean(made.captured),
      check: made.san.includes('+'),
      mate: made.san.includes('#'),
    });
  }
  results.sort((a, b) => b.score - a.score);
  return results;
}

/** Best move for the side to move, by the Sage Brain's shallow search. */
export function bestBrainMove(fen: string, depth = 1): BrainMove | null {
  const scored = scoreMoves(fen, depth);
  return scored[0] || null;
}

/** A readable description of a move: "Bishop takes the rook on f7 and gives check." */
export function describeMove(fen: string, uci: string): string {
  const chess = new Chess(fen);
  let made;
  try {
    made = moveOf(chess, { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  } catch {
    return 'this move';
  }
  const piece = PIECE_NAMES[made.piece] || 'piece';
  const opponent: 'w' | 'b' = made.color === 'w' ? 'b' : 'w';
  const gained = hangingPieces(chess.fen(), opponent)
    .filter((p) => p.square === uci.slice(2, 4));
  const parts: string[] = [];
  parts.push(`${made.captured ? `${piece} takes the ${PIECE_NAMES[made.captured]} on ${made.to}` : `${piece} moves to ${made.to}`}`);
  if (made.san.includes('#')) parts.push('and delivers checkmate');
  else if (made.san.includes('+')) parts.push('and gives check');
  else if (gained.length) parts.push(`and wins the ${PIECE_NAMES[gained[0].type]} on ${gained[0].square}`);
  return parts.join(' ');
}
