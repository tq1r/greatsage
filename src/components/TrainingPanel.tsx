import { Check, ChevronRight, Eye, Lightbulb, Puzzle as PuzzleIcon, RefreshCw, Sparkles, Target, Trophy, X } from 'lucide-react';
import { Chess } from 'chess.js';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChessBoard } from './ChessBoard';
import { PlayerBar } from './PlayerBar';
import { minePuzzles, mergePuzzles, type Puzzle } from '../lib/puzzles';
import { reviewFromChessCom, sampleReview } from '../lib/review';
import { scoreMoves } from '../lib/sagebrain';
import type { ChessComGame, Color } from '../types';

interface TrainingPanelProps {
  games: ChessComGame[];
  username: string;
  onToast: (message: string) => void;
}

type AttemptState = 'solving' | 'solved' | 'wrong';

const HINT_LABELS = ['Hint 1 · the idea', 'Hint 2 · the piece', 'Hint 3 · the square'];

export function TrainingPanel({ games, username, onToast }: TrainingPanelProps) {
  const [puzzles, setPuzzles] = useState<Puzzle[]>([]);
  const [index, setIndex] = useState(0);
  const [hintLevel, setHintLevel] = useState(0);
  const [attempt, setAttempt] = useState<AttemptState>('solving');
  const [message, setMessage] = useState('');
  const [mining, setMining] = useState(false);
  const [solvedCount, setSolvedCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<'none' | 'flash-wrong'>('none');
  const miningToken = useRef(0);

  const puzzle = puzzles[index] || null;
  const orientation: Color = puzzle ? puzzle.sideToMove : 'w';

  const mineGame = useCallback((reviewSource: ChessComGame | 'sample') => {
    const token = ++miningToken.current;
    setMining(true);
    setMessage('');
    window.setTimeout(() => {
      if (miningToken.current !== token) return;
      try {
        const review = reviewSource === 'sample' ? sampleReview() : reviewFromChessCom(reviewSource);
        const found = minePuzzles(review, reviewSource === 'sample' ? undefined : username);
        if (!found.length) {
          setMessage(`No clear teaching moments found in this game yet — try another one.`);
        } else {
          setPuzzles((current) => mergePuzzles([found, current]));
          setIndex(0);
          onToast(`${found.length} puzzle${found.length === 1 ? '' : 's'} mined from ${review.source === 'sample' ? 'the sample game' : review.opening}.`);
        }
      } catch {
        setMessage('This game could not be mined. Try another one.');
      } finally {
        if (miningToken.current === token) setMining(false);
      }
    }, 30);
  }, [username, onToast]);

  // Seed the workspace with puzzles from the built-in sample game on first load.
  useEffect(() => {
    const review = sampleReview();
    const found = minePuzzles(review, undefined, 4);
    setPuzzles(found);
    setIndex(0);
  }, []);

  const resetPuzzle = () => {
    setHintLevel(0);
    setAttempt('solving');
    setMessage('');
    setSelectedSquare(null);
    setFeedback('none');
  };

  const nextPuzzle = () => {
    const nextIndex = index + 1 < puzzles.length ? index + 1 : 0;
    setIndex(nextIndex);
    resetPuzzle();
  };

  const showNextHint = () => {
    setHintLevel((level) => Math.min(level + 1, puzzle ? puzzle.hints.length : 0));
  };

  const revealSolution = () => {
    if (!puzzle) return;
    setAttempt('solved');
    setStreak(0);
    setMessage(`The move was ${puzzle.solutionSan}. ${puzzle.explanation}`);
  };

  const tryMove = useCallback((from: string, to: string) => {
    if (!puzzle || attempt === 'solved') return;
    const chess = new Chess(puzzle.fen);
    try {
      const made = chess.move({ from, to, promotion: 'q' });
      const uci = `${from}${to}${made.promotion && made.promotion !== 'q' ? made.promotion : ''}`;
      let correct = made.san === puzzle.solutionSan;
      if (!correct) {
        // Deeper check only when the move is not the stored solution.
        const scored = scoreMoves(puzzle.fen, 1);
        const bestScore = scored[0]?.score ?? 0;
        const played = scored.find((m) => m.uci === uci);
        correct = Boolean(played && played.score >= bestScore - 40);
      }
      if (correct) {
        setAttempt('solved');
        setSolvedCount((count) => count + 1);
        setStreak((value) => value + 1);
        setMessage(`Correct! ${made.san} — ${puzzle.explanation}`);
      } else {
        setAttempt('wrong');
        setStreak(0);
        setFeedback('flash-wrong');
        window.setTimeout(() => setFeedback('none'), 700);
        setMessage(`${made.san} is not the strongest idea here. ${puzzle.hints[Math.min(hintLevel, puzzle.hints.length - 1)]}`);
      }
    } catch {
      setAttempt('wrong');
      setStreak(0);
      setFeedback('flash-wrong');
      window.setTimeout(() => setFeedback('none'), 700);
      setMessage('That move is not possible in this position. Try again, or take a hint.');
      window.setTimeout(() => setAttempt('solving'), 50);
    }
  }, [puzzle, attempt, hintLevel]);

  const handleSquare = (square: string) => {
    if (!puzzle || attempt === 'solved') return;
    const chess = new Chess(puzzle.fen);
    if (selectedSquare) {
      const legal = chess.moves({ square: selectedSquare as Parameters<Chess['moves']>[0]['square'], verbose: true });
      if (legal.some((move) => move.to === square)) {
        tryMove(selectedSquare, square);
        return;
      }
    }
    const piece = chess.get(square as Parameters<Chess['get']>[0]);
    setSelectedSquare(piece && piece.color === puzzle.sideToMove ? square : null);
  };

  const legalTargets = useMemo(() => {
    if (!puzzle || attempt === 'solved' || !selectedSquare) return [];
    const chess = new Chess(puzzle.fen);
    return chess.moves({ square: selectedSquare as Parameters<Chess['moves']>[0]['square'], verbose: true }).map((m) => m.to);
  }, [puzzle, attempt, selectedSquare]);

  const revealArrow = attempt === 'solved' && puzzle ? puzzle.solutionUci : null;
  const lastMove = null;
  const topColor: Color = orientation === 'w' ? 'b' : 'w';

  const gameOptions = useMemo(() => games.slice(0, 8).map((game) => ({
    id: game.id,
    label: `${game.white.username} vs ${game.black.username}`,
    detail: game.timeClass,
  })), [games]);

  return (
    <>
      <section className="game-heading practice-heading">
        <div className="game-heading__copy">
          <div className="eyebrow"><PuzzleIcon size={12} /> PUZZLES FROM YOUR GAMES</div>
          <h1>Find what you missed.</h1>
          <p>Sage replays your own games, finds the moments where a stronger move existed, and hands them back to you as puzzles — with hints that teach, not tell.</p>
        </div>
        <div className="training-stats">
          <span><Trophy size={14} /> {solvedCount} solved</span>
          <span><Sparkles size={14} /> {streak} streak</span>
        </div>
      </section>

      <div className="practice-settings training-source">
        <div className="setting-group">
          <span className="setting-label">MINE A GAME</span>
          <div className="segmented training-games">
            <button className={mining ? 'mining' : ''} onClick={() => mineGame('sample')} disabled={mining}>Sample<small>Morphy 1858</small></button>
            {gameOptions.map((game) => (
              <button key={game.id} onClick={() => mineGame(games.find((g) => g.id === game.id)!)} disabled={mining} title={game.label}>
                {game.label.split(' ')[0]}<small>{game.detail}</small>
              </button>
            ))}
          </div>
          {!games.length && <span className="training-sync-note">Connect Chess.com to mine your own games.</span>}
        </div>
      </div>

      {mining && (
        <div className="training-mining"><RefreshCw className="spin" size={16} /> Sage Brain is replaying the game and looking for teaching moments…</div>
      )}

      {!puzzle ? (
        <div className="training-empty">
          <PuzzleIcon size={26} />
          <h2>No puzzles loaded</h2>
          <p>{message || 'Pick a game above, and the Sage Brain will turn your critical moments into puzzles.'}</p>
        </div>
      ) : (
        <div className="review-layout">
          <section className="board-column">
            <div className={`board-card ${feedback === 'flash-wrong' ? 'board-card--shake' : ''}`}>
              <PlayerBar
                name={puzzle.sourceLabel}
                color={topColor}
                active={false}
                subtitle={`${topColor === 'w' ? 'White' : 'Black'} · puzzle ${index + 1} of ${puzzles.length}`}
              />
              <div className="board-stage">
                <ChessBoard
                  fen={puzzle.fen}
                  orientation={orientation}
                  interactive={attempt !== 'solved'}
                  selectedSquare={selectedSquare}
                  legalTargets={legalTargets}
                  lastMove={lastMove}
                  bestMove={revealArrow}
                  onSquareClick={handleSquare}
                  onPieceDrop={tryMove}
                  ariaLabel={`Training puzzle: ${puzzle.theme}`}
                />
              </div>
              <PlayerBar
                name="You"
                color={orientation}
                active={attempt !== 'solved'}
                subtitle={`${orientation === 'w' ? 'White' : 'Black'} to move — find the strongest move`}
              />
              <div className="board-toolbar">
                <span><Target size={14} /> {puzzle.theme} · worth about {(puzzle.gainCp / 100).toFixed(1)} pawns</span>
                <div><button onClick={revealSolution}><Eye size={15} /> Reveal</button></div>
              </div>
            </div>
          </section>

          <aside className="coach-panel">
            <header className="coach-panel__header">
              <div className="coach-panel__title">
                <div className="sage-orb"><Lightbulb size={19} /></div>
                <div>
                  <h2>Hint ladder</h2>
                  <span>{hintLevel} of {puzzle.hints.length} hints used</span>
                </div>
              </div>
              <span className="local-badge">SAGE BRAIN</span>
            </header>
            <div className="coach-panel__scroll">
              <section className="evaluation-summary">
                <div>
                  <span className="eyebrow">THE MOMENT</span>
                  <strong>{puzzle.context}</strong>
                </div>
              </section>

              <div className="coach-tags">
                <span>{puzzle.theme}</span>
                <span>{puzzle.sideToMove === 'w' ? 'White to move' : 'Black to move'}</span>
                <span>+{(puzzle.gainCp / 100).toFixed(1)} pawns</span>
              </div>

              {puzzle.hints.slice(0, hintLevel).map((hint, i) => (
                <section className={`insight-card ${i === hintLevel - 1 ? 'insight-card--highlight' : ''}`} key={i}>
                  <div className="insight-card__heading">
                    <div className="insight-icon insight-icon--green"><Lightbulb size={17} /></div>
                    <div>
                      <span className="eyebrow">{HINT_LABELS[i]}</span>
                      <h3>{hint}</h3>
                    </div>
                  </div>
                </section>
              ))}

              {attempt !== 'solved' && (
                <button className="button button--primary button--full" onClick={showNextHint} disabled={hintLevel >= puzzle.hints.length}>
                  <Lightbulb size={16} />
                  {hintLevel >= puzzle.hints.length ? 'All hints shown — you have the square, now play it' : `Take ${HINT_LABELS[hintLevel]}`}
                </button>
              )}

              {message && (
                <section className={`coach-message ${attempt === 'solved' ? 'coach-message--success' : attempt === 'wrong' ? 'coach-message--wrong' : ''}`}>
                  <div className="coach-message__icon">{attempt === 'solved' ? <Check size={16} /> : attempt === 'wrong' ? <X size={16} /> : <Sparkles size={16} />}</div>
                  <p>{message}</p>
                </section>
              )}

              {attempt === 'solved' && (
                <div className="training-next">
                  <button className="button button--primary button--full" onClick={nextPuzzle}>
                    Next puzzle <ChevronRight size={16} />
                  </button>
                </div>
              )}

              <section className="coach-principle">
                <Lightbulb size={16} />
                <p><strong>Sage’s rule:</strong> before every move, ask “is anything hanging — for either side?” That one habit catches most of these puzzles.</p>
              </section>
            </div>
            <footer className="coach-panel__footer">
              <button className="button button--secondary" onClick={revealSolution} disabled={attempt === 'solved'}>
                <Eye size={16} /> Reveal solution
              </button>
              <span><Sparkles size={12} /> Sage Brain · material &amp; tactics · runs locally</span>
            </footer>
          </aside>
        </div>
      )}
    </>
  );
}
