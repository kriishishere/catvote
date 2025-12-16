// ============================================
// THEME SYSTEM - Shared across all pages
// ============================================

(function() {
    'use strict';
    
    const THEME_KEY = 'catvote-theme';
    
    // Get saved theme or default to dark
    function getSavedTheme() {
        return localStorage.getItem(THEME_KEY) || 'dark';
    }
    
    // Apply theme to document
    function applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem(THEME_KEY, theme);
        
        // Update any toggle buttons on the page
        const toggleBtns = document.querySelectorAll('.theme-toggle-btn');
        toggleBtns.forEach(btn => {
            btn.innerHTML = theme === 'dark' ? '☀️' : '🌙';
            btn.setAttribute('title', theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode');
        });
    }
    
    // Toggle between themes
    function toggleTheme() {
        const current = document.documentElement.getAttribute('data-theme') || 'dark';
        const newTheme = current === 'dark' ? 'light' : 'dark';
        applyTheme(newTheme);
    }
    
    // Initialize theme on page load
    function initTheme() {
        // Apply saved theme immediately (before DOMContentLoaded)
        applyTheme(getSavedTheme());
        
        // Set up toggle buttons when DOM is ready
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', setupToggleButtons);
        } else {
            setupToggleButtons();
        }
    }
    
    // Set up click handlers for theme toggle buttons
    function setupToggleButtons() {
        const toggleBtns = document.querySelectorAll('.theme-toggle-btn');
        toggleBtns.forEach(btn => {
            btn.addEventListener('click', toggleTheme);
        });
    }
    
    // Initialize immediately
    initTheme();
    
    // Expose to global scope for manual usage
    window.CatVoteTheme = {
        toggle: toggleTheme,
        apply: applyTheme,
        get: getSavedTheme
    };
})();
