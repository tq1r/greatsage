import { Sparkles } from 'lucide-react';

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand ${compact ? 'brand--compact' : ''}`}>
      <div className="brand__mark" aria-hidden="true">
        <Sparkles size={21} strokeWidth={1.8} />
      </div>
      {!compact && (
        <div className="brand__word">
          <span>GREAT SAGE</span>
          <small>CHESS INTELLIGENCE</small>
        </div>
      )}
    </div>
  );
}
