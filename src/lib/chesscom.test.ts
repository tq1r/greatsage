import { describe, expect, it } from 'vitest';
import { formatTimeControl, normalizeGame, resultForPlayer } from './chesscom';

const raw = {
  url: 'https://www.chess.com/game/live/123',
  pgn: '[Event "Live Chess"]\n\n1. e4 e5 *',
  end_time: 1735689600,
  time_class: 'rapid',
  time_control: '600+5',
  rated: true,
  rules: 'chess',
  white: { username: 'Alice', rating: 1400, result: 'win' },
  black: { username: 'Bob', rating: 1350, result: 'checkmated' },
};

describe('Chess.com data normalization', () => {
  it('normalizes public API game records', () => {
    const game = normalizeGame(raw, 0);
    expect(game?.white.username).toBe('Alice');
    expect(game?.black.rating).toBe(1350);
    expect(game?.timeClass).toBe('rapid');
  });

  it('returns null for games without PGN', () => {
    expect(normalizeGame({ ...raw, pgn: undefined }, 0)).toBeNull();
  });

  it('formats time controls and player outcomes', () => {
    const game = normalizeGame(raw, 0)!;
    expect(formatTimeControl(game.timeControl)).toBe('10 | 5');
    expect(formatTimeControl('60')).toBe('1 min');
    expect(resultForPlayer(game, 'Alice')).toBe('win');
    expect(resultForPlayer(game, 'Bob')).toBe('loss');
    expect(resultForPlayer(game, 'nobody')).toBe('unknown');
  });
});
