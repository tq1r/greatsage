import { Chess } from 'chess.js';
import { bestBrainMove, describeMove, evaluate, hangingPieces, PIECE_NAMES, type BrainMove } from './sagebrain';

/**
 * Live coaching — on-demand advice while you play a game somewhere else.
 *
 * You mirror each move of your real match into the board, then ask the Sage
 * Brain for advice when you want it. Everything runs locally and instantly:
 * no Stockfish wait, no network, nothing that leaves the browser.
 */

export interface LiveAdvice {
  /** The Sage Brain's strongest move for the side to move. */
  best: BrainMove | null;
  /** Plain-language description of the best move ("Queen takes the rook on a8 and gives check"). */
  bestText: string;
  /** "Material is level" / "White is up a rook" / … */
  materialText: string;
  /** Your own pieces the opponent can grab right now. */
  yourHanging: string[];
  /** Opponent pieces you can grab right now. */
  theirHanging: string[];
  /** One-sentence bottom line for a beginner. */
  summary: string;
}

const MATERIAL_DIFF_WORDS: Array<{ diff: number; text: string }> = [
  { diff: 900, text: 'the material count is wildly lopsided (a queen or more)' },
  { diff: 500, text: 'the extra rook on the board' },
  { diff: 300, text: 'roughly a minor piece (bishop/knight)' },
  { diff: 150, text: 'less than a minor piece — a small edge' },
];

function materialText(diff: number): string {
  if (diff === 0) return 'Material is level.';
  const abs = Math.abs(diff);
  const who = diff > 0 ? 'White' : 'Black';
  const phrase = MATERIAL_DIFF_WORDS.find((entry) => abs >= entry.diff)?.text
    ?? 'less than a pawn — effectively level';
  return `${who} is up ${phrase}.`;
}

function hangingNames(fen: string, color: 'w' | 'b'): string[] {
  return hangingPieces(fen, color).map((piece) => `${PIECE_NAMES[piece.type]} on ${piece.square}`);
}

/** Full on-demand advice for the position — Sage Brain, depth-2 search. */
export function buildLiveAdvice(fen: string): LiveAdvice {
  const chess = new Chess(fen);
  const mover = chess.turn();
  const best = bestBrainMove(fen, 2);
  const { score } = evaluate(fen);

  const yourHanging = hangingNames(fen, mover);
  const theirHanging = hangingNames(fen, mover === 'w' ? 'b' : 'w');
  const bestText = best ? describeMove(fen, best.uci) : 'no legal moves remain';

  let summary: string;
  if (chess.isCheckmate()) {
    summary = 'This position is checkmate — the game is over.';
  } else if (chess.isDraw()) {
    summary = 'This position is a draw by the rules.';
  } else if (best?.mate) {
    summary = `${best.san} is checkmate. Play it and the game is yours.`;
  } else if (best?.capture && best.score >= 150) {
    // A capture that clearly wins material beats any hanging warning — take it first.
    summary = `There is a capture worth taking: ${bestText}.`;
  } else if (yourHanging.length) {
    summary = `Careful: your ${yourHanging[0]} is undefended. Deal with that, or make a threat they must answer first.`;
  } else {
    summary = 'Nothing is hanging for either side. Improve your worst-placed piece, or ask which square it wants.';
  }

  return {
    best,
    bestText,
    materialText: materialText(score),
    yourHanging,
    theirHanging,
    summary,
  };
}

/** Live-material numbers for the status strip (white-relative centipawns). */
export function materialSnapshot(fen: string): { score: number; white: number; black: number } {
  const { score, whiteMaterial, blackMaterial } = evaluate(fen);
  return { score, white: whiteMaterial, black: blackMaterial };
}

const DEFAULT_HEADERS: Record<string, string> = {
  Event: 'Live coaching session',
  Site: 'Great Sage',
};

/** Build a downloadable PGN string from the moves mirrored so far. */
export function buildPgn(sanMoves: string[], headers: Record<string, string> = {}): string {
  const chess = new Chess();
  for (const san of sanMoves) {
    try {
      chess.move(san);
    } catch {
      break; // stop at the first move that no longer applies; keep the rest valid
    }
  }
  chess.setHeader('Event', DEFAULT_HEADERS.Event);
  chess.setHeader('Site', DEFAULT_HEADERS.Site);
  for (const [key, value] of Object.entries(headers)) chess.setHeader(key, value);
  chess.setHeader('Date', new Date().toISOString().slice(0, 10).replace(/-/g, '.'));
  chess.setHeader('White', headers.White || 'White');
  chess.setHeader('Black', headers.Black || 'Black');
  chess.setHeader('Result', '*');
  return chess.pgn();
}
