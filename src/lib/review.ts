import { Chess } from 'chess.js';
import type { ChessComGame, ReviewGame } from '../types';

export const SAMPLE_PGN = `[Event "Paris Opera House"]
[Site "Paris FRA"]
[Date "1858.11.02"]
[Round "?"]
[White "Paul Morphy"]
[Black "Duke Karl Count Isouard"]
[Result "1-0"]
[ECO "C41"]
[Opening "Philidor Defense: Nimzowitsch Variation"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6
7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7
12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8
17. Rd8# 1-0`;

function titleFromEcoUrl(value?: string): string {
  if (!value) return '';
  const slug = value.split('/openings/').pop();
  if (!slug) return '';
  return decodeURIComponent(slug)
    .replace(/[-_]/g, ' ')
    .replace(/\.\.\..*$/, '')
    .replace(/\b\d+\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatDate(endTime?: number, headerDate?: string): string {
  if (endTime) {
    return new Intl.DateTimeFormat('en', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(endTime * 1000));
  }
  if (headerDate && !headerDate.includes('?')) {
    const parsed = new Date(headerDate.replace(/\./g, '-'));
    if (!Number.isNaN(parsed.getTime())) {
      return new Intl.DateTimeFormat('en', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(parsed);
    }
  }
  return 'Date unknown';
}

export function reviewFromChessCom(game: ChessComGame): ReviewGame {
  const chess = new Chess();
  chess.loadPgn(game.pgn, { strict: false });
  const headers = chess.getHeaders();
  const moves = chess.history({ verbose: true });
  const startFen = moves[0]?.before || new Chess().fen();

  return {
    id: game.id,
    source: 'chesscom',
    white: game.white,
    black: game.black,
    result: headers.Result || '*',
    date: formatDate(game.endTime, headers.UTCDate || headers.Date),
    timeClass: game.timeClass,
    timeControl: game.timeControl,
    opening: headers.Opening || titleFromEcoUrl(game.eco) || (headers.ECO ? `ECO ${headers.ECO}` : 'Chess game'),
    url: game.url,
    pgn: game.pgn,
    fens: [startFen, ...moves.map((move) => move.after)],
    moves,
  };
}

export function sampleReview(): ReviewGame {
  const chess = new Chess();
  chess.loadPgn(SAMPLE_PGN);
  const headers = chess.getHeaders();
  const moves = chess.history({ verbose: true });
  return {
    id: 'sample-opera-game',
    source: 'sample',
    white: { username: 'Paul Morphy', rating: undefined },
    black: { username: 'Duke Karl / Count Isouard', rating: undefined },
    result: '1-0',
    date: formatDate(undefined, headers.Date),
    timeClass: 'classic',
    timeControl: '—',
    opening: headers.Opening || 'Philidor Defense',
    pgn: SAMPLE_PGN,
    fens: [moves[0]?.before || new Chess().fen(), ...moves.map((move) => move.after)],
    moves,
  };
}

export function playerColor(game: ReviewGame | null, username?: string): 'w' | 'b' {
  if (!game || !username) return 'w';
  return game.black.username.toLowerCase() === username.toLowerCase() ? 'b' : 'w';
}

export function resultLabel(result: string): string {
  if (result === '1-0') return 'White won';
  if (result === '0-1') return 'Black won';
  if (result === '1/2-1/2') return 'Draw';
  return 'Game complete';
}
