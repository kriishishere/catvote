// ============================================
// CONFETTI CELEBRATION EFFECTS
// Beautiful particle celebrations for wins!
// ============================================

(function() {
    'use strict';
    
    const CONFETTI_CONFIG = {
        particleCount: 150,
        spread: 70,
        startVelocity: 30,
        decay: 0.95,
        gravity: 0.8,
        colors: ['#6366f1', '#a855f7', '#ec4899', '#fbbf24', '#22c55e', '#06b6d4', '#f472b6'],
        shapes: ['square', 'circle', 'star'],
        emojis: ['🎉', '🎊', '✨', '⭐', '🌟', '💫', '🏆', '🐱', '😺', '🎮'],
    };
    
    let canvas, ctx;
    let particles = [];
    let animationId = null;
    
    class ConfettiParticle {
        constructor(x, y, config = {}) {
            this.x = x;
            this.y = y;
            this.size = Math.random() * 10 + 5;
            
            const angle = (Math.random() * config.spread - config.spread / 2) * Math.PI / 180;
            const velocity = config.startVelocity * (0.5 + Math.random() * 0.5);
            
            this.vx = Math.sin(angle) * velocity;
            this.vy = -Math.cos(angle) * velocity;
            
            this.rotation = Math.random() * 360;
            this.rotationSpeed = (Math.random() - 0.5) * 20;
            
            this.color = config.colors[Math.floor(Math.random() * config.colors.length)];
            this.shape = config.shapes[Math.floor(Math.random() * config.shapes.length)];
            
            this.gravity = config.gravity;
            this.decay = config.decay;
            this.opacity = 1;
            this.wobble = Math.random() * 10;
            this.wobbleSpeed = 0.1 + Math.random() * 0.1;
        }
        
        update() {
            this.vy += this.gravity;
            this.vx *= this.decay;
            this.vy *= this.decay;
            
            this.x += this.vx;
            this.y += this.vy;
            
            this.rotation += this.rotationSpeed;
            this.wobble += this.wobbleSpeed;
            
            this.opacity -= 0.008;
            
            return this.opacity > 0 && this.y < window.innerHeight + 50;
        }
        
        draw(ctx) {
            ctx.save();
            ctx.translate(this.x + Math.sin(this.wobble) * 5, this.y);
            ctx.rotate(this.rotation * Math.PI / 180);
            ctx.globalAlpha = this.opacity;
            ctx.fillStyle = this.color;
            
            const halfSize = this.size / 2;
            
            switch (this.shape) {
                case 'square':
                    ctx.fillRect(-halfSize, -halfSize, this.size, this.size);
                    break;
                case 'circle':
                    ctx.beginPath();
                    ctx.arc(0, 0, halfSize, 0, Math.PI * 2);
                    ctx.fill();
                    break;
                case 'star':
                    this.drawStar(ctx, halfSize);
                    break;
            }
            
            ctx.restore();
        }
        
        drawStar(ctx, r) {
            ctx.beginPath();
            for (let i = 0; i < 5; i++) {
                const angle = (i * 4 * Math.PI) / 5 - Math.PI / 2;
                const x = Math.cos(angle) * r;
                const y = Math.sin(angle) * r;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.fill();
        }
    }
    
    class EmojiParticle {
        constructor(x, y, config = {}) {
            this.x = x;
            this.y = y;
            this.size = 20 + Math.random() * 20;
            
            const angle = (Math.random() - 0.5) * config.spread * 2 * Math.PI / 180;
            const velocity = config.startVelocity * (0.3 + Math.random() * 0.7);
            
            this.vx = Math.sin(angle) * velocity * 1.5;
            this.vy = -Math.cos(angle) * velocity;
            
            this.rotation = (Math.random() - 0.5) * 30;
            this.rotationSpeed = (Math.random() - 0.5) * 5;
            
            this.emoji = config.emojis[Math.floor(Math.random() * config.emojis.length)];
            this.gravity = config.gravity * 0.5;
            this.decay = config.decay;
            this.opacity = 1;
        }
        
        update() {
            this.vy += this.gravity;
            this.vx *= this.decay;
            this.vy *= this.decay;
            
            this.x += this.vx;
            this.y += this.vy;
            
            this.rotation += this.rotationSpeed;
            this.opacity -= 0.01;
            
            return this.opacity > 0 && this.y < window.innerHeight + 50;
        }
        
        draw(ctx) {
            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.rotate(this.rotation * Math.PI / 180);
            ctx.globalAlpha = this.opacity;
            ctx.font = `${this.size}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(this.emoji, 0, 0);
            ctx.restore();
        }
    }
    
    function initCanvas() {
        if (!canvas) {
            canvas = document.createElement('canvas');
            canvas.id = 'confettiCanvas';
            canvas.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                pointer-events: none;
                z-index: 9999;
            `;
            document.body.appendChild(canvas);
            ctx = canvas.getContext('2d');
        }
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    
    function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        particles = particles.filter(p => {
            const alive = p.update();
            if (alive) p.draw(ctx);
            return alive;
        });
        
        if (particles.length > 0) {
            animationId = requestAnimationFrame(animate);
        } else {
            if (canvas) {
                canvas.remove();
                canvas = null;
                ctx = null;
            }
            animationId = null;
        }
    }
    
    // Public API
    window.CatConfetti = {
        // Fire confetti from center
        celebrate: function(options = {}) {
            initCanvas();
            
            const config = { ...CONFETTI_CONFIG, ...options };
            const originX = options.x || window.innerWidth / 2;
            const originY = options.y || window.innerHeight / 2;
            
            // Add confetti particles
            for (let i = 0; i < config.particleCount; i++) {
                particles.push(new ConfettiParticle(originX, originY, config));
            }
            
            // Add some emoji particles
            for (let i = 0; i < Math.floor(config.particleCount / 5); i++) {
                particles.push(new EmojiParticle(originX, originY, config));
            }
            
            if (!animationId) {
                animate();
            }
        },
        
        // Fire from both sides (victory celebration)
        victory: function() {
            const leftConfig = {
                ...CONFETTI_CONFIG,
                spread: 50,
                startVelocity: 45,
            };
            const rightConfig = { ...leftConfig };
            
            // Left cannon
            setTimeout(() => {
                initCanvas();
                for (let i = 0; i < 80; i++) {
                    const p = new ConfettiParticle(0, window.innerHeight * 0.8, leftConfig);
                    p.vx = Math.abs(p.vx) + 5;
                    particles.push(p);
                }
                for (let i = 0; i < 15; i++) {
                    const p = new EmojiParticle(0, window.innerHeight * 0.8, leftConfig);
                    p.vx = Math.abs(p.vx) + 5;
                    particles.push(p);
                }
                if (!animationId) animate();
            }, 0);
            
            // Right cannon
            setTimeout(() => {
                for (let i = 0; i < 80; i++) {
                    const p = new ConfettiParticle(window.innerWidth, window.innerHeight * 0.8, rightConfig);
                    p.vx = -Math.abs(p.vx) - 5;
                    particles.push(p);
                }
                for (let i = 0; i < 15; i++) {
                    const p = new EmojiParticle(window.innerWidth, window.innerHeight * 0.8, rightConfig);
                    p.vx = -Math.abs(p.vx) - 5;
                    particles.push(p);
                }
            }, 200);
            
            // Center burst
            setTimeout(() => {
                this.celebrate({ particleCount: 100 });
            }, 500);
        },
        
        // Gentle snow-like fall (for losses/draws)
        gentle: function() {
            initCanvas();
            
            for (let i = 0; i < 50; i++) {
                setTimeout(() => {
                    const p = new ConfettiParticle(
                        Math.random() * window.innerWidth,
                        -20,
                        {
                            ...CONFETTI_CONFIG,
                            startVelocity: 5,
                            gravity: 0.3,
                            decay: 0.99,
                        }
                    );
                    p.vy = Math.abs(p.vy);
                    particles.push(p);
                    if (!animationId) animate();
                }, i * 50);
            }
        },
        
        // Cat-themed celebration
        catParty: function() {
            const catConfig = {
                ...CONFETTI_CONFIG,
                emojis: ['🐱', '😺', '😸', '😻', '😽', '🙀', '😹', '🐾', '🎉', '⭐'],
                particleCount: 100,
            };
            
            this.celebrate(catConfig);
            
            // Extra emoji burst
            setTimeout(() => {
                initCanvas();
                for (let i = 0; i < 30; i++) {
                    particles.push(new EmojiParticle(
                        window.innerWidth / 2,
                        window.innerHeight / 2,
                        catConfig
                    ));
                }
                if (!animationId) animate();
            }, 300);
        },
        
        // Christmas themed celebration
        christmas: function() {
            const xmasConfig = {
                ...CONFETTI_CONFIG,
                colors: ['#dc2626', '#16a34a', '#fbbf24', '#ffffff', '#dc2626', '#16a34a'],
                emojis: ['🎄', '🎅', '⭐', '🎁', '❄️', '🔔', '✨', '🦌'],
                particleCount: 120,
            };
            
            this.celebrate(xmasConfig);
        }
    };
    
    // Handle window resize
    window.addEventListener('resize', () => {
        if (canvas) {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        }
    });
})();
