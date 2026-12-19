import { Clipboard, CornerUpLeft, FlipHorizontal2, Lightbulb, Radio, RotateCcw, Sparkles, Undo2 } from 'lucide-react';
import { Chess } from 'chess.js';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ChessBoard } from './ChessBoard';
import { PlayerBar } from './PlayerBar';
import { buildLiveAdvice, buildPgn, materialSnapshot, type LiveAdvice } from '../lib/livecoach';
import type { Color } from '../types';

interface LiveCoachPanelProps {
  onToast: (message: string) => void;
}

const MOVE_NUMBER = (ply: number) => Math.floor(ply / 2) + 1;

export function LiveCoachPanel({ onToast }: LiveCoachPanelProps) {
  const chessRef = useRef(new Chess());
  const [fen, setFen] = useState(() => chessRef.current.fen());
  const [moves, setMoves] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [orientation, setOrientation] = useState<Color>('w');
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [advice, setAdvice] = useState<LiveAdvice | null>(null);
  const [thinking, setThinking] = useState(false);
  const [note, setNote] = useState('');
  const [invalid, setInvalid] = useState(false);

  const snapshot = useMemo(() => materialSnapshot(fen), [fen]);
  const chess = chessRef.current;
  const turn: Color = chess.turn();
  const turnLabel = chess.isCheckmate()
    ? 'Checkmate'
    : chess.isDraw()
      ? 'Draw'
      : `${turn === 'w' ? 'White' : 'Black'} to move${chess.inCheck() ? ' — in check' : ''}`;

  const commit = useCallback((made: { from: string; to: string; san: string }) => {
    setFen(chessRef.current.fen());
    setMoves((history) => [...history, made.san]);
    setLastMove({ from: made.from, to: made.to });
    setAdvice(null);
    setNote('');
    setSelectedSquare(null);
  }, []);

  const tryMove = useCallback((from: string, to: string) => {
    const instance = chessRef.current;
    try {
      const made = instance.move({ from, to, promotion: 'q' });
      commit(made);
    } catch {
      setInvalid(true);
      window.setTimeout(() => setInvalid(false), 450);
      setNote('That move is not legal here — mirror the move your opponent actually played.');
    }
  }, [commit]);

  const handleSquare = useCallback((square: string) => {
    const instance = chessRef.current;
    if (selectedSquare) {
      const legal = instance.moves({ square: selectedSquare as Parameters<Chess['moves']>[0]['square'], verbose: true });
      if (legal.some((move) => move.to === square)) {
        tryMove(selectedSquare, square);
        return;
      }
    }
    const piece = instance.get(square as Parameters<Chess['get']>[0]);
    setSelectedSquare(piece ? square : null);
  }, [selectedSquare, tryMove]);

  const legalTargets = useMemo(() => {
    if (!selectedSquare) return [];
    return chessRef.current
      .moves({ square: selectedSquare as Parameters<Chess['moves']>[0]['square'], verbose: true })
      .map((m) => m.to);
  }, [selectedSquare]);

  const undo = () => {
    const instance = chessRef.current;
    if (!instance.undo()) return;
    const history = instance.history({ verbose: true });
    const previous = history[history.length - 1];
    setFen(instance.fen());
    setMoves(instance.history());
    setLastMove(previous ? { from: previous.from, to: previous.to } : null);
    setAdvice(null);
    setNote('');
    setSelectedSquare(null);
  };

  const reset = () => {
    chessRef.current = new Chess();
    setFen(chessRef.current.fen());
    setMoves([]);
    setLastMove(null);
    setAdvice(null);
    setNote('');
    setSelectedSquare(null);
  };

  const askSage = () => {
    const currentFen = chessRef.current.fen();
    const instance = chessRef.current;
    if (instance.isGameOver()) {
      setAdvice(buildLiveAdvice(currentFen));
      return;
    }
    setThinking(true);
    setNote('');
    window.setTimeout(() => {
      try {
        setAdvice(buildLiveAdvice(currentFen));
      } catch {
        setNote('Sage Brain could not read this position. Undo the last move and try again.');
      } finally {
        setThinking(false);
      }
    }, 30);
  };

  const copyPgn = async () => {
    if (!moves.length) {
      onToast('Mirror at least one move before exporting.');
      return;
    }
    const pgn = buildPgn(moves);
    try {
      await navigator.clipboard.writeText(pgn);
      onToast('PGN copied — paste it into Game review for a full Stockfish post-mortem.');
    } catch {
      onToast('Clipboard access was blocked — select and copy from the log instead.');
      setNote(pgn);
    }
  };

  const topColor: Color = orientation === 'w' ? 'b' : 'w';
  const bestArrow = advice?.best?.uci || null;

  return (
    <>
      <section className="game-heading practice-heading">
        <div className="game-heading__copy">
          <div className="eyebrow"><Radio size={12} /> LIVE COACH</div>
          <h1>Coaching while the game is on.</h1>
          <p>Play your real match somewhere else. Mirror each move here, and when you want a second opinion, ask — the Sage Brain answers instantly, with hints that teach instead of telling.</p>
        </div>
        <div className="training-stats">
          <span><Sparkles size={14} /> {moves.length} moves mirrored</span>
          <span><Lightbulb size={14} /> {snapshot.score === 0 ? 'material level' : snapshot.score > 0 ? 'White ahead' : 'Black ahead'}</span>
        </div>
      </section>

      <div className="practice-settings training-source">
        <div className="setting-group">
          <span className="setting-label">MIRROR THE GAME</span>
          <div className="segmented training-games">
            <button onClick={undo} disabled={!moves.length} title="Take back the last mirrored move"><Undo2 size={14} /> Undo</button>
            <button onClick={reset} disabled={!moves.length}><RotateCcw size={14} /> Reset</button>
            <button onClick={() => setOrientation((value) => (value === 'w' ? 'b' : 'w'))}><FlipHorizontal2 size={14} /> Flip</button>
            <button onClick={copyPgn} disabled={!moves.length}><Clipboard size={14} /> Copy PGN</button>
            <button onClick={askSage} className={thinking ? 'mining' : ''} disabled={thinking}>
              <Lightbulb size={14} /> {thinking ? 'Sage is thinking…' : 'Ask Sage'}
            </button>
          </div>
          <span className="training-sync-note">Click or drag to mirror each move as it is played in your real game. Advice stays off until you ask — nothing runs while you think.</span>
        </div>
      </div>

      <div className="review-layout">
        <section className="board-column">
          <div className={`board-card ${invalid ? 'board-card--shake' : ''}`}>
            <PlayerBar
              name={topColor === 'w' ? 'White' : 'Black'}
              color={topColor}
              active={!chess.isGameOver() && turn === topColor}
              subtitle={`${moves.length} moves${moves.length ? ` · ${MOVE_NUMBER(moves.length - 1)} ${moves[moves.length - 1]} last` : ' · start position'}`}
            />
            <div className="board-stage">
              <ChessBoard
                fen={fen}
                orientation={orientation}
                interactive
                selectedSquare={selectedSquare}
                legalTargets={legalTargets}
                lastMove={lastMove}
                bestMove={bestArrow}
                onSquareClick={handleSquare}
                onPieceDrop={tryMove}
                ariaLabel="Live coaching board"
              />
            </div>
            <PlayerBar
              name={turn === 'w' ? 'White' : 'Black'}
              color={turn}
              active={!chess.isGameOver()}
              subtitle={turnLabel}
            />
            <div className="board-toolbar">
              <span>
                Material · White {Math.round(snapshot.white / 100)} — {Math.round(snapshot.black / 100)} Black
                {chess.inCheck() ? ' · check!' : ''}
              </span>
              <span className="local-badge"><Clipboard size={12} /> on-demand advice</span>
            </div>
          </div>
        </section>

        <aside className="coach-panel">
          <header className="coach-panel__header">
            <div className="coach-panel__title">
              <div className="sage-orb"><Lightbulb size={19} /></div>
              <div>
                <h2>Live advice</h2>
                <span>{advice ? 'Sage Brain · depth 2' : 'waiting for your question'}</span>
              </div>
            </div>
            <span className="local-badge">SAGE BRAIN</span>
          </header>
          <div className="coach-panel__scroll">
            {!advice && !thinking && (
              <section className="evaluation-summary">
                <div>
                  <span className="eyebrow">HOW THIS WORKS</span>
                  <strong>
                    Mirror the moves of your real match, then press Ask Sage whenever you want a
                    second opinion. Advice is instant and fully local — no engine wait, and nothing
                    whispers suggestions while you are thinking.
                  </strong>
                </div>
              </section>
            )}

            {thinking && (
              <div className="training-mining"><Sparkles className="spin" size={16} /> Sage Brain is reading the position…</div>
            )}

            {advice && (
              <>
                <section className={`evaluation-summary ${advice.best ? 'coach-message--success' : ''}`}>
                  <div>
                    <span className="eyebrow">SAGE SUGGESTS</span>
                    <strong>{advice.best ? `${advice.best.san} — ${advice.bestText}` : 'The game is already decided here.'}</strong>
                  </div>
                </section>

                <section className="insight-card">
                  <div className="insight-card__heading">
                    <div className="insight-icon insight-icon--green"><Sparkles size={17} /></div>
                    <div>
                      <span className="eyebrow">BOTTOM LINE</span>
                      <h3>{advice.summary}</h3>
                    </div>
                  </div>
                </section>

                <section className="insight-card">
                  <div className="insight-card__heading">
                    <div className="insight-icon"><Lightbulb size={17} /></div>
                    <div>
                      <span className="eyebrow">MATERIAL</span>
                      <h3>{advice.materialText}</h3>
                    </div>
                  </div>
                </section>

                {(advice.yourHanging.length > 0 || advice.theirHanging.length > 0) && (
                  <div className="coach-tags">
                    {advice.yourHanging.map((text) => <span key={`you-${text}`}>Yours undefended: {text}</span>)}
                    {advice.theirHanging.map((text) => <span key={`they-${text}`}>Theirs undefended: {text}</span>)}
                  </div>
                )}

                {advice.best && (
                  <section className="insight-card">
                    <div className="insight-card__heading">
                      <div className="insight-icon"><CornerUpLeft size={17} /></div>
                      <div>
                        <span className="eyebrow">IF YOU PLAY IT</span>
                        <h3>The arrow on the board shows the idea. The final call is always yours — a plan you believe in beats a move you copied.</h3>
                      </div>
                    </div>
                  </section>
                )}
              </>
            )}

            {note && (
              <section className="coach-message coach-message--wrong">
                <div className="coach-message__icon"><CornerUpLeft size={16} /></div>
                <p>{note}</p>
              </section>
            )}

            <section className="coach-principle">
              <Lightbulb size={16} />
              <p><strong>Sage’s rule:</strong> before every move, ask “is anything hanging — for either side?” Then check every check. The Ask Sage button is there to confirm your instinct, not replace it.</p>
            </section>
          </div>
          <footer className="coach-panel__footer">
            <button className="button button--primary button--full" onClick={askSage} disabled={thinking}>
              <Lightbulb size={16} /> Ask Sage
            </button>
            <span><Sparkles size={12} /> Sage Brain · runs locally · no engine wait</span>
          </footer>
        </aside>
      </div>
    </>
  );
}
