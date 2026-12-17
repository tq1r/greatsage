import { Chess, type Move } from 'chess.js';
import type { CoachNote, Color, PositionAnalysis } from '../types';

const pieceNames: Record<string, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

function material(chess: Chess, color: Color): number {
  const values: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  let total = 0;
  for (const row of chess.board()) {
    for (const piece of row) {
      if (piece?.color === color) total += values[piece.type];
    }
  }
  return total;
}

function phaseFor(chess: Chess, ply: number): 'Opening' | 'Middlegame' | 'Endgame' {
  const pieces = chess.board().flat().filter(Boolean).length;
  const majorMaterial = chess.board().flat().reduce((sum, piece) => {
    if (!piece || piece.type === 'k' || piece.type === 'p') return sum;
    return sum + (piece.type === 'q' ? 9 : piece.type === 'r' ? 5 : 3);
  }, 0);
  if (majorMaterial <= 24 || pieces <= 12) return 'Endgame';
  if (ply < 18) return 'Opening';
  return 'Middlegame';
}

function developedCount(chess: Chess, color: Color): number {
  const home = color === 'w'
    ? { b: ['c1', 'f1'], n: ['b1', 'g1'] }
    : { b: ['c8', 'f8'], n: ['b8', 'g8'] };
  let count = 0;
  for (const square of [...home.b, ...home.n]) {
    const piece = chess.get(square as Parameters<Chess['get']>[0]);
    if (!piece || piece.color !== color) count += 1;
  }
  return count;
}

function describeMove(move: Move, before: Chess): string {
  const after = new Chess(before.fen());
  after.move({ from: move.from, to: move.to, promotion: move.promotion });
  const mover = move.color === 'w' ? 'White' : 'Black';
  const piece = pieceNames[move.piece];

  if (move.isKingsideCastle()) return `${mover} castles kingside, tucking the king away and activating the rook.`;
  if (move.isQueensideCastle()) return `${mover} castles queenside, connecting the rooks and moving the king toward safety.`;
  if (move.isPromotion()) return `${mover} promotes the pawn on ${move.to}, creating a new ${pieceNames[move.promotion || 'q']}.`;
  if (after.isCheckmate()) return `${move.san} is checkmate — the king has no legal escape.`;
  if (after.inCheck()) return `${move.san} gives check, forcing the opposing king to respond immediately.`;
  if (move.captured) {
    return `${move.san} captures the ${pieceNames[move.captured]} on ${move.to}, changing the material balance.`;
  }
  if ((move.piece === 'n' || move.piece === 'b') && ['c3', 'f3', 'c6', 'f6', 'c4', 'f4', 'c5', 'f5', 'e2', 'd2', 'e7', 'd7'].includes(move.to)) {
    return `${move.san} develops the ${piece} and increases its influence over the center.`;
  }
  if (move.piece === 'p' && ['d4', 'e4', 'd5', 'e5'].includes(move.to)) {
    return `${move.san} claims central space and opens lines for the pieces behind it.`;
  }
  if (move.piece === 'p' && ['c4', 'c5', 'f4', 'f5'].includes(move.to)) {
    return `${move.san} challenges the center from the flank and asks the opponent to clarify their pawn structure.`;
  }
  if (move.piece === 'q') return `${move.san} activates the queen, adding pressure while also creating tactical possibilities.`;
  if (move.piece === 'r') return `${move.san} places the rook on a more active square, often with an eye on an open file.`;
  return `${move.san} improves the ${piece} and keeps the position flexible.`;
}

function moveAtPly(fen: string, pv: string[], index: number): { move: Move; before: Chess } | null {
  const chess = new Chess(fen);
  try {
    for (let i = 0; i <= index; i += 1) {
      const uci = pv[i];
      if (!uci) return null;
      const before = new Chess(chess.fen());
      const move = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
      if (i === index) return { move, before };
    }
  } catch {
    return null;
  }
  return null;
}

function opponentPlan(move: Move): string {
  if (move.san.includes('+')) return 'They are trying to force your king onto the defensive and limit your choices.';
  if (move.captured) return 'They see a chance to win material or simplify into a favorable position.';
  if (move.isKingsideCastle() || move.isQueensideCastle()) return 'They want their king safe before increasing the pressure in the center.';
  if (move.piece === 'p' && ['c4', 'c5', 'd4', 'd5', 'e4', 'e5', 'f4', 'f5'].includes(move.to)) {
    return 'They are fighting for space and trying to make your pieces passive.';
  }
  if (move.piece === 'n' || move.piece === 'b') return 'They are improving a minor piece and preparing the next central break.';
  if (move.piece === 'q') return 'They are activating the queen to create threats against your king or loose pieces.';
  if (move.piece === 'r') return 'They want control of an open file and more activity for their rook.';
  return 'They are improving their position while keeping several plans available.';
}

export function buildCoachNote(
  fen: string,
  analysis: PositionAnalysis | null,
  perspective: Color,
  ply: number,
): CoachNote {
  const chess = new Chess(fen);
  const turn = chess.turn();
  const userToMove = turn === perspective;
  const phase = phaseFor(chess, ply);
  const whiteMaterial = material(chess, 'w');
  const blackMaterial = material(chess, 'b');
  const materialFromUser = perspective === 'w'
    ? whiteMaterial - blackMaterial
    : blackMaterial - whiteMaterial;
  const userEval = analysis
    ? (perspective === 'w' ? analysis.whiteEval : -analysis.whiteEval)
    : null;
  const userMate = analysis?.mate === null || analysis?.mate === undefined
    ? null
    : perspective === 'w' ? analysis.mate : -analysis.mate;

  let headline = 'A balanced position with everything to play for.';
  if (chess.isCheckmate()) headline = 'Checkmate on the board.';
  else if (chess.isDraw()) headline = 'The game has ended in a draw.';
  else if (userMate !== null) {
    headline = userMate > 0 ? 'There is a forced finish available.' : 'Your king is in serious danger.';
  } else if (userEval !== null) {
    if (userEval > 220) headline = 'You have a clear advantage — keep converting.';
    else if (userEval > 70) headline = 'You have the upper hand here.';
    else if (userEval < -220) headline = 'This is a difficult position. Look for counterplay.';
    else if (userEval < -70) headline = 'Your opponent has the edge — stay alert.';
    else if (Math.abs(userEval) < 25) headline = 'The position is balanced. Precision matters.';
    else headline = 'A small edge is on the board. Improve your worst piece.';
  }

  const developed = developedCount(chess, perspective);
  const kingSquare = chess.board().flat().find((piece) => piece?.type === 'k' && piece.color === perspective)?.square;
  const castled = kingSquare && ['g1', 'c1', 'g8', 'c8'].includes(kingSquare);
  const materialPhrase = materialFromUser > 1
    ? `You are up about ${materialFromUser} points of material.`
    : materialFromUser < -1
      ? `You are down about ${Math.abs(materialFromUser)} points of material.`
      : 'Material is level.';
  const setupPhrase = phase === 'Opening'
    ? developed < 3
      ? 'Prioritize development and castle before launching an attack.'
      : castled
        ? 'Your king is safe; now fight for useful central squares.'
        : 'Your pieces are active, but king safety still deserves attention.'
    : phase === 'Endgame'
      ? 'Activate your king, improve your pieces, and calculate pawn races carefully.'
      : 'Look for loose pieces, open files, and a favorable pawn break.';

  const top = analysis?.lines[0];
  const bestSan = top?.sanLine[0];
  let bestMoveTitle = analysis ? 'Sage is calculating…' : 'Ready when you are';
  let bestMoveText = 'Run the engine to reveal the strongest continuation and a plain-language explanation.';
  if (analysis && bestSan) {
    bestMoveTitle = `${bestSan} is the engine’s top choice`;
    const detail = moveAtPly(fen, top.pv, 0);
    const explanation = detail ? describeMove(detail.move, detail.before) : `${bestSan} keeps the position healthy.`;
    const nextSan = top.sanLine[1];
    bestMoveText = `${explanation}${nextSan ? ` A likely continuation is ${nextSan}.` : ''}`;
  }

  let opponentTitle = userToMove ? 'Their likely reply' : 'What they may be planning';
  let opponentText = 'Analyze the position to reveal the most likely reply and the idea behind it.';
  if (chess.isGameOver()) {
    bestMoveTitle = chess.isCheckmate() ? 'No legal moves remain' : 'The game is complete';
    bestMoveText = chess.isCheckmate()
      ? 'This is checkmate. Step backward through the final moves to find where the decisive attack began.'
      : 'No legal continuation remains. Review the final moves to understand how the result was reached.';
    opponentTitle = 'The final position';
    opponentText = 'There is no further reply. Use the move controls to revisit the turning point.';
  } else if (top?.pv.length) {
    const opponentIndex = userToMove ? 1 : 0;
    const opponent = moveAtPly(fen, top.pv, opponentIndex);
    if (opponent) {
      const prefix = userToMove && bestSan ? `After ${bestSan}, ` : '';
      opponentText = `${prefix}${opponent.move.san} is a likely resource. ${opponentPlan(opponent.move)}`;
      if (!userToMove) opponentTitle = `${opponent.move.san} is their strongest idea`;
    } else if (userToMove) {
      opponentText = 'The engine does not see an immediate forced reply. Use the tempo to improve your least active piece.';
    }
  }

  const tags = [
    userToMove ? 'Your move' : 'Opponent to move',
    phase,
    chess.inCheck() ? 'King in check' : materialFromUser === 0 ? 'Level material' : materialFromUser > 0 ? 'Material ahead' : 'Material behind',
  ];

  return {
    headline,
    summary: `${materialPhrase} ${setupPhrase}`,
    bestMoveTitle,
    bestMoveText,
    opponentTitle,
    opponentText,
    tags,
  };
}

export function quickPositionTip(fen: string, perspective: Color): string {
  const chess = new Chess(fen);
  if (chess.isCheckmate()) return 'Checkmate. Step through the final moves to find the decisive pattern.';
  if (chess.isDraw()) return 'This game is drawn. Review the last critical moment for a missed opportunity.';
  if (chess.inCheck()) return 'The king is in check. Identify every legal response before calculating further.';
  const developed = developedCount(chess, perspective);
  if (developed < 2 && chess.history().length < 20) return 'Two minor pieces still need development. Knights and bishops usually come before a second queen move.';
  return 'Before moving, check your opponent’s checks, captures, and threats — then do the same for yourself.';
}
