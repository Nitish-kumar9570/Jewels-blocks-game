/**
 * Jewels Blocks - Juice Particle System
 * Spawns crystal shards and twinkling sparkles when jewel rows/columns are cleared.
 */

class Particle {
    constructor(x, y, colorIndex, themeColors) {
        this.x = x;
        this.y = y;
        
        // Random velocity in radial directions
        const angle = Math.random() * Math.PI * 2;
        const speed = 100 + Math.random() * 250; // px per second
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed - (50 + Math.random() * 50); // slight upward bias (gravity resistant)
        
        // Particle properties
        this.size = 6 + Math.random() * 12;
        this.colorIndex = colorIndex;
        this.themeColors = themeColors;
        this.alpha = 1.0;
        this.life = 0.5 + Math.random() * 0.5; // duration in seconds
        this.totalLife = this.life;
        
        // Rotation for crystal shards
        this.rotation = Math.random() * Math.PI * 2;
        this.angularVelocity = (Math.random() - 0.5) * 8; // rad/s
        
        // Type: 0 = crystal shard (polygon), 1 = sparkle (glowing circle)
        this.type = Math.random() < 0.65 ? 0 : 1;
        
        // Speed dampening and gravity
        this.gravity = 300; // px/s^2
        this.drag = 0.96;
    }

    update(dt) {
        // Apply physics
        this.vy += this.gravity * dt;
        this.vx *= this.drag;
        this.vy *= this.drag;
        
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        
        this.rotation += this.angularVelocity * dt;
        
        // Age particle
        this.life -= dt;
        this.alpha = Math.max(0, this.life / this.totalLife);
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);
        
        const colors = this.themeColors[this.colorIndex] || { start: '#fff', end: '#aaa', glow: '#fff' };
        
        // Performance: Draw a soft radial glow circle instead of using extremely slow canvas shadowBlur
        if (this.type === 1) {
            ctx.fillStyle = colors.glow;
            ctx.globalAlpha = this.alpha * 0.35; // faint soft glow
            ctx.beginPath();
            ctx.arc(0, 0, this.size, 0, Math.PI * 2);
            ctx.fill();
            
            // Restore alpha for core shape
            ctx.globalAlpha = this.alpha;
        }
        
        ctx.fillStyle = colors.start;
        
        if (this.type === 0) {
            // Draw a diamond crystal shard
            ctx.beginPath();
            ctx.moveTo(0, -this.size / 2);
            ctx.lineTo(this.size / 3, 0);
            ctx.lineTo(0, this.size / 2);
            ctx.lineTo(-this.size / 3, 0);
            ctx.closePath();
            ctx.fill();
            
            ctx.strokeStyle = 'rgba(255,255,255,0.8)';
            ctx.lineWidth = 1;
            ctx.stroke();
        } else {
            // Draw a sparkle (four-point star)
            ctx.beginPath();
            for (let i = 0; i < 4; i++) {
                ctx.rotate(Math.PI / 2);
                ctx.lineTo(this.size / 2, 0);
                ctx.lineTo(this.size / 6, this.size / 6);
            }
            ctx.closePath();
            ctx.fill();
            
            // Center core
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(0, 0, this.size / 6, 0, Math.PI * 2);
            ctx.fill();
        }
        
        ctx.restore();
    }
}

const ParticleSystem = {
    particles: [],
    
    // Theme references loaded dynamically in game loop
    themeColors: null,

    init(themeColors) {
        this.themeColors = themeColors;
        this.particles = [];
    },

    spawnCellExplosion(centerX, centerY, colorIndex, count) {
        if (!this.themeColors) return;
        
        // Fallback to random count if not specified
        const finalCount = count !== undefined ? count : (12 + Math.floor(Math.random() * 8));
        for (let i = 0; i < finalCount; i++) {
            this.particles.push(new Particle(centerX, centerY, colorIndex, this.themeColors));
        }
    },

    spawnLineExplosion(cells, cellSize, boardX, boardY) {
        // Dynamically scale down particles per cell if clearing multiple rows/cols at once (prevents mobile lag)
        const particlesPerCell = cells.length > 15 ? 5 : (cells.length > 9 ? 8 : 14);
        
        cells.forEach(cell => {
            const cx = boardX + cell.col * cellSize + cellSize / 2;
            const cy = boardY + cell.row * cellSize + cellSize / 2;
            const count = particlesPerCell + Math.floor(Math.random() * 4);
            this.spawnCellExplosion(cx, cy, cell.colorIndex, count);
        });
    },

    update(dt) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.update(dt);
            if (p.life <= 0) {
                this.particles.splice(i, 1);
            }
        }
    },

    draw(ctx) {
        this.particles.forEach(p => p.draw(ctx));
    },
    
    clear() {
        this.particles = [];
    }
};
