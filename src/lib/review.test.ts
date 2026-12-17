import { describe, expect, it } from 'vitest';
import { sampleReview, reviewFromChessCom, playerColor, resultLabel } from './review';
import type { ChessComGame } from '../types';

describe('game review parsing', () => {
  it('loads the sample PGN into a navigable position list', () => {
    const game = sampleReview();
    expect(game.moves.length).toBe(33);
    expect(game.fens).toHaveLength(34);
    expect(game.moves.at(-1)?.san).toBe('Rd8#');
    expect(game.fens.at(-1)).toContain(' b ');
    expect(game.opening).toContain('Philidor Defense');
  });

  it('normalizes a Chess.com game and infers player color', () => {
    const raw: ChessComGame = {
      id: 'game-1',
      url: 'https://www.chess.com/game/live/1',
      pgn: '[Event "Live Chess"][White "Alice"][Black "Bob"][Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1',
      endTime: 1735689600,
      timeClass: 'blitz',
      timeControl: '180',
      rated: true,
      rules: 'chess',
      white: { username: 'Alice', rating: 1200 },
      black: { username: 'Bob', rating: 1250 },
    };
    const game = reviewFromChessCom(raw);
    expect(game.moves.map((move) => move.san)).toEqual(['f3', 'e5', 'g4', 'Qh4#']);
    expect(playerColor(game, 'Bob')).toBe('b');
    expect(playerColor(game, 'Alice')).toBe('w');
    expect(resultLabel(game.result)).toBe('Black won');
  });
});
