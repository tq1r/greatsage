import { Chess } from 'chess.js';
import { bestBrainMove, describeMove, hangingPieces, PIECE_NAMES, scoreMoves } from './sagebrain';
import type { ReviewGame } from '../types';

/**
 * Puzzle mining — turns the games you already played into guided training.
 *
 * The miner walks every position of a game with the Sage Brain, looks for
 * moments where a much stronger move existed than the one actually played,
 * and packages those moments as beginner-friendly puzzles with an escalating
 * hint ladder.
 */

export type PuzzleTheme =
  | 'Missed checkmate'
  | 'Capture a hanging piece'
  | 'Win material with a tactic'
  | 'Rescue your piece'
  | 'Missed free material';

export interface Puzzle {
  id: string;
  fen: string;
  /** Side that must find the move — this is always the learner's side. */
  sideToMove: 'w' | 'b';
  solutionUci: string;
  solutionSan: string;
  theme: PuzzleTheme;
  /** Centipawn value of the opportunity relative to what was played. */
  gainCp: number;
  /** What the opponent had just done, so the puzzle has a story. */
  context: string;
  hints: string[];
  explanation: string;
  sourceLabel: string;
  ply: number;
}

const GAIN_THRESHOLD = 250;
const MIN_PLY = 6;

const PIECE_ARTICLE: Record<string, string> = { p: 'A pawn', n: 'A knight', b: 'A bishop', r: 'A rook', q: 'The queen', k: 'The king' };

function themeFor(fen: string, solutionSan: string, gainCp: number): PuzzleTheme {
  if (solutionSan.includes('#')) return 'Missed checkmate';
  const chess = new Chess(fen);
  const victim: 'w' | 'b' = chess.turn() === 'w' ? 'b' : 'w';
  const exposed = hangingPieces(fen, victim);
  const solution = bestBrainMove(fen, 1);
  if (solution?.capture && exposed.some((p) => p.square === solution.uci.slice(2, 4))) {
    return 'Capture a hanging piece';
  }
  if (gainCp >= 500) return 'Win material with a tactic';
  if (solution?.capture) return 'Capture a hanging piece';
  return 'Win material with a tactic';
}

function contextFor(fen: string, lastMoveSan: string, opponentName: string): string {
  const chess = new Chess(fen);
  const victim: 'w' | 'b' = chess.turn() === 'w' ? 'b' : 'w';
  const exposed = hangingPieces(fen, victim);
  if (lastMoveSan.includes('#')) return `${opponentName} just ended the game with ${lastMoveSan}.`;
  if (exposed.length) {
    const juiciest = exposed.sort((a, b) => (PIECE_NAMES[b.type].length) - (PIECE_NAMES[a.type].length));
    const top = juiciest[0];
    return `${opponentName} just played ${lastMoveSan} — and left the ${PIECE_NAMES[top.type]} on ${top.square} undefended.`;
  }
  return `${opponentName} just played ${lastMoveSan}. There is something much stronger available than what was played here.`;
}

function buildHints(fen: string, uci: string, san: string, theme: PuzzleTheme): string[] {
  const chess = new Chess(fen);
  const made = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
  const pieceName = PIECE_NAMES[made.piece];
  const hints: string[] = [];
  switch (theme) {
    case 'Missed checkmate':
      hints.push('There is a checkmate available right now. Look for forcing moves: checks first.');
      hints.push(`The key piece is your ${pieceName}.`);
      hints.push(`The ${pieceName} should land on ${made.to}.`);
      break;
    case 'Capture a hanging piece':
      hints.push('The opponent left something undefended. Scan for captures you can make safely.');
      hints.push(`${PIECE_ARTICLE[made.piece] || `A ${pieceName}`} can win material for you.`);
      hints.push(`${PIECE_ARTICLE[made.piece] || `A ${pieceName}`} goes to ${made.to}.`);
      break;
    case 'Rescue your piece':
      hints.push('One of your pieces is under attack. Think about defending it — or counter-attacking first.');
      hints.push(`Your ${pieceName} is the piece that solves the problem.`);
      hints.push(`Play the ${pieceName} from ${made.from} to ${made.to}.`);
      break;
    default:
      hints.push('There is a way to win material here. Check every capture, then every check.');
      hints.push(`The ${pieceName} is the key piece.`);
      hints.push(`The ${pieceName} moves from ${made.from} to ${made.to}.`);
  }
  if (san.includes('#')) hints.push('It is checkmate — look for a check the king cannot escape.');
  return hints;
}

/**
 * Mine one review game for puzzles. Returns puzzles where the learner (the
 * player matching `username`, or both sides for the sample game) missed the
 * strongest move by at least GAIN_THRESHOLD centipawns.
 */
export function minePuzzles(review: ReviewGame, username?: string, maxPuzzles = 5): Puzzle[] {
  const puzzles: Puzzle[] = [];
  const moves = review.moves;
  const learnerColor = username
    ? review.black.username.toLowerCase() === username.toLowerCase() ? 'b' : 'w'
    : null;

  for (let ply = MIN_PLY; ply < moves.length && puzzles.length < maxPuzzles; ply += 1) {
    const move = moves[ply];
    const mover: 'w' | 'b' = move.color;
    if (learnerColor && mover !== learnerColor) continue;
    const fen = move.before;
    const chess = new Chess(fen);
    if (chess.isGameOver()) continue;

    // Cheap scan: score every legal move one ply deep and compare with what was played.
    const scored = scoreMoves(fen, 1);
    if (!scored.length) continue;
    const playedUci = `${move.from}${move.to}${move.promotion || ''}`;
    const played = scored.find((m) => m.uci === playedUci);
    const best = scored[0];
    if (!played) continue;
    const gain = best.score - played.score;
    if (gain < GAIN_THRESHOLD) continue;
    if (best.score < 100) continue; // only pick opportunities that actually win something

    const opponentName = mover === 'w' ? review.black.username : review.white.username;
    const lastSan = ply > 0 ? moves[ply - 1].san : 'the opening';
    const theme = themeFor(fen, best.san, gain);
    const description = describeMove(fen, best.uci);
    puzzles.push({
      id: `${review.id}-${ply}`,
      fen,
      sideToMove: mover,
      solutionUci: best.uci,
      solutionSan: best.san,
      theme,
      gainCp: Math.round(gain),
      context: contextFor(fen, lastSan, opponentName),
      hints: buildHints(fen, best.uci, best.san, theme),
      explanation: `${best.san} — ${description}. In the game, ${move.san} was played instead, letting the chance slip by worth about ${(gain / 100).toFixed(1)} pawns.`,
      sourceLabel: review.source === 'sample'
        ? 'Morphy vs Duke Karl, 1858'
        : `${mover === 'w' ? review.white.username : review.black.username} vs ${opponentName}`,
      ply,
    });
  }
  return puzzles;
}

/** Deduplicate near-identical puzzles (same fen + solution) across games. */
export function mergePuzzles(lists: Puzzle[][]): Puzzle[] {
  const seen = new Set<string>();
  const merged: Puzzle[] = [];
  for (const list of lists) {
    for (const puzzle of list) {
      const key = `${puzzle.fen}|${puzzle.solutionUci}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(puzzle);
    }
  }
  return merged;
}
