import {
  Brain,
  ChevronDown,
  CircleHelp,
  Eye,
  Lightbulb,
  LoaderCircle,
  ShieldAlert,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { formatEval } from '../lib/engine';
import type { CoachNote, PositionAnalysis } from '../types';

interface CoachPanelProps {
  note: CoachNote;
  analysis: PositionAnalysis | null;
  loading: boolean;
  hintVisible: boolean;
  engineReady: boolean;
  onAnalyze: () => void;
  onRevealHint: () => void;
  practice?: boolean;
}

export function CoachPanel({
  note,
  analysis,
  loading,
  hintVisible,
  engineReady,
  onAnalyze,
  onRevealHint,
  practice = false,
}: CoachPanelProps) {
  const [showLines, setShowLines] = useState(false);
  const best = analysis?.lines[0];

  return (
    <aside className="coach-panel">
      <header className="coach-panel__header">
        <div className="coach-panel__title">
          <div className="sage-orb"><Brain size={19} /></div>
          <div>
            <h2>Sage coach</h2>
            <span><i className={engineReady ? 'status-dot status-dot--ready' : 'status-dot'} /> {engineReady ? 'Engine ready' : 'Warming up'}</span>
          </div>
        </div>
        <span className="local-badge">LOCAL</span>
      </header>

      <div className="coach-panel__scroll">
        <section className="evaluation-summary">
          <div>
            <span className="eyebrow">POSITION READ</span>
            <strong>{note.headline}</strong>
          </div>
          <div className={`eval-number ${analysis && analysis.whiteEval < 0 ? 'eval-number--black' : ''}`}>
            {analysis ? formatEval(analysis.whiteEval, analysis.mate) : '—'}
          </div>
        </section>

        <div className="coach-tags">
          {note.tags.map((tag) => <span key={tag}>{tag}</span>)}
        </div>

        <section className="coach-message">
          <div className="coach-message__icon"><Sparkles size={16} /></div>
          <p>{note.summary}</p>
        </section>

        <section className={`insight-card ${hintVisible && analysis ? 'insight-card--highlight' : ''}`}>
          <div className="insight-card__heading">
            <div className="insight-icon insight-icon--green"><Target size={17} /></div>
            <div>
              <span className="eyebrow">{practice ? 'YOUR NEXT MOVE' : 'BEST MOVE'}</span>
              <h3>{hintVisible && analysis ? note.bestMoveTitle : 'A stronger continuation is available'}</h3>
            </div>
          </div>
          {hintVisible && analysis ? (
            <>
              <p>{note.bestMoveText}</p>
              {best && (
                <div className="best-line">
                  <span>Engine line</span>
                  <strong>{best.sanLine.slice(0, 6).join(' ') || best.pv.slice(0, 6).join(' ')}</strong>
                </div>
              )}
            </>
          ) : (
            <div className="concealed-hint">
              <div className="concealed-hint__pieces"><span>♘</span><span>→</span><span>✦</span></div>
              <p>Think first, then compare your idea with the engine. That’s where the learning happens.</p>
            </div>
          )}
          {!hintVisible && (
            <button
              className="button button--primary button--full"
              onClick={onRevealHint}
              disabled={loading}
            >
              {loading ? <LoaderCircle className="spin" size={16} /> : <Eye size={16} />}
              {loading ? 'Calculating best move…' : analysis ? 'Reveal best move' : 'Find the best move'}
            </button>
          )}
        </section>

        <section className="insight-card insight-card--opponent">
          <div className="insight-card__heading">
            <div className="insight-icon insight-icon--amber"><CircleHelp size={17} /></div>
            <div>
              <span className="eyebrow">OPPONENT’S IDEA</span>
              <h3>{note.opponentTitle}</h3>
            </div>
          </div>
          <p>{note.opponentText}</p>
        </section>

        {analysis && hintVisible && analysis.lines.length > 0 && (
          <section className="engine-lines">
            <button className="engine-lines__toggle" onClick={() => setShowLines((value) => !value)}>
              <span><Zap size={15} /> Top engine choices</span>
              <ChevronDown className={showLines ? 'rotate' : ''} size={16} />
            </button>
            {showLines && (
              <div className="engine-lines__list">
                {analysis.lines.slice(0, 3).map((line) => (
                  <div className="engine-line" key={line.multipv}>
                    <span className="engine-line__rank">{line.multipv}</span>
                    <strong>{line.sanLine[0] || line.pv[0]}</strong>
                    <span className="engine-line__pv">{line.sanLine.slice(1, 5).join(' ')}</span>
                    <span className="engine-line__eval">{formatEval(line.scoreCp === null ? 0 : (analysis.fen.split(' ')[1] === 'w' ? line.scoreCp : -line.scoreCp), line.mate === null ? null : (analysis.fen.split(' ')[1] === 'w' ? line.mate : -line.mate))}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        <section className="coach-principle">
          <Lightbulb size={16} />
          <p><strong>Sage’s rule:</strong> don’t just memorize the move. Name the threat, then explain the idea back to yourself.</p>
        </section>
      </div>

      <footer className="coach-panel__footer">
        <button className="button button--secondary" onClick={onAnalyze} disabled={loading}>
          {loading ? <LoaderCircle className="spin" size={16} /> : <Zap size={16} />}
          {loading ? `Searching depth ${analysis?.depth || 14}` : 'Analyze position'}
        </button>
        <span><ShieldAlert size={12} /> Stockfish 19 · {analysis ? `depth ${analysis.depth}` : 'depth 14'}</span>
      </footer>
    </aside>
  );
}
