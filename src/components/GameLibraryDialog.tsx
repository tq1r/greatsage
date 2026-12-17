import { CalendarDays, ChevronRight, Clock3, LoaderCircle, Search, Swords, Trophy } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatTimeControl, resultForPlayer } from '../lib/chesscom';
import type { ChessComGame } from '../types';

interface GameLibraryDialogProps {
  games: ChessComGame[];
  username: string;
  selectedId?: string;
  loadingEarlier: boolean;
  canLoadEarlier: boolean;
  onSelect: (game: ChessComGame) => void;
  onLoadEarlier: () => void;
}

export function GameLibraryDialog({ games, username, selectedId, loadingEarlier, canLoadEarlier, onSelect, onLoadEarlier }: GameLibraryDialogProps) {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const search = query.toLowerCase().trim();
    if (!search) return games;
    return games.filter((game) => [
      game.white.username,
      game.black.username,
      game.timeClass,
      game.eco,
      game.pgn.match(/\[Opening "([^"]+)/)?.[1],
    ].filter(Boolean).join(' ').toLowerCase().includes(search));
  }, [games, query]);

  return (
    <div className="library">
      <div className="library__toolbar">
        <div className="search-field">
          <Search size={17} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search player, opening, or time control" />
        </div>
        <span>{games.length} games</span>
      </div>
      <div className="library__list">
        {filtered.map((game) => {
          const result = resultForPlayer(game, username);
          const opponent = game.white.username.toLowerCase() === username.toLowerCase() ? game.black : game.white;
          const opening = game.pgn.match(/\[Opening "([^"]+)/)?.[1]?.split(':')[0] || game.timeClass;
          const date = game.endTime
            ? new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(game.endTime * 1000))
            : '—';
          return (
            <button
              className={`library-game ${selectedId === game.id ? 'library-game--selected' : ''}`}
              key={game.id}
              onClick={() => onSelect(game)}
            >
              <span className={`result-mark result-mark--${result}`}>
                {result === 'win' ? 'W' : result === 'loss' ? 'L' : result === 'draw' ? 'D' : '•'}
              </span>
              <span className="library-game__main">
                <strong>vs {opponent.username}</strong>
                <small>{opening}</small>
              </span>
              <span className="library-game__meta">
                <span><Clock3 size={12} /> {formatTimeControl(game.timeControl)}</span>
                <span><CalendarDays size={12} /> {date}</span>
              </span>
              <span className="library-game__ratings">
                {game.white.rating || '—'} / {game.black.rating || '—'}
              </span>
              <ChevronRight className="library-game__chevron" size={17} />
            </button>
          );
        })}
        {filtered.length === 0 && (
          <div className="empty-state">
            <Search size={26} />
            <strong>No matching games</strong>
            <p>Try another player name or opening.</p>
          </div>
        )}
      </div>
      {canLoadEarlier && !query && (
        <button className="button button--secondary button--full library__more" onClick={onLoadEarlier} disabled={loadingEarlier}>
          {loadingEarlier ? <LoaderCircle className="spin" size={16} /> : <Trophy size={16} />}
          {loadingEarlier ? 'Loading archive…' : 'Load an earlier month'}
        </button>
      )}
      <div className="library__footnote"><Swords size={14} /> Select any completed game to open it in the analysis room.</div>
    </div>
  );
}
