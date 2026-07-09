/**
 * Jewels Blocks - Block Shape Definitions and Generation
 * Handles block shapes, rotation variants, color assignment, and spawning.
 */

const Blocks = {
    // 5 Jewel Types: Sapphire (1), Amethyst (2), Ruby (3), Emerald (4), Amber/Citrine (5)
    COLOR_COUNT: 5,

    // Block Shapes defined as 2D grids (matrix)
    SHAPES: {
        // 1x1 Single
        SINGLE: [
            [[1]]
        ],
        // 2-cell Lines
        LINE_2: [
            [[1, 1]],
            [[1], [1]]
        ],
        // 3-cell Lines
        LINE_3: [
            [[1, 1, 1]],
            [[1], [1], [1]]
        ],
        // 4-cell Lines
        LINE_4: [
            [[1, 1, 1, 1]],
            [[1], [1], [1], [1]]
        ],
        // 5-cell Lines
        LINE_5: [
            [[1, 1, 1, 1, 1]],
            [[1], [1], [1], [1], [1]]
        ],
        // Squares
        SQUARE_2: [
            [[1, 1], 
             [1, 1]]
        ],
        SQUARE_3: [
            [[1, 1, 1], 
             [1, 1, 1], 
             [1, 1, 1]]
        ],
        // L-Shapes (Small 2x2)
        L_SMALL: [
            [[1, 1], 
             [1, 0]],
            [[1, 1], 
             [0, 1]],
            [[1, 0], 
             [1, 1]],
            [[0, 1], 
             [1, 1]]
        ],
        // L-Shapes (Medium 3x3)
        L_MEDIUM: [
            [[1, 1, 1],
             [1, 0, 0],
             [1, 0, 0]],
            [[1, 1, 1],
             [0, 0, 1],
             [0, 0, 1]],
            [[1, 0, 0],
             [1, 0, 0],
             [1, 1, 1]],
            [[0, 0, 1],
             [0, 0, 1],
             [1, 1, 1]]
        ],
        // L-Shapes (Asymmetric 3x2)
        L_ASYN: [
            [[1, 0],
             [1, 0],
             [1, 1]],
            [[0, 1],
             [0, 1],
             [1, 1]],
            [[1, 1],
             [1, 0],
             [1, 0]],
            [[1, 1],
             [0, 1],
             [0, 1]]
        ],
        // T-Shapes (Small 3x2)
        T_SMALL: [
            [[1, 1, 1],
             [0, 1, 0]],
            [[0, 1, 0],
             [1, 1, 1]],
            [[1, 0],
             [1, 1],
             [1, 0]],
            [[0, 1],
             [1, 1],
             [0, 1]]
        ],
        // T-Shapes (Big 3x3)
        T_BIG: [
            [[1, 1, 1],
             [0, 1, 0],
             [0, 1, 0]],
            [[0, 0, 1],
             [1, 1, 1],
             [0, 0, 1]],
            [[0, 1, 0],
             [0, 1, 0],
             [1, 1, 1]],
            [[1, 0, 0],
             [1, 1, 1],
             [1, 0, 0]]
        ],
        // Z/S-Shapes (3x2)
        Z_SHAPE: [
            [[1, 1, 0],
             [0, 1, 1]],
            [[0, 1],
             [1, 1],
             [1, 0]]
        ],
        S_SHAPE: [
            [[0, 1, 1],
             [1, 1, 0]],
            [[1, 0],
             [1, 1],
             [0, 1]]
        ],
        // Corner-3
        CORNER_3: [
            [[1, 1],
             [1, 0]],
            [[1, 1],
             [0, 1]],
            [[1, 0],
             [1, 1]],
            [[0, 1],
             [1, 1]]
        ]
    },

    /**
     * Spawns a random block shape with a random color index.
     * Weights can be adjusted so very large blocks don't spawn excessively.
     */
    generateRandom() {
        const shapeCategories = Object.keys(this.SHAPES);
        
        // Random category (shape family)
        const randomCategory = shapeCategories[Math.floor(Math.random() * shapeCategories.length)];
        const shapeVariants = this.SHAPES[randomCategory];
        
        // Random rotation variant
        const shapeMatrix = shapeVariants[Math.floor(Math.random() * shapeVariants.length)];
        
        // Random color index (1 to 5)
        const colorIndex = 1 + Math.floor(Math.random() * this.COLOR_COUNT);
        
        // Deep copy the matrix and assign the color index instead of just '1'
        const coloredMatrix = shapeMatrix.map(row => 
            row.map(val => val === 1 ? colorIndex : 0)
        );

        return {
            matrix: coloredMatrix,
            colorIndex: colorIndex,
            rows: coloredMatrix.length,
            cols: coloredMatrix[0].length
        };
    },

    /**
     * Generates a set of 3 blocks to fill the dock.
     */
    generateTrio() {
        return [
            this.generateRandom(),
            this.generateRandom(),
            this.generateRandom()
        ];
    }
};
