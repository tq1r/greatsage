import { Chess } from 'chess.js';
import type { Color, EngineLine, PositionAnalysis } from '../types';

interface PendingRequest {
  id: number;
  fen: string;
  depth: number;
  multiPv: number;
  resolve: (analysis: PositionAnalysis) => void;
  reject: (error: Error) => void;
  lines: Map<number, EngineLine>;
}

function toWhiteScore(scoreCp: number | null, mate: number | null, turn: Color) {
  const sign = turn === 'w' ? 1 : -1;
  return {
    whiteEval: (scoreCp ?? 0) * sign,
    mate: mate === null ? null : mate * sign,
  };
}

export function pvToSan(fen: string, pv: string[]): string[] {
  const chess = new Chess(fen);
  const sans: string[] = [];
  for (const uci of pv.slice(0, 10)) {
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4] : undefined;
    try {
      const move = chess.move({ from, to, promotion });
      sans.push(move.san);
    } catch {
      break;
    }
  }
  return sans;
}

export function formatEval(cp: number, mate?: number | null): string {
  if (mate !== null && mate !== undefined) {
    if (mate === 0) return 'M0';
    return `M${Math.abs(mate)}`;
  }
  const value = cp / 100;
  return `${value > 0 ? '+' : ''}${value.toFixed(1)}`;
}

export function evalToWhitePercent(cp: number, mate: number | null): number {
  if (mate !== null) return mate > 0 ? 96 : 4;
  return Math.max(4, Math.min(96, 50 + 50 * (2 / (1 + Math.exp(-cp / 320)) - 1)));
}

export class StockfishService {
  private worker: Worker | null = null;
  private readyPromise: Promise<void> | null = null;
  private resolveReady: (() => void) | null = null;
  private active: PendingRequest | null = null;
  private pending: PendingRequest | null = null;
  private nextId = 1;
  private disposed = false;

  private ensureWorker() {
    if (this.worker) return;
    const base = import.meta.env.BASE_URL || '/';
    this.worker = new Worker(`${base}stockfish/stockfish-19-lite-single.js`);
    this.worker.onmessage = (event: MessageEvent<string>) => this.handleMessage(String(event.data));
    this.worker.onerror = () => {
      const error = new Error('The local chess engine could not start.');
      this.active?.reject(error);
      this.pending?.reject(error);
      this.active = null;
      this.pending = null;
      this.resolveReady?.();
    };
  }

  init(): Promise<void> {
    if (this.readyPromise) return this.readyPromise;
    this.ensureWorker();
    this.readyPromise = new Promise((resolve) => {
      this.resolveReady = resolve;
    });
    this.worker?.postMessage('uci');
    this.worker?.postMessage('setoption name MultiPV value 3');
    this.worker?.postMessage('isready');
    return this.readyPromise;
  }

  private handleMessage(line: string) {
    if (line === 'readyok') this.resolveReady?.();

    if (line.startsWith('info ') && line.includes(' pv ') && this.active) {
      const depth = Number(line.match(/\bdepth (\d+)/)?.[1] || 0);
      const multipv = Number(line.match(/\bmultipv (\d+)/)?.[1] || 1);
      const cp = line.match(/\bscore cp (-?\d+)/)?.[1];
      const mate = line.match(/\bscore mate (-?\d+)/)?.[1];
      const pv = line.split(' pv ')[1]?.trim().split(/\s+/) || [];
      if (pv.length) {
        this.active.lines.set(multipv, {
          multipv,
          depth,
          scoreCp: cp === undefined ? null : Number(cp),
          mate: mate === undefined ? null : Number(mate),
          pv,
          sanLine: pvToSan(this.active.fen, pv),
        });
      }
    }

    if (line.startsWith('bestmove ')) {
      const finished = this.active;
      if (!finished) return;
      const bestMove = line.split(/\s+/)[1] || '';
      const lines = [...finished.lines.values()].sort((a, b) => a.multipv - b.multipv);
      const top = lines[0];
      const turn = finished.fen.split(' ')[1] as Color;
      const terminal = new Chess(finished.fen);
      let score: { whiteEval: number; mate: number | null };
      if (terminal.isCheckmate()) {
        const mate = turn === 'w' ? -1 : 1;
        score = { whiteEval: mate * 10000, mate };
      } else if (terminal.isDraw()) {
        score = { whiteEval: 0, mate: null };
      } else {
        score = toWhiteScore(top?.scoreCp ?? 0, top?.mate ?? null, turn);
      }
      finished.resolve({
        fen: finished.fen,
        bestMove,
        lines,
        depth: top?.depth || 0,
        whiteEval: score.whiteEval,
        mate: score.mate,
      });
      this.active = null;
      if (this.pending && !this.disposed) {
        const next = this.pending;
        this.pending = null;
        this.start(next);
      }
    }
  }

  private start(request: PendingRequest) {
    this.active = request;
    const threadCount = typeof navigator !== 'undefined' && navigator.hardwareConcurrency
      ? Math.min(2, Math.max(1, Math.floor(navigator.hardwareConcurrency / 4)))
      : 1;
    this.worker?.postMessage(`setoption name Threads value ${threadCount}`);
    this.worker?.postMessage(`setoption name MultiPV value ${request.multiPv}`);
    this.worker?.postMessage(`position fen ${request.fen}`);
    this.worker?.postMessage(`go depth ${request.depth}`);
  }

  analyze(fen: string, depth = 14, multiPv = 3): Promise<PositionAnalysis> {
    if (this.disposed) return Promise.reject(new Error('Engine has been stopped.'));
    return this.init().then(() => new Promise((resolve, reject) => {
      const request: PendingRequest = {
        id: this.nextId++,
        fen,
        depth,
        multiPv,
        resolve,
        reject,
        lines: new Map(),
      };
      if (this.active) {
        this.pending?.reject(new Error('Analysis superseded by a newer position.'));
        this.pending = request;
        this.worker?.postMessage('stop');
      } else {
        this.start(request);
      }
    }));
  }

  newGame() {
    this.active?.reject(new Error('Engine reset.'));
    this.pending?.reject(new Error('Engine reset.'));
    this.active = null;
    this.pending = null;
    this.worker?.postMessage('stop');
    this.worker?.postMessage('ucinewgame');
    this.worker?.postMessage('isready');
  }

  dispose() {
    this.disposed = true;
    this.worker?.postMessage('stop');
    this.worker?.terminate();
    this.worker = null;
    this.active?.reject(new Error('Engine stopped.'));
    this.pending?.reject(new Error('Engine stopped.'));
    this.active = null;
    this.pending = null;
  }
}

export function fallbackAnalysis(fen: string): PositionAnalysis {
  const chess = new Chess(fen);
  const values = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  const moves = chess.moves({ verbose: true });
  const scored = moves.map((move) => {
    let score = 0;
    if (move.captured) score += values[move.captured] - values[move.piece] / 10;
    if (move.san.includes('#')) score += 100000;
    else if (move.san.includes('+')) score += 45;
    if (move.flags.includes('k') || move.flags.includes('q')) score += 35;
    if (['d4', 'd5', 'e4', 'e5'].includes(move.to)) score += 24;
    if ((move.piece === 'n' || move.piece === 'b') && ['c3', 'f3', 'c6', 'f6'].includes(move.to)) score += 18;
    return { move, score };
  }).sort((a, b) => b.score - a.score);

  const best = scored[0]?.move;
  const turn = chess.turn();
  if (chess.isCheckmate()) {
    const mate = turn === 'w' ? -1 : 1;
    return {
      fen,
      bestMove: '',
      lines: [],
      depth: 1,
      whiteEval: mate * 10000,
      mate,
    };
  }
  if (chess.isDraw()) {
    return { fen, bestMove: '', lines: [], depth: 1, whiteEval: 0, mate: null };
  }
  return {
    fen,
    bestMove: best ? `${best.from}${best.to}${best.promotion || ''}` : '',
    lines: best ? [{
      multipv: 1,
      depth: 1,
      scoreCp: turn === 'w' ? scored[0].score : -scored[0].score,
      mate: best.san.includes('#') ? 1 : null,
      pv: [`${best.from}${best.to}${best.promotion || ''}`],
      sanLine: [best.san],
    }] : [],
    depth: 1,
    whiteEval: turn === 'w' ? scored[0]?.score || 0 : -(scored[0]?.score || 0),
    mate: best?.san.includes('#') ? 1 : null,
  };
}
