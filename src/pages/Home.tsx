import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Loader2, RotateCcw, X as XIcon, Circle } from 'lucide-react'
import { callAIAgent } from '@/utils/aiAgent'
import { cn } from '@/lib/utils'

// Agent ID from test results
const AGENT_ID = "6984a494257a39e26c94e84b"

// TypeScript interfaces based on actual_response from test file
interface BoardEvaluation {
  winning_move: boolean
  blocking_move: boolean
  strategic_value: string
}

interface AgentResult {
  move_position: number
  reasoning: string
  board_evaluation: BoardEvaluation
  predicted_outcome: string
}

interface AgentResponse {
  status: 'success' | 'error'
  result: AgentResult
  metadata?: {
    agent_name?: string
    timestamp?: string
  }
}

type CellValue = 'X' | 'O' | null
type Board = CellValue[]

interface Score {
  player: number
  draws: number
  ai: number
}

// Win condition combinations (board indices)
const WIN_PATTERNS = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // columns
  [0, 4, 8], [2, 4, 6]             // diagonals
]

export default function Home() {
  const [board, setBoard] = useState<Board>(Array(9).fill(null))
  const [isPlayerTurn, setIsPlayerTurn] = useState(true)
  const [isAIThinking, setIsAIThinking] = useState(false)
  const [gameOver, setGameOver] = useState(false)
  const [winner, setWinner] = useState<'X' | 'O' | 'draw' | null>(null)
  const [winningLine, setWinningLine] = useState<number[] | null>(null)
  const [score, setScore] = useState<Score>({ player: 0, draws: 0, ai: 0 })
  const [showResultModal, setShowResultModal] = useState(false)
  const [aiReasoning, setAiReasoning] = useState<string>('')

  // Check for winner
  const checkWinner = (currentBoard: Board): { winner: 'X' | 'O' | null, line: number[] | null } => {
    for (const pattern of WIN_PATTERNS) {
      const [a, b, c] = pattern
      if (currentBoard[a] && currentBoard[a] === currentBoard[b] && currentBoard[a] === currentBoard[c]) {
        return { winner: currentBoard[a] as 'X' | 'O', line: pattern }
      }
    }
    return { winner: null, line: null }
  }

  // Check for draw
  const checkDraw = (currentBoard: Board): boolean => {
    return currentBoard.every(cell => cell !== null)
  }

  // Handle player move
  const handleCellClick = async (index: number) => {
    // Ignore if game is over, not player's turn, cell is occupied, or AI is thinking
    if (gameOver || !isPlayerTurn || board[index] !== null || isAIThinking) {
      return
    }

    // Place X
    const newBoard = [...board]
    newBoard[index] = 'X'
    setBoard(newBoard)

    // Check if player won
    const { winner: winResult, line } = checkWinner(newBoard)
    if (winResult === 'X') {
      setWinner('X')
      setWinningLine(line)
      setGameOver(true)
      setScore(prev => ({ ...prev, player: prev.player + 1 }))
      setShowResultModal(true)
      return
    }

    // Check for draw
    if (checkDraw(newBoard)) {
      setWinner('draw')
      setGameOver(true)
      setScore(prev => ({ ...prev, draws: prev.draws + 1 }))
      setShowResultModal(true)
      return
    }

    // AI's turn
    setIsPlayerTurn(false)
    setIsAIThinking(true)

    // Call AI agent
    try {
      const boardMessage = `The current board state is: [${newBoard.map(cell => cell || 'null').join(', ')}]. Player just placed X at position ${index}. Analyze the board and return your optimal move position.`

      const result = await callAIAgent(boardMessage, AGENT_ID)

      if (result.success && result.response.status === 'success') {
        const aiResponse = result.response as AgentResponse
        const aiMove = aiResponse.result.move_position

        // Store AI reasoning
        setAiReasoning(aiResponse.result.reasoning)

        // Place O at AI's chosen position
        const boardAfterAI = [...newBoard]
        if (aiMove >= 0 && aiMove < 9 && boardAfterAI[aiMove] === null) {
          boardAfterAI[aiMove] = 'O'
          setBoard(boardAfterAI)

          // Check if AI won
          const { winner: aiWinResult, line: aiLine } = checkWinner(boardAfterAI)
          if (aiWinResult === 'O') {
            setWinner('O')
            setWinningLine(aiLine)
            setGameOver(true)
            setScore(prev => ({ ...prev, ai: prev.ai + 1 }))
            setShowResultModal(true)
            setIsAIThinking(false)
            return
          }

          // Check for draw
          if (checkDraw(boardAfterAI)) {
            setWinner('draw')
            setGameOver(true)
            setScore(prev => ({ ...prev, draws: prev.draws + 1 }))
            setShowResultModal(true)
            setIsAIThinking(false)
            return
          }

          // Continue game - player's turn
          setIsPlayerTurn(true)
        }
      }
    } catch (error) {
      console.error('AI move failed:', error)
    } finally {
      setIsAIThinking(false)
    }
  }

  // Reset game
  const resetGame = () => {
    setBoard(Array(9).fill(null))
    setIsPlayerTurn(true)
    setIsAIThinking(false)
    setGameOver(false)
    setWinner(null)
    setWinningLine(null)
    setShowResultModal(false)
    setAiReasoning('')
  }

  // Game cell component
  const GameCell = ({ index, value }: { index: number, value: CellValue }) => {
    const isWinningCell = winningLine?.includes(index)
    const isClickable = !gameOver && isPlayerTurn && value === null && !isAIThinking

    return (
      <button
        onClick={() => handleCellClick(index)}
        disabled={!isClickable}
        className={cn(
          "relative aspect-square w-full rounded-lg border-2 transition-all duration-200",
          "flex items-center justify-center text-5xl font-bold",
          isWinningCell
            ? "border-cyan-400 bg-cyan-400/20 shadow-[0_0_20px_rgba(6,182,212,0.5)] animate-pulse"
            : "border-slate-700 bg-slate-800/50",
          isClickable && "hover:border-cyan-500/50 hover:bg-slate-700/50 hover:shadow-[0_0_15px_rgba(6,182,212,0.3)] cursor-pointer",
          !isClickable && "cursor-not-allowed"
        )}
      >
        {value === 'X' && (
          <XIcon
            className="w-16 h-16 text-cyan-400 drop-shadow-[0_0_8px_rgba(6,182,212,0.8)]"
            strokeWidth={3}
          />
        )}
        {value === 'O' && (
          <Circle
            className="w-16 h-16 text-pink-500 drop-shadow-[0_0_8px_rgba(236,72,153,0.8)]"
            strokeWidth={3}
          />
        )}
      </button>
    )
  }

  return (
    <div className="min-h-screen bg-[#0f172a] flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-5xl font-bold text-white mb-2 drop-shadow-[0_0_20px_rgba(6,182,212,0.5)]">
            Tic Tac Toe
          </h1>
          <p className="text-slate-400">Challenge the AI</p>
        </div>

        {/* Status Bar */}
        <Card className="mb-6 bg-slate-900/50 border-slate-700">
          <CardContent className="pt-6">
            <div className="flex items-center justify-center gap-3">
              {isAIThinking ? (
                <>
                  <Loader2 className="h-5 w-5 text-pink-500 animate-spin" />
                  <Badge variant="secondary" className="bg-pink-500/20 text-pink-400 border-pink-500/50 text-base px-4 py-1">
                    AI Thinking...
                  </Badge>
                </>
              ) : gameOver ? (
                <Badge variant="secondary" className="bg-slate-700 text-slate-300 border-slate-600 text-base px-4 py-1">
                  Game Over
                </Badge>
              ) : isPlayerTurn ? (
                <Badge variant="secondary" className="bg-cyan-500/20 text-cyan-400 border-cyan-500/50 text-base px-4 py-1">
                  Your Turn (X)
                </Badge>
              ) : (
                <Badge variant="secondary" className="bg-pink-500/20 text-pink-400 border-pink-500/50 text-base px-4 py-1">
                  AI Turn (O)
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Game Board */}
        <Card className="mb-6 bg-slate-900/50 border-slate-700">
          <CardContent className="p-6">
            <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
              {board.map((cell, index) => (
                <GameCell key={index} index={index} value={cell} />
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Score Tracker */}
        <Card className="mb-6 bg-slate-900/50 border-slate-700">
          <CardContent className="pt-6">
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <div className="text-3xl font-bold text-cyan-400 mb-1">{score.player}</div>
                <div className="text-sm text-slate-400">Player Wins</div>
              </div>
              <div>
                <div className="text-3xl font-bold text-slate-400 mb-1">{score.draws}</div>
                <div className="text-sm text-slate-400">Draws</div>
              </div>
              <div>
                <div className="text-3xl font-bold text-pink-500 mb-1">{score.ai}</div>
                <div className="text-sm text-slate-400">AI Wins</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Reset Button */}
        <div className="text-center">
          <Button
            onClick={resetGame}
            size="lg"
            className="bg-cyan-600 hover:bg-cyan-700 text-white shadow-lg hover:shadow-cyan-500/50 transition-all"
          >
            <RotateCcw className="mr-2 h-5 w-5" />
            New Game
          </Button>
        </div>

        {/* AI Reasoning Display */}
        {aiReasoning && !gameOver && (
          <Card className="mt-6 bg-slate-900/50 border-slate-700">
            <CardHeader>
              <CardTitle className="text-sm text-slate-400">AI's Last Move</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-slate-300 text-sm">{aiReasoning}</p>
            </CardContent>
          </Card>
        )}

        {/* Result Modal */}
        <Dialog open={showResultModal} onOpenChange={setShowResultModal}>
          <DialogContent className="bg-slate-900 border-slate-700">
            <DialogHeader>
              <DialogTitle className="text-2xl text-center">
                {winner === 'X' && (
                  <span className="text-cyan-400 drop-shadow-[0_0_10px_rgba(6,182,212,0.8)]">
                    You Win!
                  </span>
                )}
                {winner === 'O' && (
                  <span className="text-pink-500 drop-shadow-[0_0_10px_rgba(236,72,153,0.8)]">
                    AI Wins!
                  </span>
                )}
                {winner === 'draw' && (
                  <span className="text-slate-400">
                    It's a Draw!
                  </span>
                )}
              </DialogTitle>
              <DialogDescription className="text-center text-slate-400 mt-2">
                {winner === 'X' && "Congratulations! You beat the AI!"}
                {winner === 'O' && "The AI outplayed you this time. Try again!"}
                {winner === 'draw' && "A perfectly balanced game!"}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="flex justify-center mt-4">
              <Button
                onClick={resetGame}
                className="bg-cyan-600 hover:bg-cyan-700 text-white"
              >
                Play Again
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}
