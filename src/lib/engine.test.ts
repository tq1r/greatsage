import { describe, expect, it } from 'vitest';
import { evalToWhitePercent, fallbackAnalysis, formatEval, pvToSan } from './engine';

describe('engine helpers', () => {
  it('converts a UCI principal variation to legal SAN', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    expect(pvToSan(fen, ['e2e4', 'c7c5', 'g1f3'])).toEqual(['e4', 'c5', 'Nf3']);
    expect(pvToSan(fen, ['e2e5', 'g1f3'])).toEqual([]);
  });

  it('formats evaluations and keeps the eval bar bounded', () => {
    expect(formatEval(35)).toBe('+0.3');
    expect(formatEval(-120)).toBe('-1.2');
    expect(formatEval(0, 3)).toBe('M3');
    expect(evalToWhitePercent(0, null)).toBe(50);
    expect(evalToWhitePercent(0, 2)).toBeGreaterThan(90);
    expect(evalToWhitePercent(0, -2)).toBeLessThan(10);
  });

  it('finds an immediate checkmate without WASM', () => {
    const result = fallbackAnalysis('rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq g3 0 2');
    expect(result.bestMove).toBeTruthy();
    expect(result.lines[0].sanLine[0]).toBe('Qh4#');
  });
});
