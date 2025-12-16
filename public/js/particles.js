// ============================================
// PARTICLE BACKGROUND SYSTEM
// Floating cat paw prints and stars - OPTIMIZED
// ============================================

(function() {
    'use strict';
    
    // Check if mobile - reduce particles for better performance
    const isMobile = window.innerWidth <= 768 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    
    // Configuration - reduced for better performance
    const CONFIG = {
        particleCount: isMobile ? 8 : 15,  // Reduced from 30
        minSize: 14,
        maxSize: 22,
        minSpeed: 0.15,
        maxSpeed: 0.4,
        parallaxStrength: 0.04,  // Increased for more noticeable parallax
        parallaxSmoothing: 0.08, // Faster mouse following (was 0.03)
        particles: ['🐾', '✨', '⭐', '🌟', '💫']  // Removed one for slight perf gain
    };
    
    let canvas, ctx;
    let particles = [];
    let mouseX = 0, mouseY = 0;
    let targetMouseX = 0, targetMouseY = 0;  // For smooth mouse tracking
    let animationId;
    let lastTime = 0;
    const targetFPS = 30;  // Limit FPS for better performance
    const frameInterval = 1000 / targetFPS;
    
    class Particle {
        constructor() {
            this.reset();
            // Random starting position
            this.y = Math.random() * window.innerHeight;
        }
        
        reset() {
            this.x = Math.random() * window.innerWidth;
            this.y = -50;
            this.size = CONFIG.minSize + Math.random() * (CONFIG.maxSize - CONFIG.minSize);
            this.speedY = CONFIG.minSpeed + Math.random() * (CONFIG.maxSpeed - CONFIG.minSpeed);
            this.speedX = (Math.random() - 0.5) * 0.2;
            this.opacity = 0.1 + Math.random() * 0.15;
            this.rotation = Math.random() * 360;
            this.rotationSpeed = (Math.random() - 0.5) * 0.3;
            this.char = CONFIG.particles[Math.floor(Math.random() * CONFIG.particles.length)];
        }
        
        update() {
            // Apply parallax effect based on mouse position (only on desktop)
            // Uses offset from center, not additive movement
            let parallaxOffsetX = 0;
            let parallaxOffsetY = 0;
            if (!isMobile) {
                parallaxOffsetX = (mouseX - window.innerWidth / 2) * CONFIG.parallaxStrength * (this.size / 20);
                parallaxOffsetY = (mouseY - window.innerHeight / 2) * CONFIG.parallaxStrength * 0.5 * (this.size / 20);
            }
            
            // Store parallax offset for drawing
            this.parallaxX = parallaxOffsetX;
            this.parallaxY = parallaxOffsetY;
            
            this.x += this.speedX;
            this.y += this.speedY;
            this.rotation += this.rotationSpeed;
            
            // Reset if off screen
            if (this.y > window.innerHeight + 50 || 
                this.x < -50 || 
                this.x > window.innerWidth + 50) {
                this.reset();
            }
        }
        
        draw() {
            ctx.save();
            // Apply position plus parallax offset
            ctx.translate(this.x + (this.parallaxX || 0), this.y + (this.parallaxY || 0));
            ctx.rotate(this.rotation * Math.PI / 180);
            ctx.globalAlpha = this.opacity;
            ctx.font = `${this.size}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(this.char, 0, 0);
            ctx.restore();
        }
    }
    
    function init() {
        // Create canvas
        canvas = document.createElement('canvas');
        canvas.id = 'particleCanvas';
        canvas.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            z-index: 0;
        `;
        
        // Insert before animated-bg or at start of body
        const animatedBg = document.querySelector('.animated-bg');
        if (animatedBg) {
            animatedBg.parentNode.insertBefore(canvas, animatedBg.nextSibling);
        } else {
            document.body.insertBefore(canvas, document.body.firstChild);
        }
        
        ctx = canvas.getContext('2d');
        
        // Set canvas size
        resize();
        
        // Create particles
        for (let i = 0; i < CONFIG.particleCount; i++) {
            particles.push(new Particle());
        }
        
        // Event listeners - throttled resize
        let resizeTimeout;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimeout);
            resizeTimeout = setTimeout(resize, 200);
        });
        
        // Only track mouse on desktop
        if (!isMobile) {
            window.addEventListener('mousemove', handleMouseMove, { passive: true });
        }
        
        // Start animation
        animate(0);
    }
    
    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    
    function handleMouseMove(e) {
        targetMouseX = e.clientX;
        targetMouseY = e.clientY;
    }
    
    function animate(currentTime) {
        animationId = requestAnimationFrame(animate);
        
        // Throttle to target FPS
        const elapsed = currentTime - lastTime;
        if (elapsed < frameInterval) return;
        lastTime = currentTime - (elapsed % frameInterval);
        
        // Smooth mouse tracking (lerp towards target) - creates slower parallax
        if (!isMobile) {
            mouseX += (targetMouseX - mouseX) * CONFIG.parallaxSmoothing;
            mouseY += (targetMouseY - mouseY) * CONFIG.parallaxSmoothing;
        }
        
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        particles.forEach(particle => {
            particle.update();
            particle.draw();
        });
    }
    
    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
    
    // Expose control functions
    window.CatVoteParticles = {
        pause: () => cancelAnimationFrame(animationId),
        resume: () => animate(0),
        setCount: (count) => {
            CONFIG.particleCount = count;
            particles = [];
            for (let i = 0; i < count; i++) {
                particles.push(new Particle());
            }
        }
    };
})();
