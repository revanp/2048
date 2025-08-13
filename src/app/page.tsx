
'use client';

import React, { useState, useEffect, useCallback } from 'react';

const GRID_SIZE = 4;
const TILE_COUNT = GRID_SIZE * GRID_SIZE;

// --- Helper Functions ---
type Grid = (number | null)[][];

const createEmptyGrid = (): Grid => Array(GRID_SIZE).fill(null).map(() => Array(GRID_SIZE).fill(null));

const addRandomTile = (grid: Grid): Grid => {
  const newGrid = grid.map(row => [...row]);
  const availableSpots: { x: number; y: number }[] = [];
  for (let i = 0; i < GRID_SIZE; i++) {
    for (let j = 0; j < GRID_SIZE; j++) {
      if (newGrid[i][j] === null) {
        availableSpots.push({ x: i, y: j });
      }
    }
  }

  if (availableSpots.length > 0) {
    const { x, y } = availableSpots[Math.floor(Math.random() * availableSpots.length)];
    newGrid[x][y] = Math.random() < 0.9 ? 2 : 4;
  }
  return newGrid;
};

const rotateGrid = (grid: Grid): Grid => {
    const newGrid = createEmptyGrid();
    for (let i = 0; i < GRID_SIZE; i++) {
        for (let j = 0; j < GRID_SIZE; j++) {
            newGrid[i][j] = grid[GRID_SIZE - j - 1][i];
        }
    }
    return newGrid;
};

const slideRow = (row: (number | null)[]): (number | null)[] => {
    const arr = row.filter(val => val);
    const missing = GRID_SIZE - arr.length;
    const zeros = Array(missing).fill(null);
    return arr.concat(zeros);
};

const mergeRow = (row: (number | null)[]): (number | null)[] => {
    const newRow = [...row];
    for (let i = 0; i < GRID_SIZE - 1; i++) {
        if (newRow[i] !== null && newRow[i] === newRow[i + 1]) {
            newRow[i] = newRow[i]! * 2;
            newRow[i + 1] = null;
        }
    }
    return newRow;
};

const isGridEqual = (grid1: Grid, grid2: Grid): boolean => {
    return JSON.stringify(grid1) === JSON.stringify(grid2);
}

// --- Types for tile movement tracking ---
type TileMovement = {
  value: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  isNew?: boolean;
  isMerged?: boolean;
};

// --- Custom Hook for Game Logic ---
const useGameLogic = () => {
  const [grid, setGrid] = useState<Grid>(createEmptyGrid());
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [ws, setWs] = useState<WebSocket | null>(null);
  const [newTiles, setNewTiles] = useState<Set<string>>(new Set());
  const [mergedTiles, setMergedTiles] = useState<Set<string>>(new Set());
  const [tileMovements, setTileMovements] = useState<TileMovement[]>([]);
  const [isAnimating, setIsAnimating] = useState(false);

  // Load best score from localStorage
  useEffect(() => {
    const savedBestScore = localStorage.getItem('2048-best-score');
    if (savedBestScore) {
      setBestScore(parseInt(savedBestScore));
    }
  }, []);

  // Save best score to localStorage
  useEffect(() => {
    if (score > bestScore) {
      setBestScore(score);
      localStorage.setItem('2048-best-score', score.toString());
    }
  }, [score, bestScore]);

  useEffect(() => {
    const socket = new WebSocket('ws://localhost:8080');
    setWs(socket);

    socket.onopen = () => {
      console.log('WebSocket connected');
      // Request initial grid state from server or start new game
      // For simplicity, we'll start a new game on connect
      const newGrid = addRandomTile(addRandomTile(createEmptyGrid()));
      setGrid(newGrid);
      socket.send(JSON.stringify(newGrid));
    };

    socket.onmessage = (event) => {
      const newGrid = JSON.parse(event.data);
      setGrid(newGrid);
    };

    socket.onclose = () => {
      console.log('WebSocket disconnected');
    };

    return () => {
      socket.close();
    };
  }, []);

  const calculateScore = (grid: Grid): number => {
    let total = 0;
    grid.forEach(row => {
      row.forEach(value => {
        if (value) total += value;
      });
    });
    return total;
  };

  const calculateTileMovements = (oldGrid: Grid, newGrid: Grid, direction: 'up' | 'down' | 'left' | 'right'): TileMovement[] => {
    const movements: TileMovement[] = [];
    
    // First, map old grid tiles to track their movements
    const oldTiles: Array<{value: number, x: number, y: number}> = [];
    oldGrid.forEach((row, x) => {
      row.forEach((value, y) => {
        if (value) {
          oldTiles.push({value, x, y});
        }
      });
    });

    // Now find where each old tile ended up
    oldTiles.forEach(oldTile => {
      // Find the expected final position based on movement direction
      let targetX = oldTile.x;
      let targetY = oldTile.y;
      
      // Simulate the slide for this tile
      if (direction === 'left') {
        // Find leftmost available position
        for (let y = 0; y < oldTile.y; y++) {
          if (newGrid[oldTile.x][y] === oldTile.value) {
            targetY = y;
            break;
          }
        }
      } else if (direction === 'right') {
        // Find rightmost available position
        for (let y = GRID_SIZE - 1; y > oldTile.y; y--) {
          if (newGrid[oldTile.x][y] === oldTile.value) {
            targetY = y;
            break;
          }
        }
      } else if (direction === 'up') {
        // Find topmost available position
        for (let x = 0; x < oldTile.x; x++) {
          if (newGrid[x][oldTile.y] === oldTile.value) {
            targetX = x;
            break;
          }
        }
      } else if (direction === 'down') {
        // Find bottommost available position
        for (let x = GRID_SIZE - 1; x > oldTile.x; x--) {
          if (newGrid[x][oldTile.y] === oldTile.value) {
            targetX = x;
            break;
          }
        }
      }

      // If tile moved, add to movements
      if (targetX !== oldTile.x || targetY !== oldTile.y) {
        movements.push({
          value: oldTile.value,
          fromX: oldTile.x,
          fromY: oldTile.y,
          toX: targetX,
          toY: targetY
        });
      }
    });

    return movements;
  };

  const move = useCallback((direction: 'up' | 'down' | 'left' | 'right') => {
    if (isAnimating) return; // Prevent moves during animation
    
    const currentGrid = grid.map(row => [...row]);
    const originalGrid = currentGrid.map(row => [...row]);
    let rotatedGrid = currentGrid.map(row => [...row]);

    if (direction === 'up') {
        rotatedGrid = rotateGrid(rotatedGrid);
        rotatedGrid = rotateGrid(rotatedGrid);
        rotatedGrid = rotateGrid(rotatedGrid);
    } else if (direction === 'right') {
        rotatedGrid = rotateGrid(rotatedGrid);
        rotatedGrid = rotateGrid(rotatedGrid);
    } else if (direction === 'down') {
        rotatedGrid = rotateGrid(rotatedGrid);
    }

    let newGrid: Grid = [];
    for (let i = 0; i < GRID_SIZE; i++) {
        let row = slideRow(rotatedGrid[i]);
        row = mergeRow(row);
        row = slideRow(row);
        newGrid.push(row);
    }

    if (direction === 'up') {
        newGrid = rotateGrid(newGrid);
    } else if (direction === 'right') {
        newGrid = rotateGrid(newGrid);
        newGrid = rotateGrid(newGrid);
    } else if (direction === 'down') {
        newGrid = rotateGrid(newGrid);
        newGrid = rotateGrid(newGrid);
        newGrid = rotateGrid(newGrid);
    }

    if (!isGridEqual(originalGrid, newGrid)) {
        // Calculate tile movements for animation
        const movements = calculateTileMovements(originalGrid, newGrid, direction);
        
        // Start animation
        setIsAnimating(true);
        setTileMovements(movements);
        
        // Let animation complete naturally
        setTimeout(() => {
          const finalGrid = addRandomTile(newGrid);
          
          // Update grid state
          setGrid(finalGrid);
          setScore(calculateScore(finalGrid));
          
          // Clear movements
          setTileMovements([]);
          
          // Track new tiles
          const newTilesSet = new Set<string>();
          finalGrid.forEach((row, rowIndex) => {
            row.forEach((value, colIndex) => {
              if (value && newGrid[rowIndex][colIndex] !== value) {
                newTilesSet.add(`${rowIndex}-${colIndex}`);
              }
            });
          });
          
          setNewTiles(newTilesSet);
          
          // End animation state
          setTimeout(() => {
            setIsAnimating(false);
            setNewTiles(new Set());
          }, 100);
          
          if (ws && ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify(finalGrid));
          }
        }, 650); // Match tile animation duration
    }
  }, [grid, isAnimating, ws]);

  const resetGame = useCallback(() => {
    const newGrid = addRandomTile(addRandomTile(createEmptyGrid()));
    setGrid(newGrid);
    setScore(0);
    setNewTiles(new Set());
    setMergedTiles(new Set());
  }, []);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    switch (e.key) {
      case 'ArrowUp':
        e.preventDefault();
        move('up');
        break;
      case 'ArrowDown':
        e.preventDefault();
        move('down');
        break;
      case 'ArrowLeft':
        e.preventDefault();
        move('left');
        break;
      case 'ArrowRight':
        e.preventDefault();
        move('right');
        break;
      case 'r':
      case 'R':
        e.preventDefault();
        resetGame();
        break;
    }
  }, [move, resetGame]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleKeyDown]);

  return { grid, score, bestScore, newTiles, mergedTiles, tileMovements, isAnimating, move, resetGame };
};

// --- Components ---
const Tile = ({ value, x, y, isNew = false, isMerged = false, fromX, fromY }: { 
  value: number | null; 
  x: number; 
  y: number;
  isNew?: boolean;
  isMerged?: boolean;
  fromX?: number;
  fromY?: number;
}) => {
  // Handle smooth slide animation
  const [isMoving, setIsMoving] = useState(false);
  const [currentPosition, setCurrentPosition] = useState({ x, y });

  // Simple animation approach
  const [isAnimating, setIsAnimating] = useState(false);
  
  useEffect(() => {
    if (fromX !== undefined && fromY !== undefined) {
      setIsAnimating(true);
      
      // Start animation after a small delay
      const timer = setTimeout(() => {
        setIsAnimating(false);
      }, 650);
      
      return () => clearTimeout(timer);
    }
  }, [fromX, fromY]);
  
  // Use from position if animating, otherwise target position
  const displayX = isAnimating && fromX !== undefined ? fromX : x;
  const displayY = isAnimating && fromY !== undefined ? fromY : y;
  
  const style = {
    left: `calc(${displayY} * (var(--cell-size) + var(--grid-gap)) + var(--grid-gap))`,
    top: `calc(${displayX} * (var(--cell-size) + var(--grid-gap)) + var(--grid-gap))`,
    transition: isAnimating ? 'all 0.6s cubic-bezier(0.25, 0.46, 0.45, 0.94)' : 'none'
  };
  
  if (!value) return null;
  
  const className = `tile tile-${value}${isNew ? ' tile-new' : ''}${isMerged ? ' tile-merged' : ''}`;
  
  return (
    <div 
      className={className} 
      style={style}
      data-key={`${x}-${y}`}
    >
      {value}
    </div>
  );
};

const GameBoard = () => {
  const { grid, score, bestScore, newTiles, mergedTiles, tileMovements, isAnimating, move, resetGame } = useGameLogic();
  const [touchStart, setTouchStart] = useState<{ x: number; y: number } | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStart({
      x: e.touches[0].clientX,
      y: e.touches[0].clientY
    });
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStart) return;

    const touchEnd = {
      x: e.changedTouches[0].clientX,
      y: e.changedTouches[0].clientY
    };

    const diffX = touchStart.x - touchEnd.x;
    const diffY = touchStart.y - touchEnd.y;
    const minSwipeDistance = 50;

    if (Math.abs(diffX) > Math.abs(diffY)) {
      if (Math.abs(diffX) > minSwipeDistance) {
        if (diffX > 0) {
          // Swipe left
          move('left');
        } else {
          // Swipe right
          move('right');
        }
      }
    } else {
      if (Math.abs(diffY) > minSwipeDistance) {
        if (diffY > 0) {
          // Swipe up
          move('up');
        } else {
          // Swipe down
          move('down');
        }
      }
    }

    setTouchStart(null);
  };

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
        <h1 style={{textAlign: 'center', fontSize: 'clamp(2rem, 8vw, 4rem)', fontWeight: 'bold', color: '#776e65', marginBottom: '0.5rem', marginTop: '0'}}>2048</h1>
        
        {/* Score Display */}
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          gap: '1rem',
          marginBottom: '1rem',
          flexWrap: 'wrap'
        }}>
          <div style={{
            background: '#bbada0',
            padding: '0.5rem 1rem',
            borderRadius: '6px',
            textAlign: 'center',
            minWidth: '80px'
          }}>
            <div style={{color: '#eee4da', fontSize: '0.7rem', fontWeight: 'bold'}}>SCORE</div>
            <div style={{color: '#f9f6f2', fontSize: '1.2rem', fontWeight: 'bold'}}>{score}</div>
          </div>
          
          <div style={{
            background: '#bbada0',
            padding: '0.5rem 1rem',
            borderRadius: '6px',
            textAlign: 'center',
            minWidth: '80px'
          }}>
            <div style={{color: '#eee4da', fontSize: '0.7rem', fontWeight: 'bold'}}>BEST</div>
            <div style={{color: '#f9f6f2', fontSize: '1.2rem', fontWeight: 'bold'}}>{bestScore}</div>
          </div>
        </div>

        {/* Game Board */}
        <div 
          className={`board ${isAnimating ? 'animating' : ''}`}
          onTouchStart={isAnimating ? undefined : handleTouchStart}
          onTouchEnd={isAnimating ? undefined : handleTouchEnd}
          style={{ 
            touchAction: 'none',
            pointerEvents: isAnimating ? 'none' : 'auto'
          }}
        >
        {Array.from({ length: TILE_COUNT }).map((_, i) => (
            <div key={i} className="cell"></div>
        ))}
        {/* Render tiles with smooth animations */}
        {grid.map((row, rowIndex) =>
          row.map((value, colIndex) => {
            if (!value) return null;
            
            // Find if this tile is moving from a previous position
            const movement = tileMovements.find(m => 
              m.toX === rowIndex && m.toY === colIndex && m.value === value
            );
            
            return (
              <Tile 
                key={`${rowIndex}-${colIndex}-${value}`} 
                value={value} 
                x={rowIndex} 
                y={colIndex}
                fromX={movement?.fromX}
                fromY={movement?.fromY}
                isNew={newTiles.has(`${rowIndex}-${colIndex}`)}
                isMerged={mergedTiles.has(`${rowIndex}-${colIndex}`)}
              />
            );
          })
        )}
        </div>

        {/* Controls and Instructions */}
        <div style={{textAlign: 'center', marginTop: '1rem', color: '#776e65'}}>
          <button 
            onClick={resetGame}
            style={{
              background: '#8f7a66',
              color: '#f9f6f2',
              border: 'none',
              padding: '0.6rem 1.2rem',
              borderRadius: '6px',
              fontSize: '1rem',
              fontWeight: 'bold',
              cursor: 'pointer',
              marginBottom: '0.5rem',
              transition: 'background-color 0.2s ease'
            }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#7f6a56'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#8f7a66'}
          >
            New Game
          </button>
          <div style={{fontSize: '0.9rem', lineHeight: '1.4'}}>
            <p>Use arrow keys or swipe to move tiles</p>
            <p>Combine tiles to reach 2048!</p>
            <p style={{fontSize: '0.8rem', opacity: 0.8}}>Press R to reset game</p>
          </div>
        </div>
    </div>
  );
};

export default GameBoard;