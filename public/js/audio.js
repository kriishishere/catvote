// ============================================
// GAME AUDIO SYSTEM - Sound effects for games
// ============================================

(function() {
    'use strict';

    // Audio cache to prevent re-loading
    const audioCache = {};
    
    // Currently playing audio (for stopping on retry)
    let currentAudio = null;

    // Audio file paths
    const AUDIO_PATH = '/audio/';
    
    const SOUNDS = {
        win: ['win.mp3', 'win1.mp3', 'win3.mp3', 'win4.mp3', 'win5.mp3'],
        lose: ['lost.mp3', 'lost1.mp3'],
        eating: 'eating.mp3',
        powerup: 'powerup.mp3'
    };

    // Preload audio files
    function preload(soundName) {
        const files = Array.isArray(SOUNDS[soundName]) ? SOUNDS[soundName] : [SOUNDS[soundName]];
        files.forEach(file => {
            if (!audioCache[file]) {
                const audio = new Audio(AUDIO_PATH + file);
                audio.preload = 'auto';
                audioCache[file] = audio;
            }
        });
    }

    // Get random sound from array
    function getRandomSound(soundArray) {
        return soundArray[Math.floor(Math.random() * soundArray.length)];
    }

    // Play a sound
    function play(soundName, options = {}) {
        const { loop = false, volume = 0.7 } = options;
        
        let fileName;
        
        if (SOUNDS[soundName]) {
            if (Array.isArray(SOUNDS[soundName])) {
                fileName = getRandomSound(SOUNDS[soundName]);
            } else {
                fileName = SOUNDS[soundName];
            }
        } else {
            console.warn(`Sound "${soundName}" not found`);
            return null;
        }

        try {
            // Create new audio instance for overlapping sounds
            const audio = new Audio(AUDIO_PATH + fileName);
            audio.volume = volume;
            audio.loop = loop;
            
            // Store reference for stopping
            currentAudio = audio;
            
            // Play with error handling
            const playPromise = audio.play();
            if (playPromise !== undefined) {
                playPromise.catch(err => {
                    // Autoplay was prevented - user needs to interact first
                    console.log('Audio play prevented:', err.message);
                });
            }
            
            return audio;
        } catch (err) {
            console.error('Error playing sound:', err);
            return null;
        }
    }

    // Play win sound (random from win collection)
    function playWin() {
        return play('win', { volume: 0.8 });
    }

    // Play lose sound (random from lose collection)
    function playLose() {
        return play('lose', { volume: 0.7 });
    }

    // Play eating sound
    function playEating() {
        return play('eating', { volume: 0.5 });
    }

    // Play powerup sound
    function playPowerup() {
        return play('powerup', { volume: 0.6 });
    }

    // Stop current audio
    function stop() {
        if (currentAudio) {
            currentAudio.pause();
            currentAudio.currentTime = 0;
            currentAudio = null;
        }
    }

    // Stop all cached audio
    function stopAll() {
        stop();
        Object.values(audioCache).forEach(audio => {
            audio.pause();
            audio.currentTime = 0;
        });
    }

    // Initialize - preload common sounds
    function init() {
        // Preload on first user interaction to comply with autoplay policies
        const preloadOnInteraction = () => {
            preload('win');
            preload('lose');
            document.removeEventListener('click', preloadOnInteraction);
            document.removeEventListener('keydown', preloadOnInteraction);
        };
        
        document.addEventListener('click', preloadOnInteraction);
        document.addEventListener('keydown', preloadOnInteraction);
    }

    // Auto-initialize
    init();

    // Expose to global scope
    window.GameAudio = {
        play,
        playWin,
        playLose,
        playEating,
        playPowerup,
        stop,
        stopAll,
        preload
    };
})();
