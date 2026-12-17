import { ArrowRight, CheckCircle2, Database, ExternalLink, LoaderCircle, LockKeyhole, UserRound } from 'lucide-react';
import { useState } from 'react';

interface ConnectDialogProps {
  initialUsername: string;
  connected: boolean;
  onClose: () => void;
  onConnect: (username: string) => Promise<number>;
}

export function ConnectDialog({ initialUsername, connected, onClose, onConnect }: ConnectDialogProps) {
  const [username, setUsername] = useState(initialUsername);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!username.trim() || loading) return;
    setLoading(true);
    setError('');
    try {
      await onConnect(username);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not connect to Chess.com.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="connect-dialog">
      <div className="connect-visual">
        <div className="connect-visual__icon"><Database size={25} /></div>
        <div className="connect-visual__line" />
        <div className="connect-visual__icon connect-visual__icon--sage"><CheckCircle2 size={25} /></div>
      </div>
      <p className="connect-intro">
        Import your public Chess.com games and turn them into personal lessons. No password, no browser extension, and no access to live games.
      </p>
      <form onSubmit={submit}>
        <label htmlFor="chesscom-username">Chess.com username</label>
        <div className="username-field">
          <UserRound size={18} />
          <input
            id="chesscom-username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="e.g. hikaru"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            disabled={loading}
          />
        </div>
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="button button--primary button--full" type="submit" disabled={loading || !username.trim()}>
          {loading ? <LoaderCircle className="spin" size={17} /> : <ArrowRight size={17} />}
          {loading ? 'Finding your games…' : connected ? 'Sync another account' : 'Connect public games'}
        </button>
      </form>
      <div className="privacy-note">
        <LockKeyhole size={15} />
        <span>Read-only access through Chess.com’s Published Data API. Your games stay in this browser.</span>
      </div>
      <a className="text-link" href="https://www.chess.com/member" target="_blank" rel="noreferrer">
        Find my Chess.com username <ExternalLink size={13} />
      </a>
    </div>
  );
}
