import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, ListOrdered } from 'lucide-react';
import type { Move } from 'chess.js';
import { useEffect, useRef } from 'react';

interface MoveListProps {
  moves: Move[];
  currentPly: number;
  result: string;
  onGo: (ply: number) => void;
  readOnly?: boolean;
}

export function MoveList({ moves, currentPly, result, onGo, readOnly = false }: MoveListProps) {
  const tableRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const table = tableRef.current;
    const active = table?.querySelector<HTMLElement>('.move-token--active');
    if (table && active) table.scrollTop = Math.max(0, active.offsetTop - table.clientHeight / 2);
  }, [currentPly, moves.length]);
  const rows: { number: number; white?: Move; black?: Move; whitePly: number; blackPly: number }[] = [];
  for (let index = 0; index < moves.length; index += 2) {
    rows.push({
      number: index / 2 + 1,
      white: moves[index],
      black: moves[index + 1],
      whitePly: index + 1,
      blackPly: index + 2,
    });
  }

  return (
    <div className="moves-panel">
      <div className="moves-panel__header">
        <div><ListOrdered size={16} /> <span>Game score</span></div>
        <span>{moves.length} moves</span>
      </div>
      <div className="moves-table" role="list" aria-label="Game moves" ref={tableRef}>
        {rows.length === 0 && <div className="moves-empty">The starting position. Make the first move.</div>}
        {rows.map((row) => (
          <div className="move-row" role="listitem" key={row.number}>
            <span className="move-row__number">{row.number}.</span>
            <button
              className={`move-token ${currentPly === row.whitePly ? 'move-token--active' : ''}`}
              onClick={() => onGo(row.whitePly)}
              disabled={!row.white || readOnly}
            >
              {row.white?.san || ''}
            </button>
            <button
              className={`move-token ${currentPly === row.blackPly ? 'move-token--active' : ''}`}
              onClick={() => onGo(row.blackPly)}
              disabled={!row.black || readOnly}
            >
              {row.black?.san || ''}
            </button>
          </div>
        ))}
      </div>
      <div className="moves-panel__footer">
        <span>{result === '*' ? 'In progress' : result}</span>
        {!readOnly ? <div className="move-controls">
          <button onClick={() => onGo(0)} disabled={currentPly === 0} aria-label="Go to start"><ChevronFirst size={17} /></button>
          <button onClick={() => onGo(Math.max(0, currentPly - 1))} disabled={currentPly === 0} aria-label="Previous move"><ChevronLeft size={17} /></button>
          <button onClick={() => onGo(Math.min(moves.length, currentPly + 1))} disabled={currentPly === moves.length} aria-label="Next move"><ChevronRight size={17} /></button>
          <button onClick={() => onGo(moves.length)} disabled={currentPly === moves.length} aria-label="Go to end"><ChevronLast size={17} /></button>
        </div> : <span>{moves.length ? 'Live practice score' : 'Your moves will appear here'}</span>}
      </div>
    </div>
  );
}
