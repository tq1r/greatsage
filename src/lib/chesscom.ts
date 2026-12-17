import type { ChessComGame, ChessComPlayer, ChessComProfile } from '../types';

const API = 'https://api.chess.com/pub';

interface RawPlayer {
  username?: string;
  rating?: number;
  result?: string;
  avatar?: string;
  '@id'?: string;
}

interface RawGame {
  url?: string;
  pgn?: string;
  end_time?: number;
  time_class?: string;
  time_control?: string;
  rated?: boolean;
  rules?: string;
  eco?: string;
  white?: RawPlayer;
  black?: RawPlayer;
}

function cleanPlayer(player: RawPlayer | undefined, fallback: string): ChessComPlayer {
  return {
    username: player?.username || fallback,
    rating: player?.rating,
    result: player?.result,
    avatar: player?.avatar,
  };
}

export function normalizeGame(raw: RawGame, index: number): ChessComGame | null {
  if (!raw.pgn) return null;
  const end = raw.end_time || 0;
  return {
    id: raw.url || `game-${end}-${index}`,
    url: raw.url || '',
    pgn: raw.pgn,
    endTime: end,
    timeClass: raw.time_class || 'standard',
    timeControl: raw.time_control || '—',
    rated: Boolean(raw.rated),
    rules: raw.rules || 'chess',
    white: cleanPlayer(raw.white, 'White'),
    black: cleanPlayer(raw.black, 'Black'),
    eco: raw.eco,
  };
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (response.status === 404) {
    throw new Error('That Chess.com player could not be found.');
  }
  if (response.status === 429) {
    throw new Error('Chess.com is receiving too many requests. Please try again in a moment.');
  }
  if (!response.ok) {
    throw new Error(`Chess.com request failed (${response.status}). Please try again.`);
  }
  return response.json() as Promise<T>;
}

export async function fetchChessComPlayer(usernameInput: string): Promise<{
  profile: ChessComProfile;
  games: ChessComGame[];
  archives: string[];
  archiveUrl: string | null;
}> {
  const username = usernameInput.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  if (!username) throw new Error('Enter a Chess.com username.');

  const [profile, archiveResponse] = await Promise.all([
    getJson<Record<string, unknown>>(`${API}/player/${encodeURIComponent(username)}`),
    getJson<{ archives?: string[] }>(`${API}/player/${encodeURIComponent(username)}/games/archives`),
  ]);

  const archives = archiveResponse.archives || [];
  const archiveUrl = archives.at(-1) || null;
  let games: ChessComGame[] = [];

  if (archiveUrl) {
    const month = await getJson<{ games?: RawGame[] }>(archiveUrl);
    games = (month.games || [])
      .map(normalizeGame)
      .filter((game): game is ChessComGame => game !== null && game.rules === 'chess')
      .sort((a, b) => b.endTime - a.endTime);
  }

  return {
    profile: {
      username: String(profile.username || username),
      name: typeof profile.name === 'string' ? profile.name : undefined,
      avatar: typeof profile.avatar === 'string' ? profile.avatar : undefined,
      title: typeof profile.title === 'string' ? profile.title : undefined,
      url: typeof profile.url === 'string' ? profile.url : undefined,
      followers: typeof profile.followers === 'number' ? profile.followers : undefined,
    },
    games,
    archives,
    archiveUrl,
  };
}

export async function fetchArchive(archiveUrl: string): Promise<ChessComGame[]> {
  const month = await getJson<{ games?: RawGame[] }>(archiveUrl);
  return (month.games || [])
    .map(normalizeGame)
    .filter((game): game is ChessComGame => game !== null && game.rules === 'chess')
    .sort((a, b) => b.endTime - a.endTime);
}

export function formatTimeControl(value: string): string {
  if (!value || value === '—') return 'Casual';
  const [base, increment] = value.split('+').map(Number);
  if (!Number.isFinite(base)) return value;
  const minutes = Math.max(1, Math.round(base / 60));
  return increment ? `${minutes} | ${increment}` : `${minutes} min`;
}

export function resultForPlayer(game: ChessComGame, username?: string): 'win' | 'loss' | 'draw' | 'unknown' {
  if (!username) return 'unknown';
  const lower = username.toLowerCase();
  const side = game.white.username.toLowerCase() === lower
    ? game.white
    : game.black.username.toLowerCase() === lower
      ? game.black
      : null;
  if (!side) return 'unknown';
  if (side.result === 'win') return 'win';
  if (['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient', 'draw'].includes(side.result || '')) return 'draw';
  return 'loss';
}
