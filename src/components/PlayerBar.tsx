import { Bot, UserRound } from 'lucide-react';
import type { Color } from '../types';

interface PlayerBarProps {
  name: string;
  rating?: number;
  color: Color;
  active?: boolean;
  subtitle?: string;
  engine?: boolean;
  captured?: string[];
}

export function PlayerBar({ name, rating, color, active, subtitle, engine, captured = [] }: PlayerBarProps) {
  return (
    <div className={`player-bar ${active ? 'player-bar--active' : ''}`}>
      <div className={`player-avatar player-avatar--${color}`}>
        {engine ? <Bot size={19} /> : <UserRound size={18} />}
      </div>
      <div className="player-bar__identity">
        <div className="player-bar__name">
          <strong>{name}</strong>
          {rating && <span>{rating}</span>}
        </div>
        <small>{subtitle || (color === 'w' ? 'White' : 'Black')}</small>
      </div>
      {captured.length > 0 && <div className="player-bar__captured">{captured.join(' ')}</div>}
      {active && <span className="turn-dot" title="To move" />}
    </div>
  );
}
