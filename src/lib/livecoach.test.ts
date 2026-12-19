import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { buildLiveAdvice, buildPgn, materialSnapshot } from './livecoach';

// A corner rook hangs to the white queen.
const FREE_ROOK_FEN = 'r3k3/8/8/8/8/8/8/Q3K3 w - - 0 1';

describe('livecoach', () => {
  it('recommends grabbing the free rook and explains it in plain language', { timeout: 20000 }, () => {
    const advice = buildLiveAdvice(FREE_ROOK_FEN);
    expect(advice.best?.san).toBe('Qxa8+');
    expect(advice.bestText).toContain('rook');
    expect(advice.summary).toContain('capture');
  });

  it('warns when your own piece is hanging', { timeout: 20000 }, () => {
    // Same position with black to move: the a8 rook is black's own hanging piece.
    const advice = buildLiveAdvice('r3k3/8/8/8/8/8/8/Q3K3 b - - 0 1');
    expect(advice.yourHanging.some((text) => text.includes('rook on a8'))).toBe(true);
  });

  it('describes material balance for a level start position', () => {
    const startFen = new Chess().fen();
    expect(materialSnapshot(startFen).score).toBe(0);
    const advice = buildLiveAdvice(startFen);
    expect(advice.materialText).toContain('level');
  });

  it('exports a valid PGN with headers and the mirrored moves', () => {
    const pgn = buildPgn(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'], { White: 'You', Black: 'Rival' });
    expect(pgn).toContain('[Event "Live coaching session"]');
    expect(pgn).toContain('[White "You"]');
    expect(pgn).toContain('[Black "Rival"]');
    expect(pgn).toContain('1. e4 e5 2. Nf3 Nc6 3. Bb5');
  });

  it('stops PGN export gracefully at an invalid move', () => {
    const pgn = buildPgn(['e4', 'Zz9', 'e5']);
    expect(pgn).toContain('1. e4');
    expect(pgn).not.toContain('e5');
  });
});
