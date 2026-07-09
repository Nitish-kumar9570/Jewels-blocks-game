/**
 * Jewels Blocks - UI & Settings Controller
 * Handles toggles, sliders, modal overlays, theme updates, and persists configurations.
 */

const UI = {
    init(onGameRestartCallback) {
        this.onGameRestart = onGameRestartCallback;
        
        // Load settings from localStorage on startup
        this.loadSettings();
        
        // Bind UI Event Listeners
        this.bindEvents();
    },

    loadSettings() {
        // Load Theme
        const storedTheme = localStorage.getItem('jewelblocks_theme');
        if (storedTheme) {
            this.setTheme(storedTheme);
        } else {
            this.setTheme('neon-sapphire'); // Default
        }

        // Load Volume
        const storedVolume = localStorage.getItem('jewelblocks_volume');
        const sliderVolume = document.getElementById('slider-volume');
        const volumeVal = document.getElementById('volume-val');
        if (storedVolume !== null) {
            const vol = parseInt(storedVolume, 10);
            sliderVolume.value = vol;
            volumeVal.innerText = `${vol}%`;
            AudioManager.setVolume(vol);
        }

        // Load SFX Toggle
        const storedSFX = localStorage.getItem('jewelblocks_sfx');
        const toggleSFX = document.getElementById('toggle-sfx');
        if (storedSFX !== null) {
            const enabled = storedSFX === 'true';
            toggleSFX.checked = enabled;
            AudioManager.setSFXEnabled(enabled);
        }

        // Load BGM Toggle
        const storedBGM = localStorage.getItem('jewelblocks_bgm');
        const toggleBGM = document.getElementById('toggle-bgm');
        if (storedBGM !== null) {
            const enabled = storedBGM === 'true';
            toggleBGM.checked = enabled;
            AudioManager.setBGMEnabled(enabled);
        }

        // Load Haptic Vibration Toggle
        const storedHaptic = localStorage.getItem('jewelblocks_haptic');
        const toggleHaptic = document.getElementById('toggle-haptic');
        if (storedHaptic !== null) {
            toggleHaptic.checked = storedHaptic === 'true';
        }
    },

    bindEvents() {
        // Play / Start Game Click (Required for Web Audio permission)
        document.getElementById('btn-start-game').addEventListener('click', () => {
            document.getElementById('start-overlay').classList.add('hidden');
            
            // Activate Audio Context on user gesture
            AudioManager.init();
            AudioManager.playClick();
            
            // Draw board
            GameEngine.draw();
        });

        // Settings Buttons Toggle
        document.getElementById('btn-settings').addEventListener('click', () => {
            AudioManager.playClick();
            this.showOverlay('settings-overlay');
        });

        document.getElementById('btn-close-settings').addEventListener('click', () => {
            AudioManager.playClick();
            this.hideOverlay('settings-overlay');
        });

        // Volume Slider Change
        const sliderVolume = document.getElementById('slider-volume');
        const volumeVal = document.getElementById('volume-val');
        
        const updateVol = (e) => {
            const vol = e.target.value;
            volumeVal.innerText = `${vol}%`;
            AudioManager.setVolume(vol);
            localStorage.setItem('jewelblocks_volume', vol);
        };
        sliderVolume.addEventListener('input', updateVol);
        sliderVolume.addEventListener('change', () => {
            AudioManager.playClick(); // play click to demo volume level
        });

        // SFX Checkbox Toggle
        document.getElementById('toggle-sfx').addEventListener('change', (e) => {
            const enabled = e.target.checked;
            AudioManager.setSFXEnabled(enabled);
            localStorage.setItem('jewelblocks_sfx', enabled);
            if (enabled) {
                AudioManager.playClick();
            }
        });

        // BGM Checkbox Toggle
        document.getElementById('toggle-bgm').addEventListener('change', (e) => {
            const enabled = e.target.checked;
            AudioManager.setBGMEnabled(enabled);
            localStorage.setItem('jewelblocks_bgm', enabled);
            AudioManager.playClick();
        });

        // Haptic Toggle
        document.getElementById('toggle-haptic').addEventListener('change', (e) => {
            const enabled = e.target.checked;
            localStorage.setItem('jewelblocks_haptic', enabled);
            AudioManager.playClick();
            if (enabled && navigator.vibrate) {
                navigator.vibrate(30);
            }
        });

        // Theme Button Selection
        const themeButtons = document.querySelectorAll('.theme-btn');
        themeButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const targetTheme = btn.getAttribute('data-theme');
                this.setTheme(targetTheme);
                AudioManager.playClick();
            });
        });

        // Restart Game Button Click
        document.getElementById('btn-restart').addEventListener('click', () => {
            AudioManager.playClick();
            if (confirm("Restart game? Your current score will be lost.")) {
                this.onGameRestart();
            }
        });

        // Play Again Button (on Game Over Overlay)
        document.getElementById('btn-play-again').addEventListener('click', () => {
            AudioManager.playClick();
            this.hideOverlay('gameover-overlay');
            this.onGameRestart();
        });

        // Exit Game Button (on Game Over Overlay)
        document.getElementById('btn-exit-game').addEventListener('click', () => {
            AudioManager.playClick();
            this.hideOverlay('gameover-overlay');
            this.showOverlay('start-overlay');
            this.onGameRestart();
        });
    },

    setTheme(themeName) {
        // 1. Update document body class
        document.body.className = '';
        document.body.classList.add(`theme-${themeName}`);
        
        // 2. Update active status on Settings Theme Selector buttons
        const themeButtons = document.querySelectorAll('.theme-btn');
        themeButtons.forEach(btn => {
            if (btn.getAttribute('data-theme') === themeName) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
        
        // 3. Update active theme in Game Engine and trigger draw refresh
        if (GameEngine) {
            GameEngine.setTheme(themeName);
            if (GameEngine.ctx) {
                GameEngine.draw();
            }
        }
        
        // Save Theme
        localStorage.setItem('jewelblocks_theme', themeName);
    },

    showOverlay(id) {
        document.getElementById(id).classList.remove('hidden');
    },

    hideOverlay(id) {
        document.getElementById(id).classList.add('hidden');
    },

    showGameOver(finalScore, bestScore, isNewRecord) {
        document.getElementById('go-score').innerText = finalScore;
        document.getElementById('go-high-score').innerText = bestScore;
        
        const recordBadge = document.getElementById('new-record-badge');
        if (isNewRecord) {
            recordBadge.classList.remove('hidden');
        } else {
            recordBadge.classList.add('hidden');
        }
        
        this.showOverlay('gameover-overlay');
    }
};
