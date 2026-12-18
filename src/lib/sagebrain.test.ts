import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { bestBrainMove, describeMove, evaluate, hangingPieces, materialFor, scoreMoves } from './sagebrain';
import { minePuzzles, mergePuzzles } from './puzzles';
import { sampleReview } from './review';

// Scholar's mate one move before the finish: white plays Qxf7#.
const SCHOLAR_MATE_FEN = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
// A corner rook hangs to the white queen.
const FREE_ROOK_FEN = 'r3k3/8/8/8/8/8/8/Q3K3 w - - 0 1';

describe('sagebrain', () => {
  it('counts material symmetrically on the starting position', () => {
    const chess = new Chess();
    expect(materialFor(chess, 'w')).toBe(materialFor(chess, 'b'));
  });

  it('detects hanging pieces', () => {
    const hanging = hangingPieces(FREE_ROOK_FEN, 'b');
    expect(hanging.some((piece) => piece.square === 'a8')).toBe(true);
  });

  it("scores a position where black loses a rook in white's favor", () => {
    const { score } = evaluate(FREE_ROOK_FEN);
    expect(score).toBeGreaterThan(0);
  });

  it('finds checkmate in one on the scholar mate position', () => {
    const best = bestBrainMove(SCHOLAR_MATE_FEN);
    expect(best).not.toBeNull();
    expect(best!.san).toBe('Qxf7#');
    expect(best!.mate).toBe(true);
  });

  it('prefers winning the free rook', () => {
    const scored = scoreMoves(FREE_ROOK_FEN);
    expect(scored[0].san).toBe('Qxa8+');
    expect(scored[0].score).toBeGreaterThan(300);
  });

  it('describes a move in plain language', () => {
    const text = describeMove(SCHOLAR_MATE_FEN, 'f3f7');
    expect(text).toContain('queen');
    expect(text).toContain('checkmate');
  });
});

describe('puzzles', () => {
  it('mines the sample Morphy game for at least one puzzle', { timeout: 20000 }, () => {
    const puzzles = minePuzzles(sampleReview(), undefined, 4);
    expect(puzzles.length).toBeGreaterThan(0);
    for (const puzzle of puzzles) {
      expect(puzzle.hints.length).toBeGreaterThan(0);
      expect(puzzle.fen).toBeTruthy();
      expect(puzzle.solutionUci).toMatch(/^[a-h][1-8][a-h][1-8]/);
    }
  });

  it('does not duplicate identical positions when merging', { timeout: 20000 }, () => {
    const puzzles = minePuzzles(sampleReview(), undefined, 4);
    const merged = mergePuzzles([puzzles, puzzles]);
    expect(merged.length).toBe(puzzles.length);
  });
});
