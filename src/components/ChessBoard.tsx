import { Chess } from 'chess.js';
import { defaultPieces } from 'react-chessboard';
import { useMemo } from 'react';
import type { Color } from '../types';

interface LastMove {
  from: string;
  to: string;
}

interface ChessBoardProps {
  fen: string;
  orientation: Color;
  selectedSquare?: string | null;
  legalTargets?: string[];
  lastMove?: LastMove | null;
  bestMove?: string | null;
  interactive?: boolean;
  onSquareClick?: (square: string) => void;
  onPieceDrop?: (from: string, to: string) => void;
  ariaLabel?: string;
}

const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'];

function squareCenter(square: string, orientation: Color) {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]);
  const col = orientation === 'w' ? file : 7 - file;
  const row = orientation === 'w' ? 8 - rank : rank - 1;
  return { x: col * 100 + 50, y: row * 100 + 50 };
}

export function ChessBoard({
  fen,
  orientation,
  selectedSquare,
  legalTargets = [],
  lastMove,
  bestMove,
  interactive = false,
  onSquareClick,
  onPieceDrop,
  ariaLabel = 'Chess board',
}: ChessBoardProps) {
  const chess = useMemo(() => new Chess(fen), [fen]);
  const displayRanks = orientation === 'w' ? ranks : [...ranks].reverse();
  const displayFiles = orientation === 'w' ? files : [...files].reverse();
  const checkedKing = chess.inCheck()
    ? chess.board().flat().find((piece) => piece?.type === 'k' && piece.color === chess.turn())?.square
    : null;

  const arrow = bestMove && /^[a-h][1-8][a-h][1-8]/.test(bestMove)
    ? { from: bestMove.slice(0, 2), to: bestMove.slice(2, 4) }
    : null;

  return (
    <div className="chessboard-wrap">
      <div className="chessboard" role="grid" aria-label={ariaLabel}>
        {displayRanks.map((rank) => displayFiles.map((file) => {
          const square = `${file}${rank}`;
          const piece = chess.get(square as Parameters<Chess['get']>[0]);
          const fileIndex = files.indexOf(file);
          const isLight = (fileIndex + Number(rank)) % 2 === 0;
          const selected = selectedSquare === square;
          const isTarget = legalTargets.includes(square);
          const isLast = lastMove?.from === square || lastMove?.to === square;
          const isChecked = checkedKing === square;
          const isBottom = orientation === 'w' ? rank === '1' : rank === '8';
          const isLeft = orientation === 'w' ? file === 'a' : file === 'h';
          const pieceKey = piece ? `${piece.color}${piece.type.toUpperCase()}` : '';

          return (
            <button
              type="button"
              role="gridcell"
              key={square}
              aria-label={`${square}${piece ? ` ${piece.color === 'w' ? 'white' : 'black'} ${piece.type}` : ''}`}
              className={[
                'square',
                isLight ? 'square--light' : 'square--dark',
                selected ? 'square--selected' : '',
                isLast ? 'square--last' : '',
                isChecked ? 'square--check' : '',
              ].filter(Boolean).join(' ')}
              onClick={() => onSquareClick?.(square)}
              onDragOver={(event) => interactive && event.preventDefault()}
              onDrop={(event) => {
                if (!interactive) return;
                event.preventDefault();
                const from = event.dataTransfer.getData('text/plain');
                if (from && from !== square) onPieceDrop?.(from, square);
              }}
            >
              {isTarget && <span className={`legal-target ${piece ? 'legal-target--capture' : ''}`} />}
              {piece && (
                <span
                  className="piece"
                  draggable={interactive}
                  onDragStart={(event) => {
                    event.dataTransfer.setData('text/plain', square);
                    event.dataTransfer.effectAllowed = 'move';
                  }}
                >
                  {defaultPieces[pieceKey]?.({
                    svgStyle: {
                      width: '88%',
                      height: '88%',
                      filter: 'drop-shadow(0 3px 2px rgba(0,0,0,.25))',
                    },
                  })}
                </span>
              )}
              {isLeft && <span className="coordinate coordinate--rank">{rank}</span>}
              {isBottom && <span className="coordinate coordinate--file">{file}</span>}
            </button>
          );
        }))}
      </div>
      {arrow && (
        <svg className="board-arrow" viewBox="0 0 800 800" aria-hidden="true">
          <defs>
            <marker id="sage-arrowhead" markerWidth="5" markerHeight="5" refX="4.2" refY="2.5" orient="auto" markerUnits="strokeWidth">
              <path d="M0,0 L5,2.5 L0,5 Z" fill="rgba(219,247,143,.94)" />
            </marker>
          </defs>
          {(() => {
            const start = squareCenter(arrow.from, orientation);
            const end = squareCenter(arrow.to, orientation);
            const dx = end.x - start.x;
            const dy = end.y - start.y;
            const length = Math.hypot(dx, dy);
            const trim = Math.min(26, length * 0.18);
            return (
              <line
                x1={start.x + dx / length * 12}
                y1={start.y + dy / length * 12}
                x2={end.x - dx / length * trim}
                y2={end.y - dy / length * trim}
                stroke="rgba(219,247,143,.86)"
                strokeWidth="17"
                strokeLinecap="round"
                markerEnd="url(#sage-arrowhead)"
              />
            );
          })()}
        </svg>
      )}
    </div>
  );
}

export function EvalBar({ whitePercent, label }: { whitePercent: number; label: string }) {
  return (
    <div className="eval-bar" aria-label={`Evaluation ${label}`} title={`Evaluation ${label}`}>
      <div className="eval-bar__black" />
      <div className="eval-bar__white" style={{ height: `${whitePercent}%` }} />
      <span className={whitePercent >= 50 ? 'eval-bar__label eval-bar__label--bottom' : 'eval-bar__label eval-bar__label--top'}>
        {label}
      </span>
    </div>
  );
}
