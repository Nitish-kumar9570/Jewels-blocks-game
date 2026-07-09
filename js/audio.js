/**
 * Jewels Blocks - High-Fidelity Audio Framework (Web Audio API Synthesizer)
 * Synthesizes all game sounds procedurally to ensure zero external assets are required,
 * while maintaining a high-fidelity, polished, and juicy auditory experience.
 */

const AudioManager = {
    ctx: null,
    masterGain: null,
    bgmGain: null,
    sfxGain: null,
    
    // Settings
    volume: 0.8,
    sfxEnabled: true,
    bgmEnabled: true,
    
    // Generative BGM State
    bgmActive: false,
    bgmSchedulerTimer: null,
    bgmActiveNodes: [],
    bgmChordIndex: 0,
    bgmNextChordTime: 0,
    
    // Pentatonic scale for crystal chimes (Eb Major Pentatonic)
    // Eb4, F4, G4, Bb4, C5, Eb5, F5, G5, Bb5, C6, Eb6
    crystalScale: [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99, 880.00, 1046.50], // Actually standard C Major Pentatonic for easier note mapping, translated up

    init() {
        if (this.ctx) return; // Already initialized
        
        try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioContext();
            
            // Create main routing
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
            this.masterGain.connect(this.ctx.destination);
            
            this.bgmGain = this.ctx.createGain();
            this.bgmGain.gain.setValueAtTime(0.35, this.ctx.currentTime); // BGM is softer
            this.bgmGain.connect(this.masterGain);
            
            this.sfxGain = this.ctx.createGain();
            this.sfxGain.gain.setValueAtTime(1.0, this.ctx.currentTime);
            this.sfxGain.connect(this.masterGain);
            
            console.log("Audio Context initialized successfully.");
            
            // If BGM is enabled, start it
            if (this.bgmEnabled) {
                this.startBGM();
            }
        } catch (e) {
            console.error("Web Audio API not supported in this browser:", e);
        }
    },

    resume() {
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    },

    setVolume(value) {
        this.volume = value / 100;
        if (this.masterGain && this.ctx) {
            this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
        }
    },

    setSFXEnabled(enabled) {
        this.sfxEnabled = enabled;
    },

    setBGMEnabled(enabled) {
        this.bgmEnabled = enabled;
        if (enabled) {
            this.startBGM();
        } else {
            this.stopBGM();
        }
    },

    // --- SOUND EFFECTS SYNTHESIS ---

    /**
     * UI Click: Short high-frequency pluck.
     */
    playClick() {
        if (!this.sfxEnabled || !this.ctx) return;
        this.resume();

        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1200, t);
        osc.frequency.exponentialRampToValueAtTime(600, t + 0.05);
        
        gain.gain.setValueAtTime(0.15, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
        
        osc.connect(gain);
        gain.connect(this.sfxGain);
        
        osc.start(t);
        osc.stop(t + 0.06);
    },

    /**
     * Block Pick Up Whoosh: Pitch swept downward.
     */
    playWhoosh() {
        if (!this.sfxEnabled || !this.ctx) return;
        this.resume();

        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(320, t);
        osc.frequency.exponentialRampToValueAtTime(140, t + 0.15);
        
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.18, t + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        
        osc.connect(gain);
        gain.connect(this.sfxGain);
        
        osc.start(t);
        osc.stop(t + 0.16);
    },

    /**
     * Block Drop Thud: Warm low-frequency bump with tiny click.
     */
    playThud() {
        if (!this.sfxEnabled || !this.ctx) return;
        this.resume();

        const t = this.ctx.currentTime;
        
        // 1. Low Thud
        const oscThud = this.ctx.createOscillator();
        const gainThud = this.ctx.createGain();
        
        oscThud.type = 'sine';
        oscThud.frequency.setValueAtTime(130, t);
        oscThud.frequency.exponentialRampToValueAtTime(45, t + 0.14);
        
        gainThud.gain.setValueAtTime(0.3, t);
        gainThud.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        
        oscThud.connect(gainThud);
        gainThud.connect(this.sfxGain);
        
        oscThud.start(t);
        oscThud.stop(t + 0.16);

        // 2. Tactile Click
        const oscClick = this.ctx.createOscillator();
        const gainClick = this.ctx.createGain();
        
        oscClick.type = 'triangle';
        oscClick.frequency.setValueAtTime(800, t);
        
        gainClick.gain.setValueAtTime(0.06, t);
        gainClick.gain.exponentialRampToValueAtTime(0.001, t + 0.008);
        
        oscClick.connect(gainClick);
        gainClick.connect(this.sfxGain);
        
        oscClick.start(t);
        oscClick.stop(t + 0.01);
    },

    /**
     * Jewel Destruction: Sparkling, pitch-ascending crystal chimes.
     * Scales pitch/chords higher based on combo.
     */
    playClear(comboCount = 1) {
        if (!this.sfxEnabled || !this.ctx) return;
        this.resume();

        const t = this.ctx.currentTime;
        
        // Base notes based on combo count (Major Pentatonic steps)
        // 1: C5, E5, G5, C6
        // 2: D5, F#5, A5, D6
        // 3: E5, G#5, B5, E6
        // 4+: G5, B5, D6, G6
        let baseFreqs;
        if (comboCount === 1) {
            baseFreqs = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
        } else if (comboCount === 2) {
            baseFreqs = [587.33, 739.99, 880.00, 1174.66]; // D5, F#5, A5, D6
        } else if (comboCount === 3) {
            baseFreqs = [659.25, 830.61, 987.77, 1318.51]; // E5, G#5, B5, E6
        } else {
            baseFreqs = [783.99, 987.77, 1174.66, 1567.98]; // G5, B5, D6, G6
        }

        // Delay effect using a feedback loop in Web Audio API
        const delay = this.ctx.createDelay();
        delay.delayTime.setValueAtTime(0.08, t);
        
        const feedback = this.ctx.createGain();
        feedback.gain.setValueAtTime(0.3, t);
        
        delay.connect(feedback);
        feedback.connect(delay);
        delay.connect(this.sfxGain);

        // Synthesize a sequence of bells
        baseFreqs.forEach((freq, index) => {
            const noteTime = t + (index * 0.06);
            
            // Crystal Subharmonic/Harmonic additive synthesis
            // Carrier
            const osc1 = this.ctx.createOscillator();
            const gain1 = this.ctx.createGain();
            osc1.type = 'sine';
            osc1.frequency.setValueAtTime(freq, noteTime);
            
            // Modulator (adds crystal texture)
            const osc2 = this.ctx.createOscillator();
            const gain2 = this.ctx.createGain();
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(freq * 3.01, noteTime); // detuned odd harmonic
            
            // Envelope
            gain1.gain.setValueAtTime(0.0, noteTime);
            gain1.gain.linearRampToValueAtTime(0.12, noteTime + 0.005);
            gain1.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.4);
            
            gain2.gain.setValueAtTime(0.0, noteTime);
            gain2.gain.linearRampToValueAtTime(0.06, noteTime + 0.003);
            gain2.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.12);
            
            // Connections
            osc1.connect(gain1);
            osc2.connect(gain2);
            
            gain1.connect(this.sfxGain);
            gain1.connect(delay);
            gain2.connect(this.sfxGain);
            gain2.connect(delay);
            
            osc1.start(noteTime);
            osc2.start(noteTime);
            
            osc1.stop(noteTime + 0.45);
            osc2.stop(noteTime + 0.45);
        });
    },

    /**
     * Game Over: Melancholic, low-register crystal chime fade-out.
     */
    playGameOver() {
        if (!this.sfxEnabled || !this.ctx) return;
        this.resume();

        const t = this.ctx.currentTime;
        
        // Melancholic chord: Cmin9 (C2, G2, Eb3, Bb3, D4)
        const freqs = [65.41, 98.00, 155.56, 233.08, 293.66];
        
        freqs.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, t);
            
            // Slow attack and fade
            gain.gain.setValueAtTime(0, t);
            gain.gain.linearRampToValueAtTime(0.12, t + 0.2 + (idx * 0.1));
            gain.gain.exponentialRampToValueAtTime(0.001, t + 2.5);
            
            // Apply low pass filter to make it warm/melancholic
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(350, t);
            
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.sfxGain);
            
            osc.start(t);
            osc.stop(t + 2.6);
        });

        // Top sad sparkle
        const sparkOsc = this.ctx.createOscillator();
        const sparkGain = this.ctx.createGain();
        sparkOsc.type = 'sine';
        sparkOsc.frequency.setValueAtTime(783.99, t + 0.5); // G5
        sparkOsc.frequency.linearRampToValueAtTime(523.25, t + 1.2); // slide down to C5
        
        sparkGain.gain.setValueAtTime(0, t + 0.5);
        sparkGain.gain.linearRampToValueAtTime(0.06, t + 0.52);
        sparkGain.gain.exponentialRampToValueAtTime(0.001, t + 2.0);
        
        sparkOsc.connect(sparkGain);
        sparkGain.connect(this.sfxGain);
        sparkOsc.start(t + 0.5);
        sparkOsc.stop(t + 2.1);
    },

    // --- GENERATIVE BGM ENGINE ---

    /**
     * Starts the generative lo-fi crystal BGM loop.
     * Uses scheduling to play chords and random ambient twinkles dynamically.
     */
    startBGM() {
        if (this.bgmActive || !this.ctx) return;
        this.bgmActive = true;
        this.bgmChordIndex = 0;
        this.bgmNextChordTime = this.ctx.currentTime;
        
        // Start scheduler loop
        this.scheduler();
        console.log("Generative ambient BGM started.");
    },

    /**
     * Stops and fades out BGM.
     */
    stopBGM() {
        this.bgmActive = false;
        if (this.bgmSchedulerTimer) {
            clearTimeout(this.bgmSchedulerTimer);
            this.bgmSchedulerTimer = null;
        }
        
        // Fade out all playing nodes
        const fadeTime = 1.0;
        const now = this.ctx ? this.ctx.currentTime : 0;
        
        this.bgmActiveNodes.forEach(nodeGroup => {
            try {
                if (nodeGroup.gainNode && this.ctx) {
                    nodeGroup.gainNode.gain.cancelScheduledValues(now);
                    nodeGroup.gainNode.gain.setValueAtTime(nodeGroup.gainNode.gain.value, now);
                    nodeGroup.gainNode.gain.exponentialRampToValueAtTime(0.001, now + fadeTime);
                    nodeGroup.oscillators.forEach(osc => {
                        try { osc.stop(now + fadeTime + 0.1); } catch(e) {}
                    });
                }
            } catch(e) {}
        });
        
        this.bgmActiveNodes = [];
    },

    /**
     * BGM Scheduler: Schedules ambient pads and sparkling leads.
     */
    scheduler() {
        if (!this.bgmActive || !this.ctx) return;
        
        const lookahead = 1.0; // schedule 1 second ahead
        const now = this.ctx.currentTime;
        
        // Clean up completed nodes from active tracking
        this.bgmActiveNodes = this.bgmActiveNodes.filter(nodeGroup => {
            if (now > nodeGroup.endTime) {
                // Node has finished playing, stop them just in case
                nodeGroup.oscillators.forEach(osc => { try { osc.stop(); } catch(e){} });
                return false;
            }
            return true;
        });

        // Schedule new chords if the next chord time is within the lookahead window
        if (this.bgmNextChordTime < now + lookahead) {
            this.scheduleChord(this.bgmChordIndex, this.bgmNextChordTime);
            
            // Chord duration is 7 seconds, overlay chords slightly (transition overlap)
            const chordDuration = 7.0;
            this.bgmNextChordTime += chordDuration - 1.0; // 6 seconds step, 1 second crossfade
            this.bgmChordIndex = (this.bgmChordIndex + 1) % 4; // 4 chords loop
        }
        
        // Schedule random twinkles (ambient lead notes)
        // Check randomly to schedule a twinkle in the next second
        if (Math.random() < 0.35) {
            const randomDelay = Math.random() * 0.8;
            this.scheduleTwinkle(now + randomDelay);
        }
        
        // Call scheduler again in 500ms
        this.bgmSchedulerTimer = setTimeout(() => this.scheduler(), 500);
    },

    /**
     * Schedules a single ambient pad chord.
     */
    scheduleChord(chordIdx, time) {
        if (!this.ctx) return;
        
        // Chords (Eb Pentatonic relative chords)
        // 0: Eb Maj9 (Eb3, G3, Bb3, D4, F4)
        // 1: Cm11 (C3, Eb3, G3, Bb3, D4)
        // 2: Ab Maj9 (Ab2, C3, Eb3, G3, Bb3)
        // 3: Bb Add9 (Bb2, D3, F3, C4, D4)
        const chordPitches = [
            [155.56, 196.00, 233.08, 293.66, 349.23], // Eb Maj9
            [130.81, 155.56, 196.00, 233.08, 293.66], // Cm11
            [103.83, 130.81, 155.56, 196.00, 233.08], // Ab Maj9
            [116.54, 146.83, 174.61, 261.63, 293.66]  // Bb Add9
        ];
        
        const freqs = chordPitches[chordIdx];
        const chordDuration = 7.0;
        const attack = 1.5;
        const decay = 2.0;
        const sustainTime = chordDuration - attack - decay; // 3.5 seconds
        
        const chordGain = this.ctx.createGain();
        chordGain.gain.setValueAtTime(0, time);
        chordGain.gain.linearRampToValueAtTime(0.045, time + attack); // quiet ambient pad
        chordGain.gain.setValueAtTime(0.045, time + attack + sustainTime);
        chordGain.gain.exponentialRampToValueAtTime(0.001, time + chordDuration);
        
        const lowpass = this.ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        // Sweep filter slightly for movement
        lowpass.frequency.setValueAtTime(250, time);
        lowpass.frequency.linearRampToValueAtTime(400, time + attack);
        lowpass.frequency.exponentialRampToValueAtTime(200, time + chordDuration);
        
        chordGain.connect(lowpass);
        lowpass.connect(this.bgmGain);
        
        const oscs = [];
        
        freqs.forEach(freq => {
            const osc = this.ctx.createOscillator();
            // LFO vibrato simulation for lo-fi warble
            const detune = (Math.random() - 0.5) * 8; // slight detuning
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, time);
            osc.detune.setValueAtTime(detune, time);
            
            // Web Audio LFO modulation for lo-fi tape flutter
            osc.connect(chordGain);
            
            osc.start(time);
            osc.stop(time + chordDuration);
            oscs.push(osc);
        });
        
        this.bgmActiveNodes.push({
            endTime: time + chordDuration,
            oscillators: oscs,
            gainNode: chordGain
        });
    },

    /**
     * Schedules a single random high-frequency crystal bell twinkle.
     */
    scheduleTwinkle(time) {
        if (!this.ctx) return;
        
        // Pick a random note from the C Major / Eb Major pentatonic scale
        // High register: index 5 to 10
        const scaleIdx = 5 + Math.floor(Math.random() * 6);
        let freq = this.crystalScale[scaleIdx];
        
        // Transpose slightly to match Eb scale (C Major scale base * 1.2 roughly, or actual frequencies)
        // For C5 (523.25) -> Eb5 (622.25) is 3 semitones (multiply by 2^(3/12) ≈ 1.1892)
        freq = freq * 1.1892;
        
        const noteDuration = 2.0;
        
        const twinkleGain = this.ctx.createGain();
        twinkleGain.gain.setValueAtTime(0, time);
        twinkleGain.gain.linearRampToValueAtTime(0.04, time + 0.01);
        twinkleGain.gain.exponentialRampToValueAtTime(0.001, time + noteDuration);
        
        // Ambient Delay Node specifically for lead twinkles
        const delay = this.ctx.createDelay();
        delay.delayTime.setValueAtTime(0.35, time);
        
        const feedback = this.ctx.createGain();
        feedback.gain.setValueAtTime(0.4, time);
        
        delay.connect(feedback);
        feedback.connect(delay);
        
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, time);
        
        // Synthesize crystal bell harmonics
        const harmonic = this.ctx.createOscillator();
        const harmonicGain = this.ctx.createGain();
        harmonic.type = 'sine';
        harmonic.frequency.setValueAtTime(freq * 3, time); // 3rd harmonic
        harmonicGain.gain.setValueAtTime(0, time);
        harmonicGain.gain.linearRampToValueAtTime(0.01, time + 0.005);
        harmonicGain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
        
        osc.connect(twinkleGain);
        harmonic.connect(harmonicGain);
        harmonicGain.connect(this.bgmGain);
        
        twinkleGain.connect(this.bgmGain);
        twinkleGain.connect(delay);
        delay.connect(this.bgmGain);
        
        osc.start(time);
        harmonic.start(time);
        osc.stop(time + noteDuration + 0.1);
        harmonic.stop(time + noteDuration + 0.1);
        
        this.bgmActiveNodes.push({
            endTime: time + noteDuration + 0.5,
            oscillators: [osc, harmonic],
            gainNode: twinkleGain
        });
    }
};
