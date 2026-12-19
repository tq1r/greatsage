import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LiveCoachPanel } from './LiveCoachPanel';

afterEach(() => cleanup());

describe('LiveCoachPanel', () => {
  it('mirrors moves and answers an Ask Sage request', { timeout: 20000 }, async () => {
    const onToast = vi.fn();
    render(<LiveCoachPanel onToast={onToast} />);
    expect(screen.getByRole('grid', { name: /Live coaching board/i })).toBeInTheDocument();

    // Mirror 1. e4 by clicking the two squares.
    fireEvent.click(screen.getByRole('gridcell', { name: 'e2 white p' }));
    fireEvent.click(screen.getByRole('gridcell', { name: 'e4' }));
    await waitFor(() => expect(screen.getByText(/1 moves · 1 e4 last/i)).toBeInTheDocument());

    // Undo restores the start position.
    fireEvent.click(screen.getByRole('button', { name: /undo/i }));
    await waitFor(() => expect(screen.getByText(/start position/i)).toBeInTheDocument());

    // Re-mirror 1. e4, then ask the Sage Brain for advice.
    fireEvent.click(screen.getByRole('gridcell', { name: 'e2 white p' }));
    fireEvent.click(screen.getByRole('gridcell', { name: 'e4' }));
    await waitFor(() => expect(screen.getByText(/1 moves · 1 e4 last/i)).toBeInTheDocument());
    fireEvent.click(screen.getAllByRole('button', { name: /ask sage/i })[0]);

    await waitFor(() => expect(screen.getByText(/SAGE SUGGESTS/i)).toBeInTheDocument(), { timeout: 8000 });
    expect(screen.getByText(/BOTTOM LINE/i)).toBeInTheDocument();
    expect(screen.getByText(/MATERIAL/i, { selector: ".eyebrow" })).toBeInTheDocument();
  });

  it('refuses to export an empty game as PGN', () => {
    const onToast = vi.fn();
    render(<LiveCoachPanel onToast={onToast} />);
    expect(screen.getByRole('button', { name: /copy pgn/i })).toBeDisabled();
    expect(onToast).not.toHaveBeenCalled();
  });
});
