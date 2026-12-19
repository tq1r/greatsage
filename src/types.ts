import type { Move } from 'chess.js';

export type Color = 'w' | 'b';
export type AppView = 'review' | 'training' | 'live' | 'practice';

export interface ChessComPlayer {
  username: string;
  rating?: number;
  result?: string;
  avatar?: string;
}

export interface ChessComGame {
  id: string;
  url: string;
  pgn: string;
  endTime: number;
  timeClass: string;
  timeControl: string;
  rated: boolean;
  rules: string;
  white: ChessComPlayer;
  black: ChessComPlayer;
  eco?: string;
}

export interface ChessComProfile {
  username: string;
  name?: string;
  avatar?: string;
  title?: string;
  url?: string;
  followers?: number;
}

export interface ReviewGame {
  id: string;
  source: 'chesscom' | 'sample';
  white: ChessComPlayer;
  black: ChessComPlayer;
  result: string;
  date: string;
  timeClass: string;
  timeControl: string;
  opening: string;
  url?: string;
  pgn: string;
  fens: string[];
  moves: Move[];
}

export interface EngineLine {
  multipv: number;
  depth: number;
  scoreCp: number | null;
  mate: number | null;
  pv: string[];
  sanLine: string[];
}

export interface PositionAnalysis {
  fen: string;
  bestMove: string;
  lines: EngineLine[];
  depth: number;
  whiteEval: number;
  mate: number | null;
}

export interface CoachNote {
  headline: string;
  summary: string;
  bestMoveTitle: string;
  bestMoveText: string;
  opponentTitle: string;
  opponentText: string;
  tags: string[];
}

export interface PracticeSettings {
  color: Color;
  depth: number;
  label: string;
}
