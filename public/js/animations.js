// ============================================
// ANIMATIONS SYSTEM - Premium animations for CatVote
// ============================================

(function() {
    'use strict';

    // ==========================================
    // SCROLL REVEAL - Animate elements on scroll
    // ==========================================
    const scrollReveal = {
        observer: null,
        
        init() {
            if (!('IntersectionObserver' in window)) return;
            
            this.observer = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('revealed');
                        // Optionally unobserve after reveal
                        if (!entry.target.dataset.repeatReveal) {
                            this.observer.unobserve(entry.target);
                        }
                    } else if (entry.target.dataset.repeatReveal) {
                        entry.target.classList.remove('revealed');
                    }
                });
            }, {
                threshold: 0.1,
                rootMargin: '0px 0px -50px 0px'
            });
            
            // Auto-observe elements with data-reveal attribute
            document.querySelectorAll('[data-reveal]').forEach(el => {
                this.observer.observe(el);
            });
        },
        
        observe(element) {
            if (this.observer) {
                this.observer.observe(element);
            }
        }
    };

    // ==========================================
    // COUNTER ANIMATION - Smooth number counting
    // ==========================================
    function animateCounter(element, target, duration = 1500) {
        const start = 0;
        const startTime = performance.now();
        const format = element.dataset.format || 'number'; // 'number', 'time', 'percent'
        
        function formatValue(value) {
            switch(format) {
                case 'time':
                    const mins = Math.floor(value / 60);
                    const secs = Math.floor(value % 60);
                    return `${mins}:${secs.toString().padStart(2, '0')}`;
                case 'percent':
                    return `${Math.round(value)}%`;
                default:
                    return Math.round(value).toLocaleString();
            }
        }
        
        function update(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            
            // Easing function (ease-out-expo)
            const eased = 1 - Math.pow(1 - progress, 4);
            const current = start + (target - start) * eased;
            
            element.textContent = formatValue(current);
            
            if (progress < 1) {
                requestAnimationFrame(update);
            }
        }
        
        requestAnimationFrame(update);
    }

    // ==========================================
    // STAGGER ANIMATION - Animate items in sequence
    // ==========================================
    function staggerAnimate(elements, animationClass = 'animate-in', delay = 100) {
        elements.forEach((el, i) => {
            setTimeout(() => {
                el.classList.add(animationClass);
            }, i * delay);
        });
    }

    // ==========================================
    // MAGNETIC HOVER - Elements follow cursor
    // ==========================================
    function addMagneticEffect(element, strength = 0.3) {
        element.addEventListener('mousemove', (e) => {
            const rect = element.getBoundingClientRect();
            const x = e.clientX - rect.left - rect.width / 2;
            const y = e.clientY - rect.top - rect.height / 2;
            
            element.style.transform = `translate(${x * strength}px, ${y * strength}px)`;
        });
        
        element.addEventListener('mouseleave', () => {
            element.style.transform = '';
        });
    }

    // ==========================================
    // TILT EFFECT - 3D tilt on hover
    // ==========================================
    function addTiltEffect(element, maxTilt = 10) {
        element.style.transformStyle = 'preserve-3d';
        element.style.transition = 'transform 0.1s ease';
        
        element.addEventListener('mousemove', (e) => {
            const rect = element.getBoundingClientRect();
            const x = (e.clientX - rect.left) / rect.width;
            const y = (e.clientY - rect.top) / rect.height;
            
            const tiltX = (0.5 - y) * maxTilt;
            const tiltY = (x - 0.5) * maxTilt;
            
            element.style.transform = `perspective(1000px) rotateX(${tiltX}deg) rotateY(${tiltY}deg) scale3d(1.02, 1.02, 1.02)`;
        });
        
        element.addEventListener('mouseleave', () => {
            element.style.transform = '';
        });
    }

    // ==========================================
    // RIPPLE EFFECT - Click ripple animation
    // ==========================================
    function addRippleEffect(element) {
        element.style.position = 'relative';
        element.style.overflow = 'hidden';
        
        element.addEventListener('click', (e) => {
            const rect = element.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            
            const ripple = document.createElement('span');
            ripple.className = 'ripple-effect';
            ripple.style.cssText = `
                position: absolute;
                border-radius: 50%;
                background: rgba(255, 255, 255, 0.4);
                transform: scale(0);
                animation: ripple-animation 0.6s ease-out forwards;
                left: ${x}px;
                top: ${y}px;
                width: 10px;
                height: 10px;
                margin-left: -5px;
                margin-top: -5px;
                pointer-events: none;
            `;
            
            element.appendChild(ripple);
            
            setTimeout(() => ripple.remove(), 600);
        });
    }

    // ==========================================
    // TEXT TYPING EFFECT
    // ==========================================
    function typeText(element, text, speed = 50) {
        element.textContent = '';
        let i = 0;
        
        return new Promise(resolve => {
            function type() {
                if (i < text.length) {
                    element.textContent += text.charAt(i);
                    i++;
                    setTimeout(type, speed);
                } else {
                    resolve();
                }
            }
            type();
        });
    }

    // ==========================================
    // PARALLAX SCROLL
    // ==========================================
    function addParallax(element, speed = 0.5) {
        window.addEventListener('scroll', () => {
            const scrolled = window.pageYOffset;
            const rect = element.getBoundingClientRect();
            
            if (rect.top < window.innerHeight && rect.bottom > 0) {
                element.style.transform = `translateY(${scrolled * speed}px)`;
            }
        });
    }

    // ==========================================
    // SHAKE ANIMATION
    // ==========================================
    function shake(element, intensity = 5, duration = 500) {
        const startTime = performance.now();
        
        function update(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = elapsed / duration;
            
            if (progress < 1) {
                const x = (Math.random() - 0.5) * intensity * (1 - progress);
                const y = (Math.random() - 0.5) * intensity * (1 - progress);
                element.style.transform = `translate(${x}px, ${y}px)`;
                requestAnimationFrame(update);
            } else {
                element.style.transform = '';
            }
        }
        
        requestAnimationFrame(update);
    }

    // ==========================================
    // BOUNCE ANIMATION
    // ==========================================
    function bounce(element, times = 3) {
        element.style.animation = `bounce ${times * 0.2}s ease`;
        setTimeout(() => {
            element.style.animation = '';
        }, times * 200);
    }

    // ==========================================
    // PULSE GLOW
    // ==========================================
    function pulseGlow(element, color = 'var(--primary)', duration = 1000) {
        element.style.animation = `pulseGlow ${duration}ms ease infinite`;
        element.style.setProperty('--pulse-color', color);
    }

    // ==========================================
    // INITIALIZE
    // ==========================================
    function init() {
        // Add CSS animations dynamically
        if (!document.getElementById('cat-animations-css')) {
            const style = document.createElement('style');
            style.id = 'cat-animations-css';
            style.textContent = `
                /* Scroll Reveal */
                [data-reveal] {
                    opacity: 0;
                    transform: translateY(30px);
                    transition: opacity 0.6s ease, transform 0.6s ease;
                }
                [data-reveal].revealed {
                    opacity: 1;
                    transform: translateY(0);
                }
                [data-reveal="left"] { transform: translateX(-30px); }
                [data-reveal="left"].revealed { transform: translateX(0); }
                [data-reveal="right"] { transform: translateX(30px); }
                [data-reveal="right"].revealed { transform: translateX(0); }
                [data-reveal="scale"] { transform: scale(0.8); }
                [data-reveal="scale"].revealed { transform: scale(1); }
                [data-reveal="fade"] { transform: none; }
                
                /* Stagger Animate */
                .stagger-item {
                    opacity: 0;
                    transform: translateY(20px);
                    transition: opacity 0.4s ease, transform 0.4s ease;
                }
                .stagger-item.animate-in {
                    opacity: 1;
                    transform: translateY(0);
                }
                
                /* Ripple Animation */
                @keyframes ripple-animation {
                    to {
                        transform: scale(40);
                        opacity: 0;
                    }
                }
                
                /* Bounce Animation */
                @keyframes bounce {
                    0%, 100% { transform: translateY(0); }
                    25% { transform: translateY(-10px); }
                    50% { transform: translateY(0); }
                    75% { transform: translateY(-5px); }
                }
                
                /* Pulse Glow */
                @keyframes pulseGlow {
                    0%, 100% { box-shadow: 0 0 0 0 var(--pulse-color, rgba(99, 102, 241, 0.5)); }
                    50% { box-shadow: 0 0 20px 5px var(--pulse-color, rgba(99, 102, 241, 0.3)); }
                }
                
                /* Fade In Up */
                @keyframes fadeInUp {
                    from { opacity: 0; transform: translateY(30px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .animate-fadeInUp { animation: fadeInUp 0.6s ease forwards; }
                
                /* Fade In Scale */
                @keyframes fadeInScale {
                    from { opacity: 0; transform: scale(0.9); }
                    to { opacity: 1; transform: scale(1); }
                }
                .animate-fadeInScale { animation: fadeInScale 0.5s ease forwards; }
                
                /* Slide In Left */
                @keyframes slideInLeft {
                    from { opacity: 0; transform: translateX(-30px); }
                    to { opacity: 1; transform: translateX(0); }
                }
                .animate-slideInLeft { animation: slideInLeft 0.5s ease forwards; }
                
                /* Slide In Right */
                @keyframes slideInRight {
                    from { opacity: 0; transform: translateX(30px); }
                    to { opacity: 1; transform: translateX(0); }
                }
                .animate-slideInRight { animation: slideInRight 0.5s ease forwards; }
                
                /* Rubber Band */
                @keyframes rubberBand {
                    0% { transform: scale(1); }
                    30% { transform: scaleX(1.25) scaleY(0.75); }
                    40% { transform: scaleX(0.75) scaleY(1.25); }
                    50% { transform: scaleX(1.15) scaleY(0.85); }
                    65% { transform: scaleX(0.95) scaleY(1.05); }
                    75% { transform: scaleX(1.05) scaleY(0.95); }
                    100% { transform: scale(1); }
                }
                .animate-rubberBand { animation: rubberBand 0.8s ease; }
                
                /* Float Animation */
                @keyframes float {
                    0%, 100% { transform: translateY(0); }
                    50% { transform: translateY(-10px); }
                }
                .animate-float { animation: float 3s ease-in-out infinite; }
                
                /* Shimmer Effect */
                .shimmer {
                    position: relative;
                    overflow: hidden;
                }
                .shimmer::after {
                    content: '';
                    position: absolute;
                    top: 0; left: -100%;
                    width: 100%; height: 100%;
                    background: linear-gradient(
                        90deg,
                        transparent,
                        rgba(255, 255, 255, 0.2),
                        transparent
                    );
                    animation: shimmer 2s infinite;
                }
                @keyframes shimmer {
                    100% { left: 100%; }
                }
                
                /* Glow Pulse for buttons */
                .glow-pulse {
                    animation: glowPulse 2s ease-in-out infinite;
                }
                @keyframes glowPulse {
                    0%, 100% { box-shadow: 0 0 5px var(--primary), 0 0 10px var(--primary); }
                    50% { box-shadow: 0 0 20px var(--primary), 0 0 40px var(--primary); }
                }
                
                /* Hover Lift Effect */
                .hover-lift {
                    transition: transform 0.3s ease, box-shadow 0.3s ease;
                }
                .hover-lift:hover {
                    transform: translateY(-5px);
                    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2);
                }
                
                /* Hover Glow */
                .hover-glow {
                    transition: box-shadow 0.3s ease;
                }
                .hover-glow:hover {
                    box-shadow: 0 0 30px var(--primary);
                }
                
                /* Spin Animation */
                @keyframes spin {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
                .animate-spin { animation: spin 1s linear infinite; }
                
                /* Wiggle */
                @keyframes wiggle {
                    0%, 100% { transform: rotate(0deg); }
                    25% { transform: rotate(-5deg); }
                    75% { transform: rotate(5deg); }
                }
                .animate-wiggle { animation: wiggle 0.5s ease; }
                
                /* Pop In */
                @keyframes popIn {
                    0% { transform: scale(0); opacity: 0; }
                    50% { transform: scale(1.1); }
                    100% { transform: scale(1); opacity: 1; }
                }
                .animate-popIn { animation: popIn 0.4s cubic-bezier(0.68, -0.55, 0.265, 1.55) forwards; }
                
                /* Card Stagger on page load */
                .card-stagger > * {
                    opacity: 0;
                    animation: fadeInUp 0.5s ease forwards;
                }
                .card-stagger > *:nth-child(1) { animation-delay: 0.1s; }
                .card-stagger > *:nth-child(2) { animation-delay: 0.2s; }
                .card-stagger > *:nth-child(3) { animation-delay: 0.3s; }
                .card-stagger > *:nth-child(4) { animation-delay: 0.4s; }
                .card-stagger > *:nth-child(5) { animation-delay: 0.5s; }
                .card-stagger > *:nth-child(6) { animation-delay: 0.6s; }
                .card-stagger > *:nth-child(7) { animation-delay: 0.7s; }
                .card-stagger > *:nth-child(8) { animation-delay: 0.8s; }
                .card-stagger > *:nth-child(9) { animation-delay: 0.9s; }
                .card-stagger > *:nth-child(10) { animation-delay: 1s; }
            `;
            document.head.appendChild(style);
        }
        
        // Initialize scroll reveal
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => scrollReveal.init());
        } else {
            scrollReveal.init();
        }
    }

    // Auto-initialize
    init();

    // ==========================================
    // EXPOSE TO GLOBAL SCOPE
    // ==========================================
    window.CatAnimations = {
        scrollReveal,
        animateCounter,
        staggerAnimate,
        addMagneticEffect,
        addTiltEffect,
        addRippleEffect,
        typeText,
        addParallax,
        shake,
        bounce,
        pulseGlow,
        init
    };
})();
