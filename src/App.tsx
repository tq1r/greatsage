import {
  BookOpen,
  Check,
  ChevronRight,
  Clipboard,
  ExternalLink,
  FlipHorizontal2,
  Gamepad2,
  Library,
  Link2,
  Menu,
  Puzzle,
  Radio,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { Chess, type Move } from 'chess.js';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChessBoard, EvalBar } from './components/ChessBoard';
import { CoachPanel } from './components/CoachPanel';
import { ConnectDialog } from './components/ConnectDialog';
import { GameLibraryDialog } from './components/GameLibraryDialog';
import { LiveCoachPanel } from './components/LiveCoachPanel';
import { Logo } from './components/Logo';
import { Modal } from './components/Modal';
import { MoveList } from './components/MoveList';
import { PlayerBar } from './components/PlayerBar';
import { TrainingPanel } from './components/TrainingPanel';
import { buildCoachNote, quickPositionTip } from './lib/coach';
import { fetchArchive, fetchChessComPlayer, formatTimeControl } from './lib/chesscom';
import { evalToWhitePercent, fallbackAnalysis, formatEval, StockfishService } from './lib/engine';
import { playerColor, resultLabel, reviewFromChessCom, sampleReview } from './lib/review';
import type {
  AppView,
  ChessComGame,
  ChessComProfile,
  Color,
  PositionAnalysis,
  PracticeSettings,
  ReviewGame,
} from './types';

const DEPTH = 14;

export default function App() {
  const engineRef = useRef<StockfishService | null>(null);
  const analysisRequest = useRef(0);
  const practiceSession = useRef(0);
  const practiceAnalysisRequest = useRef(0);
  const analysisCache = useRef(new Map<string, PositionAnalysis>());

  const [engineReady, setEngineReady] = useState(false);
  const [view, setView] = useState<AppView>('review');
  const [connectOpen, setConnectOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState('');

  const [username, setUsername] = useState(() => localStorage.getItem('great-sage-username') || '');
  const [profile, setProfile] = useState<ChessComProfile | null>(null);
  const [games, setGames] = useState<ChessComGame[]>([]);
  const [archives, setArchives] = useState<string[]>([]);
  const [archiveCursor, setArchiveCursor] = useState(-1);
  const [loadingEarlier, setLoadingEarlier] = useState(false);

  const [review, setReview] = useState<ReviewGame>(() => sampleReview());
  const [currentPly, setCurrentPly] = useState(() => sampleReview().moves.length);
  const [orientation, setOrientation] = useState<Color>('w');
  const [analysis, setAnalysis] = useState<PositionAnalysis | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [hintVisible, setHintVisible] = useState(false);

  const [practiceSettings, setPracticeSettings] = useState<PracticeSettings>({ color: 'w', depth: 8, label: 'Club' });
  const [practiceOrientation, setPracticeOrientation] = useState<Color>('w');
  const [practiceGame, setPracticeGame] = useState(() => new Chess());
  const [practiceMoves, setPracticeMoves] = useState<Move[]>([]);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [practiceAnalysis, setPracticeAnalysis] = useState<PositionAnalysis | null>(null);
  const [practiceAnalysisLoading, setPracticeAnalysisLoading] = useState(false);
  const [practiceHintVisible, setPracticeHintVisible] = useState(false);
  const [sageThinking, setSageThinking] = useState(false);

  const currentFen = review.fens[currentPly] || review.fens[0];
  const userReviewColor = playerColor(review, username);
  const coachNote = useMemo(
    () => buildCoachNote(currentFen, analysis, userReviewColor, currentPly),
    [currentFen, analysis, userReviewColor, currentPly],
  );

  const practiceFen = practiceGame.fen();
  const practiceCoachNote = useMemo(() => {
    const note = buildCoachNote(practiceFen, practiceAnalysis, practiceSettings.color, practiceMoves.length);
    if (practiceGame.isGameOver()) {
      return {
        ...note,
        headline: practiceGame.isCheckmate() ? 'Checkmate — a lesson worth keeping.' : 'The practice game is drawn.',
        summary: quickPositionTip(practiceFen, practiceSettings.color),
        tags: ['Game complete', practiceGame.isCheckmate() ? 'Checkmate' : 'Draw', `${practiceMoves.length} moves`],
      };
    }
    return note;
  }, [practiceFen, practiceAnalysis, practiceSettings.color, practiceMoves.length, practiceGame]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 2800);
  }, []);

  useEffect(() => {
    if (typeof Worker === 'undefined') return;
    const service = new StockfishService();
    engineRef.current = service;
    service.init().then(() => setEngineReady(true)).catch(() => setEngineReady(false));
    return () => {
      service.dispose();
      engineRef.current = null;
    };
  }, []);

  const selectReviewGame = useCallback((nextReview: ReviewGame, nextUsername = username) => {
    analysisRequest.current += 1;
    setReview(nextReview);
    setCurrentPly(nextReview.moves.length);
    setOrientation(playerColor(nextReview, nextUsername));
    setAnalysis(null);
    setAnalysisLoading(false);
    setHintVisible(false);
    setView('review');
  }, [username]);

  const openRawGame = useCallback((game: ChessComGame) => {
    try {
      selectReviewGame(reviewFromChessCom(game));
      setLibraryOpen(false);
    } catch {
      showToast('This game could not be read. Try another one from your archive.');
    }
  }, [selectReviewGame, showToast]);

  const handleConnect = useCallback(async (name: string) => {
    const data = await fetchChessComPlayer(name);
    const normalized = data.profile.username || name;
    setProfile(data.profile);
    setUsername(normalized);
    setGames(data.games);
    setArchives(data.archives);
    setArchiveCursor(data.archives.length - 1);
    localStorage.setItem('great-sage-username', normalized);
    if (data.games[0]) {
      const first = reviewFromChessCom(data.games[0]);
      selectReviewGame(first, normalized);
    }
    showToast(data.games.length
      ? `${data.games.length} games synced from Chess.com.`
      : 'Connected. No public games were found in your latest archive.');
    return data.games.length;
  }, [selectReviewGame, showToast]);

  const loadEarlier = async () => {
    if (archiveCursor <= 0 || loadingEarlier) return;
    setLoadingEarlier(true);
    try {
      const earlier = await fetchArchive(archives[archiveCursor - 1]);
      setGames((current) => {
        const ids = new Set(current.map((game) => game.id));
        return [...current, ...earlier.filter((game) => !ids.has(game.id))];
      });
      setArchiveCursor((value) => value - 1);
      showToast(`${earlier.length} earlier games added to your library.`);
    } catch {
      showToast('The earlier archive could not be loaded right now.');
    } finally {
      setLoadingEarlier(false);
    }
  };

  const goToPly = useCallback((ply: number) => {
    analysisRequest.current += 1;
    setCurrentPly(ply);
    setAnalysis(analysisCache.current.get(`${review.fens[ply]}:${DEPTH}`) || null);
    setAnalysisLoading(false);
    setHintVisible(false);
  }, [review.fens]);

  const analyzeCurrent = useCallback(async (reveal = false) => {
    const cacheKey = `${currentFen}:${DEPTH}`;
    const cached = analysisCache.current.get(cacheKey);
    if (cached) {
      setAnalysis(cached);
      if (reveal) setHintVisible(true);
      return;
    }
    const request = ++analysisRequest.current;
    setAnalysisLoading(true);
    setHintVisible(reveal);
    try {
      const result = engineRef.current
        ? await engineRef.current.analyze(currentFen, DEPTH, 3)
        : fallbackAnalysis(currentFen);
      analysisCache.current.set(cacheKey, result);
      if (analysisRequest.current === request) {
        setAnalysis(result);
        if (reveal) setHintVisible(true);
      }
    } catch {
      const result = fallbackAnalysis(currentFen);
      if (analysisRequest.current === request) {
        setAnalysis(result);
        if (reveal) setHintVisible(true);
        showToast('WASM engine unavailable — using the lightweight coach.');
      }
    } finally {
      if (analysisRequest.current === request) setAnalysisLoading(false);
    }
  }, [currentFen, showToast]);

  useEffect(() => {
    if (view !== 'review') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (connectOpen || libraryOpen || /INPUT|TEXTAREA/.test((event.target as HTMLElement).tagName)) return;
      if (event.key === 'ArrowLeft') goToPly(Math.max(0, currentPly - 1));
      if (event.key === 'ArrowRight') goToPly(Math.min(review.moves.length, currentPly + 1));
      if (event.key.toLowerCase() === 'f') setOrientation((value) => value === 'w' ? 'b' : 'w');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [view, currentPly, review.moves.length, goToPly, connectOpen, libraryOpen]);

  const analyzePractice = useCallback(async (fen: string, reveal = false, depth = 12) => {
    const session = practiceSession.current;
    const request = ++practiceAnalysisRequest.current;
    setPracticeAnalysisLoading(true);
    if (reveal) setPracticeHintVisible(true);
    try {
      const result = engineRef.current
        ? await engineRef.current.analyze(fen, depth, 3)
        : fallbackAnalysis(fen);
      if (practiceSession.current === session && practiceAnalysisRequest.current === request) {
        setPracticeAnalysis(result);
      }
    } catch {
      if (practiceSession.current === session && practiceAnalysisRequest.current === request) {
        setPracticeAnalysis(fallbackAnalysis(fen));
      }
    } finally {
      if (practiceSession.current === session && practiceAnalysisRequest.current === request) {
        setPracticeAnalysisLoading(false);
      }
    }
  }, []);

  const playSageMove = useCallback(async (fen: string, settings: PracticeSettings) => {
    const session = practiceSession.current;
    practiceAnalysisRequest.current += 1;
    setPracticeAnalysisLoading(false);
    setSageThinking(true);
    await new Promise((resolve) => window.setTimeout(resolve, 380));
    try {
      let result: PositionAnalysis;
      try {
        result = engineRef.current
          ? await engineRef.current.analyze(fen, settings.depth, 1)
          : fallbackAnalysis(fen);
      } catch {
        result = fallbackAnalysis(fen);
      }
      if (practiceSession.current !== session) return;
      const next = new Chess(fen);
      const uci = result.bestMove;
      if (!uci) return;
      const move = next.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
      setPracticeGame(next);
      setPracticeMoves((moves) => [...moves, move]);
      setPracticeAnalysis(null);
      setPracticeHintVisible(false);
      if (!next.isGameOver()) void analyzePractice(next.fen(), false, 12);
    } catch {
      showToast('Sage could not calculate a reply. Start a new game to try again.');
    } finally {
      if (practiceSession.current === session) setSageThinking(false);
    }
  }, [analyzePractice, showToast]);

  const resetPractice = useCallback((settings = practiceSettings) => {
    practiceSession.current += 1;
    practiceAnalysisRequest.current += 1;
    const next = new Chess();
    setPracticeGame(next);
    setPracticeMoves([]);
    setPracticeOrientation(settings.color);
    setSelectedSquare(null);
    setPracticeAnalysis(null);
    setPracticeHintVisible(false);
    setSageThinking(false);
    if (settings.color === 'b') void playSageMove(next.fen(), settings);
  }, [practiceSettings, playSageMove]);

  const changePracticeSettings = (settings: PracticeSettings) => {
    setPracticeSettings(settings);
    resetPractice(settings);
  };

  const makePracticeMove = (from: string, to: string) => {
    if (sageThinking || practiceGame.isGameOver()) return;
    if (practiceGame.turn() !== practiceSettings.color) return;
    const next = new Chess(practiceGame.fen());
    try {
      const move = next.move({ from, to, promotion: 'q' });
      practiceAnalysisRequest.current += 1;
      setPracticeAnalysisLoading(false);
      setPracticeGame(next);
      setPracticeMoves((moves) => [...moves, move]);
      setSelectedSquare(null);
      setPracticeAnalysis(null);
      setPracticeHintVisible(false);
      if (!next.isGameOver()) void playSageMove(next.fen(), practiceSettings);
    } catch {
      const piece = practiceGame.get(from as Parameters<Chess['get']>[0]);
      if (piece?.color === practiceSettings.color) setSelectedSquare(from);
      else setSelectedSquare(null);
    }
  };

  const handlePracticeSquare = (square: string) => {
    if (sageThinking || practiceGame.turn() !== practiceSettings.color || practiceGame.isGameOver()) return;
    if (selectedSquare) {
      const legal = practiceGame.moves({ square: selectedSquare as Parameters<Chess['moves']>[0]['square'], verbose: true });
      if (legal.some((move) => move.to === square)) {
        makePracticeMove(selectedSquare, square);
        return;
      }
    }
    const piece = practiceGame.get(square as Parameters<Chess['get']>[0]);
    setSelectedSquare(piece?.color === practiceSettings.color ? square : null);
  };

  const legalTargets = selectedSquare
    ? practiceGame.moves({ square: selectedSquare as Parameters<Chess['moves']>[0]['square'], verbose: true }).map((move) => move.to)
    : [];
  const practiceLast = practiceMoves.at(-1);
  const practiceTopColor: Color = practiceOrientation === 'w' ? 'b' : 'w';
  const practiceBottomColor: Color = practiceOrientation === 'w' ? 'w' : 'b';
  const practiceTopIsSage = practiceTopColor !== practiceSettings.color;
  const reviewLast = currentPly > 0 ? review.moves[currentPly - 1] : null;
  const topIsBlack = orientation === 'w';
  const reviewTop = topIsBlack ? review.black : review.white;
  const reviewBottom = topIsBlack ? review.white : review.black;
  const reviewTopColor: Color = topIsBlack ? 'b' : 'w';
  const reviewBottomColor: Color = topIsBlack ? 'w' : 'b';
  const activeTurn = new Chess(currentFen).turn();

  const copyFen = async () => {
    try {
      await navigator.clipboard.writeText(view === 'review' ? currentFen : practiceFen);
      showToast('Position FEN copied to clipboard.');
    } catch {
      showToast('Clipboard access is unavailable in this browser.');
    }
  };

  const navItems = [
    { id: 'review', label: 'Game review', icon: BookOpen, action: () => setView('review') },
    { id: 'training', label: 'Puzzles from games', icon: Puzzle, action: () => setView('training') },
    { id: 'live', label: 'Live coach', icon: Radio, action: () => setView('live') },
    { id: 'practice', label: 'Practice vs Sage', icon: Swords, action: () => setView('practice') },
    { id: 'library', label: 'Game library', icon: Library, action: () => setLibraryOpen(true), badge: games.length || undefined },
  ];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNavOpen ? 'sidebar--open' : ''}`}>
        <div className="sidebar__top"><Logo /><button className="icon-button sidebar__close" onClick={() => setMobileNavOpen(false)}><X size={18} /></button></div>
        <nav className="sidebar__nav" aria-label="Main navigation">
          <span className="nav-label">WORKSPACE</span>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`nav-item ${view === item.id ? 'nav-item--active' : ''}`}
                onClick={() => { item.action(); setMobileNavOpen(false); }}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.badge ? <span className="nav-badge">{item.badge}</span> : <ChevronRight className="nav-chevron" size={14} />}
              </button>
            );
          })}
          <span className="nav-label nav-label--connection">CONNECTION</span>
          <button className="nav-item" onClick={() => setConnectOpen(true)}>
            <Link2 size={18} /><span>Chess.com sync</span>
            {profile && <span className="connected-dot" title="Connected" />}
          </button>
        </nav>
        <div className="sidebar__bottom">
          <div className="fair-play-card">
            <ShieldCheck size={19} />
            <strong>Learn, don’t assist.</strong>
            <p>Built for completed games and practice — never for live-game help.</p>
          </div>
          {profile ? (
            <button className="profile-chip" onClick={() => setConnectOpen(true)}>
              {profile.avatar ? <img src={profile.avatar} alt="" /> : <span>{profile.username.slice(0, 2).toUpperCase()}</span>}
              <span className="profile-chip__text"><strong>{profile.name || profile.username}</strong><small>Chess.com connected</small></span>
              <RefreshCw size={14} />
            </button>
          ) : (
            <button className="connect-card" onClick={() => setConnectOpen(true)}>
              <span className="connect-card__icon"><Link2 size={17} /></span>
              <span><strong>Connect your games</strong><small>Import from Chess.com</small></span>
              <ChevronRight size={15} />
            </button>
          )}
        </div>
      </aside>
      {mobileNavOpen && <button className="sidebar-scrim" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}

      <main className="main-shell">
        <header className="topbar">
          <div className="topbar__left">
            <button className="icon-button mobile-menu" onClick={() => setMobileNavOpen(true)}><Menu size={20} /></button>
            <span className="topbar__crumb">Workspace</span><ChevronRight size={13} /><strong>{view === 'review' ? 'Game review' : view === 'training' ? 'Puzzles from your games' : view === 'live' ? 'Live coach' : 'Training room'}</strong>
          </div>
          <div className="topbar__right">
            <span className="engine-status"><i className={engineReady ? 'status-dot status-dot--ready' : 'status-dot'} /><Zap size={13} /> Stockfish {engineReady ? 'ready' : 'loading'}</span>
            <button className="button button--small button--secondary topbar__sync" onClick={() => setConnectOpen(true)}><RefreshCw size={14} /> Sync games</button>
          </div>
        </header>

        <div className="page-content">
          {view === 'training' ? (
            <TrainingPanel games={games} username={username} onToast={showToast} />
          ) : view === 'live' ? (
            <LiveCoachPanel onToast={showToast} />
          ) : view === 'review' ? (
            <>
              <section className="game-heading">
                <div className="game-heading__copy">
                  <div className="eyebrow"><Sparkles size={12} /> {review.source === 'chesscom' ? 'CHESS.COM GAME REVIEW' : 'INTERACTIVE SAMPLE'}</div>
                  <h1>{review.opening}</h1>
                  <div className="game-meta">
                    <span>{review.date}</span><i />
                    <span>{formatTimeControl(review.timeControl)}</span><i />
                    <span>{review.moves.length} moves</span><i />
                    <span className="result-label"><Trophy size={13} /> {resultLabel(review.result)}</span>
                  </div>
                </div>
                <div className="game-heading__actions">
                  {games.length > 0 && (
                    <button className="button button--secondary" onClick={() => setLibraryOpen(true)}><Library size={16} /> My games <span className="button-count">{games.length}</span></button>
                  )}
                  {review.url && <a className="icon-button" href={review.url} target="_blank" rel="noreferrer" aria-label="Open original game on Chess.com"><ExternalLink size={17} /></a>}
                </div>
              </section>

              <div className="review-layout">
                <section className="board-column">
                  <div className="board-card">
                    <PlayerBar
                      name={reviewTop.username}
                      rating={reviewTop.rating}
                      color={reviewTopColor}
                      active={activeTurn === reviewTopColor}
                      subtitle={`${reviewTopColor === 'w' ? 'White' : 'Black'}${reviewTop.result === 'win' ? ' · Winner' : ''}`}
                    />
                    <div className="board-stage">
                      <EvalBar
                        whitePercent={analysis ? evalToWhitePercent(analysis.whiteEval, analysis.mate) : 50}
                        label={analysis ? formatEval(analysis.whiteEval, analysis.mate) : '0.0'}
                      />
                      <ChessBoard
                        fen={currentFen}
                        orientation={orientation}
                        lastMove={reviewLast ? { from: reviewLast.from, to: reviewLast.to } : null}
                        bestMove={hintVisible ? analysis?.bestMove : null}
                        ariaLabel={`${review.white.username} versus ${review.black.username}, move ${currentPly}`}
                      />
                    </div>
                    <PlayerBar
                      name={reviewBottom.username}
                      rating={reviewBottom.rating}
                      color={reviewBottomColor}
                      active={activeTurn === reviewBottomColor}
                      subtitle={`${reviewBottomColor === 'w' ? 'White' : 'Black'}${reviewBottom.result === 'win' ? ' · Winner' : ''}`}
                    />
                    <div className="board-toolbar">
                      <span><kbd>←</kbd><kbd>→</kbd> Step through moves <span className="toolbar-separator">·</span> <kbd>F</kbd> Flip</span>
                      <div>
                        <button onClick={copyFen} title="Copy position FEN"><Clipboard size={15} /> FEN</button>
                        <button onClick={() => setOrientation((value) => value === 'w' ? 'b' : 'w')} title="Flip board"><FlipHorizontal2 size={15} /> Flip</button>
                      </div>
                    </div>
                  </div>
                  <MoveList moves={review.moves} currentPly={currentPly} result={review.result} onGo={goToPly} />
                </section>
                <CoachPanel
                  note={coachNote}
                  analysis={analysis}
                  loading={analysisLoading}
                  hintVisible={hintVisible}
                  engineReady={engineReady}
                  onAnalyze={() => void analyzeCurrent(false)}
                  onRevealHint={() => void analyzeCurrent(true)}
                />
              </div>
            </>
          ) : (
            <>
              <section className="game-heading practice-heading">
                <div className="game-heading__copy">
                  <div className="eyebrow"><Swords size={12} /> TRAINING ROOM</div>
                  <h1>Play the Sage. Learn by doing.</h1>
                  <p>Choose a style, make your move, and ask for a hint only when you need one.</p>
                </div>
                <button className="button button--secondary" onClick={() => resetPractice()}><RefreshCw size={16} /> New game</button>
              </section>
              <div className="practice-settings">
                <div className="setting-group">
                  <span className="setting-label">OPPONENT</span>
                  <div className="segmented">
                    {[
                      { label: 'Casual', depth: 4, detail: 'Relaxed' },
                      { label: 'Club', depth: 8, detail: 'Balanced' },
                      { label: 'Sage', depth: 14, detail: 'Maximum' },
                    ].map((level) => (
                      <button
                        key={level.label}
                        className={practiceSettings.label === level.label ? 'active' : ''}
                        onClick={() => changePracticeSettings({ ...practiceSettings, depth: level.depth, label: level.label })}
                        title={level.detail}
                      >
                        {level.label}<small>{level.detail}</small>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="setting-group">
                  <span className="setting-label">YOUR SIDE</span>
                  <div className="segmented segmented--sides">
                    <button className={practiceSettings.color === 'w' ? 'active' : ''} onClick={() => changePracticeSettings({ ...practiceSettings, color: 'w' })}>White</button>
                    <button className={practiceSettings.color === 'b' ? 'active' : ''} onClick={() => changePracticeSettings({ ...practiceSettings, color: 'b' })}>Black</button>
                  </div>
                </div>
                <div className="practice-status">
                  <Gamepad2 size={18} />
                  <span><strong>{sageThinking ? 'Sage is thinking…' : practiceGame.isGameOver() ? 'Game complete' : practiceGame.turn() === practiceSettings.color ? 'Your turn' : 'Sage to move'}</strong><small>{practiceSettings.label} · depth {practiceSettings.depth}</small></span>
                </div>
              </div>
              <div className="review-layout">
                <section className="board-column">
                  <div className="board-card">
                    <PlayerBar
                      name={practiceTopIsSage ? 'Great Sage' : (profile?.username || 'You')}
                      color={practiceTopColor}
                      engine={practiceTopIsSage}
                      active={practiceGame.turn() === practiceTopColor && !practiceGame.isGameOver()}
                      subtitle={practiceTopIsSage ? `${practiceSettings.label} engine` : `${practiceTopColor === 'w' ? 'White' : 'Black'} · You`}
                    />
                    <div className="board-stage">
                      <EvalBar whitePercent={practiceAnalysis ? evalToWhitePercent(practiceAnalysis.whiteEval, practiceAnalysis.mate) : 50} label={practiceAnalysis ? formatEval(practiceAnalysis.whiteEval, practiceAnalysis.mate) : '0.0'} />
                      <ChessBoard
                        fen={practiceFen}
                        orientation={practiceOrientation}
                        interactive={!sageThinking && !practiceGame.isGameOver()}
                        selectedSquare={selectedSquare}
                        legalTargets={legalTargets}
                        lastMove={practiceLast ? { from: practiceLast.from, to: practiceLast.to } : null}
                        bestMove={practiceHintVisible ? practiceAnalysis?.bestMove : null}
                        onSquareClick={handlePracticeSquare}
                        onPieceDrop={makePracticeMove}
                        ariaLabel="Practice game against Great Sage"
                      />
                    </div>
                    <PlayerBar
                      name={practiceTopIsSage ? (profile?.username || 'You') : 'Great Sage'}
                      color={practiceBottomColor}
                      engine={!practiceTopIsSage}
                      active={practiceGame.turn() === practiceBottomColor && !practiceGame.isGameOver()}
                      subtitle={practiceTopIsSage ? `${practiceBottomColor === 'w' ? 'White' : 'Black'} · You` : `${practiceSettings.label} engine`}
                    />
                    <div className="board-toolbar">
                      <span>{sageThinking ? <><LoaderMini /> Sage is calculating a reply…</> : practiceGame.isGameOver() ? quickPositionTip(practiceFen, practiceSettings.color) : 'Select a piece to see legal moves, or drag it to a square.'}</span>
                      <div><button onClick={copyFen}><Clipboard size={15} /> FEN</button><button onClick={() => setPracticeOrientation((value) => value === 'w' ? 'b' : 'w')} title="Flip board"><FlipHorizontal2 size={15} /> Flip</button></div>
                    </div>
                  </div>
                  <MoveList readOnly moves={practiceMoves} currentPly={practiceMoves.length} result={practiceGame.isGameOver() ? (practiceGame.isCheckmate() ? (practiceGame.turn() === 'w' ? '0-1' : '1-0') : '1/2-1/2') : '*'} onGo={() => undefined} />
                </section>
                <CoachPanel
                  note={practiceCoachNote}
                  analysis={practiceAnalysis}
                  loading={practiceAnalysisLoading}
                  hintVisible={practiceHintVisible}
                  engineReady={engineReady}
                  onAnalyze={() => void analyzePractice(practiceFen, false, 12)}
                  onRevealHint={() => void analyzePractice(practiceFen, true, 12)}
                  practice
                />
              </div>
            </>
          )}
          <footer className="page-footer">
            <span>GREAT SAGE © 2026</span>
            <span>Engine analysis is guidance, not certainty. Verify critical tactics yourself.</span>
            <a href="https://www.chess.com/legal/fair-play" target="_blank" rel="noreferrer">Chess.com Fair Play <ExternalLink size={11} /></a>
          </footer>
        </div>
      </main>

      {connectOpen && <Modal title="Connect Chess.com" subtitle="Your games, transformed into a personal training plan." onClose={() => setConnectOpen(false)}><ConnectDialog initialUsername={username} connected={Boolean(profile)} onClose={() => setConnectOpen(false)} onConnect={handleConnect} /></Modal>}
      {libraryOpen && <Modal title="Your game library" subtitle="Choose a completed game to review with Sage." onClose={() => setLibraryOpen(false)} wide><GameLibraryDialog games={games} username={username} selectedId={review.id} loadingEarlier={loadingEarlier} canLoadEarlier={archiveCursor > 0} onSelect={openRawGame} onLoadEarlier={() => void loadEarlier()} /></Modal>}
      {toast && <div className="toast" role="status"><Check size={16} />{toast}</div>}
    </div>
  );
}

function LoaderMini() {
  return <span className="loader-mini" aria-hidden="true" />;
}
