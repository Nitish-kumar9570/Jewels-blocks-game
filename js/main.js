/**
 * Jewels Blocks - Entry Point & Drag and Drop Controller
 * Wireframe linking canvas events, dock slots, dragging states, particles loop, and UI controls.
 */

let dockBlocks = [null, null, null];
let isDragging = false;
let draggedSlot = null;
let draggedBlock = null;
let dragCanvas = null;
let dragOffset = { x: 0, y: 0 };
let currentPreview = null;

// Pointer coordinate tracking for requestAnimationFrame throttling
let pointerX = 0;
let pointerY = 0;
let pointerMoved = false;
let boardRect = null; // Cached geometry to prevent layout thrashing

// Sizing reference for dock items
const MINI_CELL_SIZE = 16; 
// Vertical drag offset so fingers don't block the jewel visual (specifically on touch screens)
const DRAG_VERTICAL_OFFSET = -65; 

// Timing variables for the game loop
let lastTime = 0;

/**
 * Initializes the game and wires UI, Audio, and Canvas elements.
 */
window.addEventListener('DOMContentLoaded', () => {
    // 1. Initialize Game Engine
    GameEngine.init('game-board');
    
    // 2. Initialize UI Manager with restart callback
    UI.init(restartGame);
    
    // 3. Spawn initial blocks
    spawnNewTrio();
    
    // 4. Start main animation loop
    lastTime = performance.now();
    requestAnimationFrame(gameLoop);
    
    // 5. Handle resizing
    window.addEventListener('resize', () => {
        GameEngine.resizeBoard();
        renderDock();
    });
    
    // 6. Bind Global Pointer Drag Events
    bindDragEvents();
});

function gameLoop(timestamp) {
    const dt = (timestamp - lastTime) / 1000; // in seconds
    lastTime = timestamp;
    
    // 1. Process pointer movements aligned with the screen paint/refresh cycle (throttles pointermove event rates)
    if (isDragging && pointerMoved) {
        updateDragPreviewPosition();
        evaluateBoardIntersectionPosition();
        pointerMoved = false;
    }
    
    // 2. Detect if any active visual animations are in progress
    const hasActiveAnimations = 
        GameEngine.placedCellAnimations.length > 0 || 
        GameEngine.clearingCellAnimations.length > 0 || 
        ParticleSystem.particles.length > 0;
        
    // 3. Only run updating and rendering if dirty (saves massive battery & prevents mobile throttling)
    const isDirty = hasActiveAnimations || isDragging || GameEngine.needsRedraw;
    
    if (isDirty) {
        // Update animations & particle states
        GameEngine.update(dt);
        ParticleSystem.update(dt);
        
        // Redraw board canvas with active drag silhouette
        GameEngine.draw(currentPreview);
        
        // Reset dirty flag
        GameEngine.needsRedraw = false;
    }
    
    // Keep looping
    requestAnimationFrame(gameLoop);
}

/**
 * Resets board, score, streaks, and dock for a fresh session.
 */
function restartGame() {
    GameEngine.resetGrid();
    GameEngine.score = 0;
    GameEngine.consecutiveClears = 0;
    GameEngine.gameOver = false;
    document.getElementById('current-score').innerText = 0;
    
    // Reset particles
    ParticleSystem.clear();
    
    // Respawn dock
    spawnNewTrio();
    
    // Redraw
    GameEngine.draw();
}

/**
 * Spawns 3 blocks and renders them.
 */
function spawnNewTrio() {
    dockBlocks = Blocks.generateTrio();
    renderDock();
    
    // Check if player is already out of moves on spawn (rare but possible with very bad layout)
    GameEngine.checkGameOver(dockBlocks);
}

/**
 * Draws the 3 blocks in the bottom dock slots.
 */
function renderDock(animatedSlots = []) {
    for (let i = 0; i < 3; i++) {
        const slot = document.getElementById(`slot-${i}`);
        slot.innerHTML = ''; // Clear previous content
        
        const block = dockBlocks[i];
        if (!block) {
            slot.classList.add('empty');
            continue;
        }
        
        slot.classList.remove('empty');
        
        // Create canvas for rendering mini block
        const canvas = document.createElement('canvas');
        canvas.className = 'block-canvas';
        if (animatedSlots.includes(i)) {
            canvas.classList.add('scale-in');
        }
        
        // Adjust cell size so block fits centered
        const maxDimension = Math.max(block.cols, block.rows);
        const cellSize = Math.min(22, Math.floor(76 / maxDimension));
        
        canvas.width = block.cols * cellSize;
        canvas.height = block.rows * cellSize;
        
        const ctx = canvas.getContext('2d');
        
        // Draw each colored cell in mini block
        for (let r = 0; r < block.rows; r++) {
            for (let c = 0; c < block.cols; c++) {
                if (block.matrix[r][c] !== 0) {
                    GameEngine.drawJewelCell(ctx, c * cellSize + 1, r * cellSize + 1, cellSize - 2, block.colorIndex, false);
                }
            }
        }
        
        slot.appendChild(canvas);
    }
}

/**
 * Coordinates custom Pointer (Mouse/Touch) Drag and Drop events.
 */
function bindDragEvents() {
    const slots = document.querySelectorAll('.dock-slot');
    
    slots.forEach(slot => {
        slot.addEventListener('pointerdown', (e) => {
            const slotIdx = parseInt(slot.dataset.slot, 10);
            const block = dockBlocks[slotIdx];
            
            // Exit if empty slot or game is over
            if (!block || GameEngine.gameOver) return;
            
            // Cache the board bounding box at drag start to prevent layout thrashing
            boardRect = GameEngine.canvas.getBoundingClientRect();
            
            // Start Drag state
            isDragging = true;
            draggedSlot = slotIdx;
            draggedBlock = block;
            currentPreview = null;
            
            // Initialize coordinates
            pointerX = e.clientX;
            pointerY = e.clientY;
            pointerMoved = true;
            
            // Play Whoosh Sound
            AudioManager.playWhoosh();
            
            // Hide the original block canvas inside the dock slot
            const miniCanvas = slot.querySelector('.block-canvas');
            if (miniCanvas) miniCanvas.style.opacity = '0.0';
            
            // Create Floating Drag Preview
            createDragPreview(e, block);
            
            // Capture pointer moves anywhere
            slot.setPointerCapture(e.pointerId);
        });
        
        slot.addEventListener('pointermove', (e) => {
            if (!isDragging || draggedSlot !== parseInt(slot.dataset.slot, 10)) return;
            
            // Simply capture coordinates and set flag - calculations are throttled in the gameLoop
            pointerX = e.clientX;
            pointerY = e.clientY;
            pointerMoved = true;
        });
        
        slot.addEventListener('pointerup', (e) => {
            if (!isDragging || draggedSlot !== parseInt(slot.dataset.slot, 10)) return;
            
            // Release pointer capture
            slot.releasePointerCapture(e.pointerId);
            
            const dragContainer = document.getElementById('drag-container');
            const miniCanvas = slot.querySelector('.block-canvas');
            
            if (currentPreview && currentPreview.isValid) {
                // Place block on grid
                GameEngine.placeBlock(draggedBlock.matrix, currentPreview.col, currentPreview.row, draggedBlock.colorIndex);
                
                // Generate a new block for this slot immediately (back to back)
                dockBlocks[draggedSlot] = Blocks.generateRandom();
                
                // Clean up drag container
                dragContainer.innerHTML = '';
                
                // Refresh dock display and animate the new block slot
                renderDock([draggedSlot]);
                
                // Check if remaining blocks can fit (with the newly spawned block)
                const gameOverOccurred = GameEngine.checkGameOver(dockBlocks);
                if (gameOverOccurred) {
                    UI.showGameOver(GameEngine.score, GameEngine.highScore, GameEngine.score >= GameEngine.highScore);
                }
            } else {
                // Return block to dock with smooth transition
                returnBlockToDock(slot, dragContainer, miniCanvas);
            }
            
            // Clear dragging state
            isDragging = false;
            draggedSlot = null;
            draggedBlock = null;
            currentPreview = null;
            pointerMoved = false;
            boardRect = null;
        });

        slot.addEventListener('pointercancel', (e) => {
            if (!isDragging || draggedSlot !== parseInt(slot.dataset.slot, 10)) return;
            
            // Release pointer capture
            slot.releasePointerCapture(e.pointerId);
            
            const dragContainer = document.getElementById('drag-container');
            const miniCanvas = slot.querySelector('.block-canvas');
            
            // Return block to dock with smooth transition
            returnBlockToDock(slot, dragContainer, miniCanvas);
            
            // Clear dragging state
            isDragging = false;
            draggedSlot = null;
            draggedBlock = null;
            currentPreview = null;
            pointerMoved = false;
            boardRect = null;
        });
    });

    // Prevent browser elastic page scrolling/bounce on mobile touch screens while dragging blocks
    window.addEventListener('touchmove', (e) => {
        if (isDragging) {
            e.preventDefault();
        }
    }, { passive: false });
}

/**
 * Creates the floating container at full scale.
 */
function createDragPreview(e, block) {
    const dragContainer = document.getElementById('drag-container');
    dragContainer.innerHTML = ''; // clear
    dragContainer.style.transition = 'none';
    dragContainer.classList.remove('returning');
    
    // Create canvas matching board cell size
    dragCanvas = document.createElement('canvas');
    const cellSize = GameEngine.cellSize;
    dragCanvas.width = block.cols * cellSize;
    dragCanvas.height = block.rows * cellSize;
    
    const ctx = dragCanvas.getContext('2d');
    
    // Render full scale block using standard cached cell sizing (cellSize - 4) for instant drawing
    for (let r = 0; r < block.rows; r++) {
        for (let c = 0; c < block.cols; c++) {
            if (block.matrix[r][c] !== 0) {
                GameEngine.drawJewelCell(ctx, c * cellSize + 2, r * cellSize + 2, cellSize - 4, block.colorIndex, false);
            }
        }
    }
    
    dragContainer.appendChild(dragCanvas);
    
    // Position drag preview relative to page coordinates
    const x = e.clientX - dragCanvas.width / 2;
    const y = e.clientY - dragCanvas.height / 2 + DRAG_VERTICAL_OFFSET;
    
    // Reset left/top layout offsets to zero, position via transform instead
    dragContainer.style.left = '0px';
    dragContainer.style.top = '0px';
    dragContainer.style.display = 'block';
    
    // Translate and scale in a single composite pass
    dragContainer.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1.0)`;
}

/**
 * Updates floating preview position using cached pointer coordinates (called by gameLoop)
 */
function updateDragPreviewPosition() {
    const dragContainer = document.getElementById('drag-container');
    if (!dragCanvas) return;
    
    const x = pointerX - dragCanvas.width / 2;
    const y = pointerY - dragCanvas.height / 2 + DRAG_VERTICAL_OFFSET;
    
    dragContainer.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1.0)`;
}

/**
 * Maps dragging position to grid cell placement checks using cached coordinates and boardRect
 */
function evaluateBoardIntersectionPosition() {
    if (!boardRect) return;
    
    // Locate block top-left position relative to board canvas
    const dragX = pointerX - dragCanvas.width / 2;
    const dragY = pointerY - dragCanvas.height / 2 + DRAG_VERTICAL_OFFSET;
    
    const boardRelativeX = dragX - boardRect.left;
    const boardRelativeY = dragY - boardRect.top;
    
    // Map relative coordinates to snap grid indices
    const snapCol = Math.round((boardRelativeX - GameEngine.boardX) / GameEngine.cellSize);
    const snapRow = Math.round((boardRelativeY - GameEngine.boardY) / GameEngine.cellSize);
    
    // Validate if it fits
    if (GameEngine.canPlaceBlock(draggedBlock.matrix, snapCol, snapRow)) {
        currentPreview = {
            matrix: draggedBlock.matrix,
            col: snapCol,
            row: snapRow,
            colorIndex: draggedBlock.colorIndex,
            isValid: true
        };
    } else {
        // Only trigger preview visual if pointer is generally within board boundaries
        const paddingLimit = GameEngine.cellSize * 1.5;
        const insideBoard = (
            boardRelativeX > -paddingLimit &&
            boardRelativeX < boardRect.width + paddingLimit &&
            boardRelativeY > -paddingLimit &&
            boardRelativeY < boardRect.height + paddingLimit
        );
        
        if (insideBoard) {
            currentPreview = {
                matrix: draggedBlock.matrix,
                col: snapCol,
                row: snapRow,
                colorIndex: draggedBlock.colorIndex,
                isValid: false
            };
        } else {
            currentPreview = null;
        }
    }
}

/**
 * Returns block back to dock slot.
 */
function returnBlockToDock(slot, dragContainer, miniCanvas) {
    const slotRect = slot.getBoundingClientRect();
    
    // Add returning physics transition
    dragContainer.classList.add('returning');
    
    // Sizing calculations for original scale and center positions
    const maxDimension = Math.max(draggedBlock.cols, draggedBlock.rows);
    const miniCellSize = Math.min(22, Math.floor(76 / maxDimension));
    const miniW = draggedBlock.cols * miniCellSize;
    const miniH = draggedBlock.rows * miniCellSize;
    
    const scaleRatio = miniCellSize / GameEngine.cellSize;
    
    // Target position is centered inside the slot rect
    const targetX = slotRect.left + (slotRect.width - miniW) / 2;
    const targetY = slotRect.top + (slotRect.height - miniH) / 2;
    
    const translateX = targetX - (dragCanvas.width - miniW) / 2;
    const translateY = targetY - (dragCanvas.height - miniH) / 2;
    
    // Translate and shrink block back to slot
    dragContainer.style.transform = `translate3d(${translateX}px, ${translateY}px, 0) scale(${scaleRatio})`;
    
    // Restore layout once animation completes
    setTimeout(() => {
        dragContainer.innerHTML = '';
        dragContainer.style.display = 'none';
        dragContainer.classList.remove('returning');
        if (miniCanvas) miniCanvas.style.opacity = '1.0';
    }, 280);
}
