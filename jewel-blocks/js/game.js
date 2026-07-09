/**
 * Jewels Blocks - Game Core Engine
 * Manages grid state, scoring, placement check, combos, themes, and board rendering.
 */

const GameEngine = {
    grid: [],
    score: 0,
    highScore: 0,
    consecutiveClears: 0, // Streak for clearing lines in consecutive turns
    gameOver: false,
    placedCellAnimations: [], // Active drop pop animations
    clearingCellAnimations: [], // Active row/col clear shrink animations
    
    // Grid sizing details (calculated dynamically on canvas resize)
    gridSize: 10,
    cellSize: 0,
    padding: 10,
    boardX: 0,
    boardY: 0,
    boardWidth: 0,
    
    // Redraw optimization flag
    needsRedraw: true,
    
    // Easing functions for juice and animation smoothness
    Easing: {
        easeOutBack(t) {
            const c1 = 1.3; // moderate spring overshoot
            const c3 = c1 + 1;
            return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
        },
        easeOutCubic(t) {
            return 1 - Math.pow(1 - t, 3);
        },
        easeInCubic(t) {
            return t * t * t;
        }
    },
    
    // Cached canvases to bypass high-overhead CPU drawing in main gameLoop
    cacheCanvases: {
        empty: null,
        filled: {},
        preview: {}
    },
    
    // Canvas context
    canvas: null,
    ctx: null,
    
    // Current Active Theme
    currentTheme: 'neon-sapphire',
    
    // Color palettes for individual Jewels (consistent across board themes for gameplay recognition)
    jewelPalettes: {
        1: { // Sapphire Blue
            start: '#00f0ff',
            end: '#0055ff',
            glow: 'rgba(0, 240, 255, 0.65)',
            bevelLight: '#dffff3',
            bevelDark: '#002288'
        },
        2: { // Amethyst Purple
            start: '#d500f9',
            end: '#7a00cc',
            glow: 'rgba(213, 0, 249, 0.65)',
            bevelLight: '#ffd6ff',
            bevelDark: '#3d0066'
        },
        3: { // Ruby Red
            start: '#ff1744',
            end: '#b71c1c',
            glow: 'rgba(255, 23, 68, 0.65)',
            bevelLight: '#ffebee',
            bevelDark: '#5f0909'
        },
        4: { // Emerald Green
            start: '#00e676',
            end: '#00833a',
            glow: 'rgba(0, 230, 118, 0.65)',
            bevelLight: '#e8f5e9',
            bevelDark: '#003311'
        },
        5: { // Citrine Amber
            start: '#ffc107',
            end: '#ff6f00',
            glow: 'rgba(255, 193, 7, 0.65)',
            bevelLight: '#fff8e1',
            bevelDark: '#662b00'
        }
    },
    
    // Theme details for Board backgrounds and grids
    themeBoardConfigs: {
        'neon-sapphire': {
            boardBg: '#0e122b',
            gridLine: 'rgba(0, 240, 255, 0.08)',
            emptyCellBg: 'rgba(20, 25, 60, 0.4)',
            emptyCellBorder: 'rgba(0, 240, 255, 0.12)',
            emptyCellGlow: 'rgba(0, 240, 255, 0.02)'
        },
        'classic-ruby': {
            boardBg: '#fcfaf5',
            gridLine: 'rgba(183, 28, 28, 0.07)',
            emptyCellBg: 'rgba(0, 0, 0, 0.02)',
            emptyCellBorder: 'rgba(183, 28, 28, 0.12)',
            emptyCellGlow: 'rgba(255, 23, 68, 0.01)'
        },
        'emerald-zen': {
            boardBg: '#131e18',
            gridLine: 'rgba(0, 230, 118, 0.07)',
            emptyCellBg: 'rgba(25, 38, 30, 0.45)',
            emptyCellBorder: 'rgba(0, 230, 118, 0.12)',
            emptyCellGlow: 'rgba(0, 230, 118, 0.02)'
        }
    },

    init(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        
        // Load High Score from localStorage
        const storedBest = localStorage.getItem('jewelblocks_highscore');
        if (storedBest) {
            this.highScore = parseInt(storedBest, 10);
        }
        
        // Reset/init Grid Matrix
        this.resetGrid();
        
        // Sizing setup
        this.resizeBoard();
        
        // Particle System Init
        ParticleSystem.init(this.jewelPalettes);
    },

    resetGrid() {
        this.grid = [];
        for (let r = 0; r < this.gridSize; r++) {
            this.grid.push(new Array(this.gridSize).fill(0));
        }
        this.placedCellAnimations = [];
        this.clearingCellAnimations = [];
        this.needsRedraw = true;
    },

    update(dt) {
        // Update drop pop animations
        for (let i = this.placedCellAnimations.length - 1; i >= 0; i--) {
            this.placedCellAnimations[i].time -= dt;
            if (this.placedCellAnimations[i].time <= 0) {
                this.placedCellAnimations.splice(i, 1);
            }
        }
        
        // Update clear wipe animations
        for (let i = this.clearingCellAnimations.length - 1; i >= 0; i--) {
            this.clearingCellAnimations[i].time -= dt;
            if (this.clearingCellAnimations[i].time <= 0) {
                this.clearingCellAnimations.splice(i, 1);
            }
        }
    },

    resizeBoard() {
        // Handle High-DPI displays (retina screens) for super sharp vector graphics
        const rect = this.canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        
        this.canvas.width = rect.width * dpr;
        this.canvas.height = rect.height * dpr;
        this.ctx.scale(dpr, dpr);
        
        this.boardWidth = rect.width;
        this.cellSize = (this.boardWidth - (this.padding * 2)) / this.gridSize;
        this.boardX = this.padding;
        this.boardY = this.padding;
        
        // Rebuild rendering cache for the new cellSize
        this.buildCache();
        this.needsRedraw = true;
    },

    setTheme(themeName) {
        this.currentTheme = themeName;
        // Rebuild empty cell background cache with the new theme colors
        this.buildCache();
        this.needsRedraw = true;
    },

    buildCache() {
        if (!this.cellSize || !this.canvas) return;
        
        const size = this.cellSize;
        const config = this.themeBoardConfigs[this.currentTheme] || this.themeBoardConfigs['neon-sapphire'];
        
        // 1. Create Empty Cell Offscreen Canvas
        const emptyCanvas = document.createElement('canvas');
        emptyCanvas.width = size;
        emptyCanvas.height = size;
        const emptyCtx = emptyCanvas.getContext('2d');
        emptyCtx.fillStyle = config.emptyCellBg;
        emptyCtx.strokeStyle = config.emptyCellBorder;
        emptyCtx.lineWidth = 1;
        this.drawRoundedRect(emptyCtx, 2, 2, size - 4, size - 4, 4, true, true);
        this.cacheCanvases.empty = emptyCanvas;
        
        // 2. Create Filled and Preview Offscreen Canvases for the 5 Jewel styles
        this.cacheCanvases.filled = {};
        this.cacheCanvases.preview = {};
        
        for (let i = 1; i <= 5; i++) {
            // Filled Jewel Offscreen
            const filledCanvas = document.createElement('canvas');
            filledCanvas.width = size;
            filledCanvas.height = size;
            const filledCtx = filledCanvas.getContext('2d');
            this.drawJewelCellDirect(filledCtx, 2, 2, size - 4, i, false);
            this.cacheCanvases.filled[i] = filledCanvas;
            
            // Preview Jewel Offscreen
            const previewCanvas = document.createElement('canvas');
            previewCanvas.width = size;
            previewCanvas.height = size;
            const previewCtx = previewCanvas.getContext('2d');
            this.drawJewelCellDirect(previewCtx, 2, 2, size - 4, i, true);
            this.cacheCanvases.preview[i] = previewCanvas;
        }
    },

    /**
     * Check if a block shape can fit into the grid at cell position (startCol, startRow)
     */
    canPlaceBlock(blockMatrix, startCol, startRow) {
        const rows = blockMatrix.length;
        const cols = blockMatrix[0].length;
        
        // Check bounds
        if (startCol < 0 || startRow < 0 || startCol + cols > this.gridSize || startRow + rows > this.gridSize) {
            return false;
        }
        
        // Check grid occupancy
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (blockMatrix[r][c] !== 0) {
                    if (this.grid[startRow + r][startCol + c] !== 0) {
                        return false; // Cell is already occupied
                    }
                }
            }
        }
        
        return true;
    },

    /**
     * Places block onto grid, computes score, and triggers board checking.
     */
    placeBlock(blockMatrix, startCol, startRow, colorIndex) {
        const rows = blockMatrix.length;
        const cols = blockMatrix[0].length;
        let cellsPlaced = 0;
        
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (blockMatrix[r][c] !== 0) {
                    this.grid[startRow + r][startCol + c] = colorIndex;
                    cellsPlaced++;
                    
                    // Trigger pop animation for this cell placement (springy easeOutBack)
                    this.placedCellAnimations.push({
                        row: startRow + r,
                        col: startCol + c,
                        time: 0.22,
                        maxTime: 0.22
                    });
                }
            }
        }
        
        // 1. Placement Score (1 pt per cell block)
        const placementScore = cellsPlaced;
        this.addScore(placementScore);
        
        // Audio: Satisfying thud on drop
        AudioManager.playThud();
        
        // Haptic: short vibe
        this.triggerHaptic(15);
        
        // 2. Check for line clears (horizontal & vertical)
        const clearedLines = this.checkAndClearLines();
        
        if (clearedLines.count > 0) {
            // Increase consecutive clears streak
            this.consecutiveClears++;
            
            // Calculate lines score
            // 100 pts per line, multiplied by combo count (cleared lines simultaneously)
            // Plus consecutive streak bonus
            const lineScore = clearedLines.count * 100;
            const comboMultiplier = clearedLines.count;
            const streakBonus = (this.consecutiveClears - 1) * 50;
            
            const totalTurnScore = (lineScore * comboMultiplier) + streakBonus;
            this.addScore(totalTurnScore);
            
            // Spawn particle explosion along the lines
            ParticleSystem.spawnLineExplosion(clearedLines.cells, this.cellSize, this.boardX, this.boardY);
            
            // Play crystal chime SFX (combos pitch higher)
            AudioManager.playClear(clearedLines.count);
            
            // Trigger longer vibration for clear
            this.triggerHaptic(60);
            
            // Show combo notifier UI
            this.showComboUI(clearedLines.count, this.consecutiveClears);
        } else {
            // Reset consecutive streak if no lines were cleared this turn
            this.consecutiveClears = 0;
        }
        
        this.needsRedraw = true;
        return true;
    },

    /**
     * Checks all rows and columns to find which ones are completed.
     * Clears them and returns data for score/particles.
     */
    checkAndClearLines() {
        const rowsToClear = [];
        const colsToClear = [];
        const cellsToAnimate = []; // cells that were cleared
        
        // Check rows
        for (let r = 0; r < this.gridSize; r++) {
            let rowFull = true;
            for (let c = 0; c < this.gridSize; c++) {
                if (this.grid[r][c] === 0) {
                    rowFull = false;
                    break;
                }
            }
            if (rowFull) rowsToClear.push(r);
        }
        
        // Check columns
        for (let c = 0; c < this.gridSize; c++) {
            let colFull = true;
            for (let r = 0; r < this.gridSize; r++) {
                if (this.grid[r][c] === 0) {
                    colFull = false;
                    break;
                }
            }
            if (colFull) colsToClear.push(c);
        }
        
        // Collect cell data (for particles) and clear them from grid
        const clearedCells = [];
        
        rowsToClear.forEach(r => {
            for (let c = 0; c < this.gridSize; c++) {
                clearedCells.push({ row: r, col: c, colorIndex: this.grid[r][c] });
            }
        });
        
        colsToClear.forEach(c => {
            for (let r = 0; r < this.gridSize; r++) {
                // Avoid duplication if an intersection cell is cleared
                if (!clearedCells.some(cell => cell.row === r && cell.col === c)) {
                    clearedCells.push({ row: r, col: c, colorIndex: this.grid[r][c] });
                }
            }
        });
        
        // Clear cells on grid
        clearedCells.forEach(cell => {
            // Push to visual animations before clearing grid state
            this.clearingCellAnimations.push({
                row: cell.row,
                col: cell.col,
                colorIndex: cell.colorIndex,
                time: 0.25,
                maxTime: 0.25
            });
            this.grid[cell.row][cell.col] = 0;
        });
        
        this.needsRedraw = true;
        
        return {
            count: rowsToClear.length + colsToClear.length,
            cells: clearedCells
        };
    },

    /**
     * Evaluates if any remaining blocks in dock can fit on the board.
     * Returns true if no moves are possible (Game Over).
     */
    checkGameOver(dockBlocks) {
        // If dock blocks has elements, check if ANY of them can fit in ANY grid position
        let hasValidMove = false;
        
        // Filter out empty dock slots
        const activeBlocks = dockBlocks.filter(b => b !== null);
        
        if (activeBlocks.length === 0) {
            return false; // Spawning new trio, will check when spawned
        }
        
        for (const block of activeBlocks) {
            // Scan board cell by cell
            for (let r = 0; r < this.gridSize; r++) {
                for (let c = 0; c < this.gridSize; c++) {
                    if (this.canPlaceBlock(block.matrix, c, r)) {
                        hasValidMove = true;
                        break;
                    }
                }
                if (hasValidMove) break;
            }
            if (hasValidMove) break;
        }
        
        if (!hasValidMove) {
            this.gameOver = true;
            AudioManager.playGameOver();
            this.triggerHaptic([100, 50, 100]);
        }
        
        return !hasValidMove;
    },

    addScore(pts) {
        this.score += pts;
        
        // Update score display element
        document.getElementById('current-score').innerText = this.score;
        
        // Animate score text pop
        const scoreBox = document.getElementById('score-box');
        scoreBox.style.transform = 'scale(1.08)';
        setTimeout(() => scoreBox.style.transform = 'scale(1.0)', 150);
        
        // Score floating popup indicator
        const popup = document.getElementById('score-popup');
        popup.innerText = `+${pts}`;
        popup.classList.remove('animate');
        void popup.offsetWidth; // trigger reflow
        popup.classList.add('animate');
        
        // Handle High Score
        if (this.score > this.highScore) {
            this.highScore = this.score;
            document.getElementById('high-score').innerText = this.highScore;
            localStorage.setItem('jewelblocks_highscore', this.highScore);
        }
    },

    showComboUI(comboCount, streakCount) {
        const notifier = document.getElementById('combo-notifier');
        let text = "";
        
        if (comboCount > 1) {
            text = comboCount === 2 ? "Double Clear! x2" : comboCount === 3 ? "Triple Clear! x3" : "Mega Clear! x" + comboCount;
        }
        
        if (streakCount > 1) {
            text = text ? `${text}<br><span style="font-size:0.6em; opacity:0.9">Streak x${streakCount}</span>` : `Streak x${streakCount}!`;
        }
        
        if (text) {
            notifier.innerHTML = text;
            notifier.classList.remove('show');
            void notifier.offsetWidth; // reflow
            notifier.classList.add('show');
            setTimeout(() => notifier.classList.remove('show'), 1200);
        }
    },

    triggerHaptic(pattern) {
        const vibrationToggle = document.getElementById('toggle-haptic');
        const hapticsEnabled = vibrationToggle ? vibrationToggle.checked : true;
        
        if (hapticsEnabled && navigator.vibrate) {
            navigator.vibrate(pattern);
        }
    },

    // --- CANVAS RENDERING CONTROLLERS ---

    /**
     * Main Canvas Drawing loop. Renders the board grid, placed jewel cells,
     * cell previews/silhouettes, and particles.
     */
    draw(previewData = null) {
        if (!this.ctx) return;
        
        const config = this.themeBoardConfigs[this.currentTheme] || this.themeBoardConfigs['neon-sapphire'];
        
        // Clear canvas
        this.ctx.clearRect(0, 0, this.boardWidth, this.boardWidth);
        
        // 1. Draw Board background
        this.ctx.fillStyle = config.boardBg;
        this.ctx.fillRect(0, 0, this.boardWidth, this.boardWidth);
        
        // 2. Draw Grid and Placed Blocks
        for (let r = 0; r < this.gridSize; r++) {
            for (let c = 0; c < this.gridSize; c++) {
                const cx = this.boardX + c * this.cellSize;
                const cy = this.boardY + r * this.cellSize;
                const value = this.grid[r][c];
                
                if (value === 0) {
                    // Draw Empty grid cell from Cache
                    if (this.cacheCanvases.empty) {
                        this.ctx.drawImage(this.cacheCanvases.empty, cx, cy);
                    } else {
                        this.ctx.fillStyle = config.emptyCellBg;
                        this.ctx.strokeStyle = config.emptyCellBorder;
                        this.ctx.lineWidth = 1;
                        this.drawRoundedRect(this.ctx, cx + 2, cy + 2, this.cellSize - 4, this.cellSize - 4, 4, true, true);
                    }
                } else {
                    // Check if block has active drop impact animation
                    const anim = this.placedCellAnimations.find(a => a.row === r && a.col === c);
                    if (anim) {
                        const progress = 1.0 - (anim.time / anim.maxTime); // 0.0 -> 1.0
                        const scale = this.Easing.easeOutBack(progress); // spring pop-in
                        
                        this.ctx.save();
                        this.ctx.translate(cx + this.cellSize / 2, cy + this.cellSize / 2);
                        this.ctx.scale(scale, scale);
                        this.drawJewelCell(this.ctx, -this.cellSize / 2 + 2, -this.cellSize / 2 + 2, this.cellSize - 4, value, false);
                        this.ctx.restore();
                    } else {
                        // Render filled Jewel blocks normally (drawn from Cache)
                        this.drawJewelCell(this.ctx, cx + 2, cy + 2, this.cellSize - 4, value, false);
                    }
                }
            }
        }
        
        // Draw clearing cells overlay (organic shrink & fade white out)
        this.clearingCellAnimations.forEach(anim => {
            const cx = this.boardX + anim.col * this.cellSize;
            const cy = this.boardY + anim.row * this.cellSize;
            
            const progress = 1.0 - (anim.time / anim.maxTime); // 0.0 -> 1.0
            const scale = 1.0 - this.Easing.easeInCubic(progress); // accelerate shrink
            const opacity = 1.0 - this.Easing.easeOutCubic(progress); // smooth fade
            
            this.ctx.save();
            this.ctx.globalAlpha = opacity;
            this.ctx.translate(cx + this.cellSize / 2, cy + this.cellSize / 2);
            this.ctx.scale(scale, scale);
            
            // Draw Jewel (using the direct fallback or cached draw)
            this.drawJewelCell(this.ctx, -this.cellSize / 2 + 2, -this.cellSize / 2 + 2, this.cellSize - 4, anim.colorIndex, false);
            
            // White hot core flash overlay
            this.ctx.fillStyle = `rgba(255, 255, 255, ${0.8 * (1.0 - progress)})`;
            this.drawRoundedRect(this.ctx, -this.cellSize / 2 + 2, -this.cellSize / 2 + 2, this.cellSize - 4, this.cellSize - 4, 6, true, false);
            
            this.ctx.restore();
        });
        
        // 3. Draw Preview Silhouette (if block is being dragged over valid cells)
        if (previewData && previewData.isValid) {
            const { matrix, col, row, colorIndex } = previewData;
            const rows = matrix.length;
            const cols = matrix[0].length;
            
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    if (matrix[r][c] !== 0) {
                        const targetCol = col + c;
                        const targetRow = row + r;
                        
                        // Safeguard check
                        if (targetCol >= 0 && targetCol < this.gridSize && targetRow >= 0 && targetRow < this.gridSize) {
                            const cx = this.boardX + targetCol * this.cellSize;
                            const cy = this.boardY + targetRow * this.cellSize;
                            
                            // Draw silhouette cell (pre-rendered translucent jewel)
                            this.drawJewelCell(this.ctx, cx + 2, cy + 2, this.cellSize - 4, colorIndex, true);
                        }
                    }
                }
            }
        }
        
        // 4. Render Particle overlay
        ParticleSystem.draw(this.ctx);
    },

    /**
     * Fast cached drawing router. Matches against standard cell sizing to
     * bypass canvas procedural vector computations at 60fps.
     */
    drawJewelCell(ctx, x, y, size, colorIndex, isPreview) {
        // Check if drawing standard board cell size to read directly from GPU offscreen cache
        if (Math.abs(size - (this.cellSize - 4)) < 1) {
            const cache = isPreview ? this.cacheCanvases.preview[colorIndex] : this.cacheCanvases.filled[colorIndex];
            if (cache) {
                // Adjust position since cache canvas draws with the 2px padding included (starts 0,0)
                ctx.drawImage(cache, x - 2, y - 2);
                return;
            }
        }
        
        // Fallback for non-standard sizing (e.g. mini blocks in dock slots)
        this.drawJewelCellDirect(ctx, x, y, size, colorIndex, isPreview);
    },

    /**
     * High-fidelity vector drawing for glossy, faceted Jewel style cells.
     */
    drawJewelCellDirect(ctx, x, y, size, colorIndex, isPreview) {
        ctx.save();
        
        const colors = this.jewelPalettes[colorIndex] || this.jewelPalettes[1];
        
        if (isPreview) {
            // Semi-transparent ghost preview silhouette
            ctx.globalAlpha = 0.45;
            ctx.fillStyle = colors.start;
            this.drawRoundedRect(ctx, x, y, size, size, 6, true, false);
            
            ctx.strokeStyle = colors.start;
            ctx.lineWidth = 1.8;
            this.drawRoundedRect(ctx, x, y, size, size, 6, false, true);
            ctx.restore();
            return;
        }
        
        // Glossy bevel structure
        const gradient = ctx.createLinearGradient(x, y, x + size, y + size);
        gradient.addColorStop(0, colors.start);
        gradient.addColorStop(1, colors.end);
        
        // Glow effect for filled cells
        ctx.shadowColor = colors.glow;
        ctx.shadowBlur = 8;
        
        ctx.fillStyle = gradient;
        this.drawRoundedRect(ctx, x, y, size, size, 6, true, false);
        
        ctx.shadowBlur = 0; // Disable shadows for interior facets
        
        // Inner Bevel Facet Shading (luxury crystal cuts)
        // Top-left light edge
        ctx.strokeStyle = colors.bevelLight;
        ctx.lineWidth = size * 0.06;
        ctx.beginPath();
        ctx.moveTo(x + 2, y + size - 2);
        ctx.lineTo(x + 2, y + 2);
        ctx.lineTo(x + size - 2, y + 2);
        ctx.stroke();
        
        // Bottom-right shadow edge
        ctx.strokeStyle = colors.bevelDark;
        ctx.lineWidth = size * 0.06;
        ctx.beginPath();
        ctx.moveTo(x + 2, y + size - 2);
        ctx.lineTo(x + size - 2, y + size - 2);
        ctx.lineTo(x + size - 2, y + 2);
        ctx.stroke();

        // High gloss Diamond cut facet highlight (small center-top-left diamond shape)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.beginPath();
        const coreX = x + size * 0.3;
        const coreY = y + size * 0.3;
        const coreS = size * 0.15;
        ctx.moveTo(coreX, coreY - coreS);
        ctx.lineTo(coreX + coreS, coreY);
        ctx.lineTo(coreX, coreY + coreS);
        ctx.lineTo(coreX - coreS, coreY);
        ctx.closePath();
        ctx.fill();
        
        ctx.restore();
    },

    /**
     * Rect drawing helper with configurable border-radius.
     */
    drawRoundedRect(ctx, x, y, w, h, r, fill = true, stroke = false) {
        if (w < 2 * r) r = w / 2;
        if (h < 2 * r) r = h / 2;
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
        if (fill) ctx.fill();
        if (stroke) ctx.stroke();
    }
};
