import { describe, expect, it } from 'vitest';
import { buildCoachNote, quickPositionTip } from './coach';
import { fallbackAnalysis } from './engine';

describe('coach explanations', () => {
  const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  it('gives phase-appropriate coaching before analysis', () => {
    const note = buildCoachNote(start, null, 'w', 0);
    expect(note.headline).toContain('balanced');
    expect(note.tags).toContain('Opening');
    expect(note.summary).toContain('development');
    expect(note.bestMoveTitle).toBe('Ready when you are');
  });

  it('explains a best move and the likely opponent response', () => {
    const analysis = fallbackAnalysis(start);
    const note = buildCoachNote(start, analysis, 'w', 0);
    expect(note.bestMoveTitle).toContain('engine’s top choice');
    expect(note.bestMoveText.length).toBeGreaterThan(30);
    expect(note.tags).toContain('Your move');
  });

  it('identifies checkmate positions', () => {
    const mate = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';
    expect(quickPositionTip(mate, 'w')).toContain('Checkmate');
  });
});
