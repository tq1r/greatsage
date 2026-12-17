import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import App from './App';

afterEach(() => cleanup());

describe('Great Sage app', () => {
  it('renders the sample analysis room and reveals a coached move', async () => {
    render(<App />);
    expect(screen.getByText('GREAT SAGE')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Philidor Defense');
    expect(screen.getByRole('grid', { name: /Paul Morphy versus/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /go to start/i }));
    fireEvent.click(screen.getByRole('button', { name: /find the best move/i }));
    await waitFor(() => expect(screen.getByText(/engine’s top choice/i)).toBeInTheDocument());
    expect(screen.getByText(/OPPONENT’S IDEA/i)).toBeInTheDocument();
  });

  it('opens Chess.com sync and validates an empty username', async () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Chess.com sync/i })[0]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText(/Chess.com username/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /connect public games/i })).toBeDisabled();
  });

  it('starts a practice game and responds to a legal move', async () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Practice vs Sage/i })[0]);
    expect(screen.getByRole('heading', { name: /Play the Sage/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('gridcell', { name: 'e2 white p' }));
    expect(screen.getByRole('gridcell', { name: 'e4' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('gridcell', { name: 'e4' }));

    await waitFor(() => expect(screen.getByText('e4')).toBeInTheDocument());
    await waitFor(() => expect(screen.getByText(/Sage is calculating|Your turn|Sage to move/i)).toBeInTheDocument());
  });
});
