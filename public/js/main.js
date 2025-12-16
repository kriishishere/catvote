// ============================================
// CAT MEME VOTING - MAIN JAVASCRIPT
// ============================================

// State
let currentUser = null;
let allMemes = [];
let top10Memes = [];
let carouselPosition = 0;

// Vote sound effect
const voteSound = new Audio('/audio/eating.mp3');
voteSound.volume = 0.5;

// DOM Elements
const hamburgerBtn = document.getElementById('hamburgerBtn');
const sidebar = document.getElementById('sidebar');
const sidebarOverlay = document.getElementById('sidebarOverlay');
const sidebarClose = document.getElementById('sidebarClose');
const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');
const carouselTrack = document.getElementById('carouselTrack');
const carouselDots = document.getElementById('carouselDots');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const memesGrid = document.getElementById('memesGrid');

// Auth elements
const authContainer = document.getElementById('authContainer');
const userProfile = document.getElementById('userProfile');
const loginBtn = document.getElementById('loginBtn');
const registerBtn = document.getElementById('registerBtn');
const logoutBtn = document.getElementById('logoutBtn');
const usernameDisplay = document.getElementById('usernameDisplay');
const votesUsed = document.getElementById('votesUsed');
const voteLimit = document.getElementById('voteLimit');
const userAvatar = document.getElementById('userAvatar');

// Modals
const loginModal = document.getElementById('loginModal');
const registerModal = document.getElementById('registerModal');
const loginModalClose = document.getElementById('loginModalClose');
const registerModalClose = document.getElementById('registerModalClose');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const switchToRegister = document.getElementById('switchToRegister');
const switchToLogin = document.getElementById('switchToLogin');

// Sidebar auth
const sidebarAuth = document.getElementById('sidebarAuth');
const sidebarLogout = document.getElementById('sidebarLogout');
const sidebarLoginBtn = document.getElementById('sidebarLoginBtn');
const sidebarLogoutBtn = document.getElementById('sidebarLogoutBtn');

// Toast
const toast = document.getElementById('toast');
const toastIcon = document.getElementById('toastIcon');
const toastMessage = document.getElementById('toastMessage');

// ============================================
// INITIALIZATION
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    // Hide loading overlay
    setTimeout(() => {
        const loadingOverlay = document.getElementById('loadingOverlay');
        if (loadingOverlay) {
            loadingOverlay.classList.add('hidden');
        }
    }, 500);
    
    checkAuthStatus();
    loadMemes();
    loadAnnouncements();
    setupEventListeners();
});

// Load and display announcements
async function loadAnnouncements() {
    try {
        const res = await fetch('/api/announcements');
        const data = await res.json();
        
        if (data.announcements && data.announcements.length > 0) {
            const banner = document.getElementById('announcementBanner');
            if (!banner) return;
            
            const ann = data.announcements[0]; // Show first active announcement
            banner.className = ann.type || 'info';
            banner.innerHTML = `
                ${ann.message}
                <button class="close-btn" onclick="this.parentElement.style.display='none'">✕</button>
            `;
            banner.style.display = 'block';
            
            // Adjust body padding to account for banner
            document.body.style.paddingTop = banner.offsetHeight + 'px';
        }
    } catch (e) {
        console.log('No announcements to display');
    }
}

// ============================================
// API FUNCTIONS
// ============================================

async function checkAuthStatus() {
    try {
        const response = await fetch('/api/auth/me');
        const data = await response.json();
        
        if (data.loggedIn) {
            currentUser = data.user;
            updateUIForLoggedInUser();
        } else {
            currentUser = null;
            updateUIForLoggedOutUser();
        }
    } catch (error) {
        console.error('Auth check failed:', error);
    }
}

async function loadMemes() {
    try {
        // Load all memes
        const allResponse = await fetch('/api/memes');
        const allData = await allResponse.json();
        allMemes = allData.memes;
        
        // Load top 10
        const topResponse = await fetch('/api/memes/top10');
        const topData = await topResponse.json();
        top10Memes = topData.memes;
        
        renderCarousel();
        renderMemesGrid(allMemes);
    } catch (error) {
        console.error('Failed to load memes:', error);
        showToast('Failed to load memes', 'error');
    }
}

async function login(username, password) {
    try {
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        
        const data = await response.json();
        
        if (data.success) {
            currentUser = data.user;
            updateUIForLoggedInUser();
            closeModal(loginModal);
            showToast('Welcome back! 🐱', 'success');
            loadMemes(); // Refresh to update vote buttons
        } else if (response.status === 403 && data.reason) {
            // User is banned - show ban details in a styled way
            const expiry = data.expiresAt === 'Permanent' ? 'Permanent' : new Date(data.expiresAt).toLocaleDateString();
            
            // Show ban message in the login form
            const loginFormEl = document.getElementById('loginForm');
            let banAlert = loginFormEl.querySelector('.ban-alert');
            if (!banAlert) {
                banAlert = document.createElement('div');
                banAlert.className = 'ban-alert';
                banAlert.style.cssText = 'background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(239, 68, 68, 0.3); border-radius: 8px; padding: 0.6rem 0.8rem; margin-bottom: 0.75rem; font-size: 0.8rem;';
                loginFormEl.insertBefore(banAlert, loginFormEl.firstChild);
            }
            banAlert.innerHTML = `
                <div style="display: flex; align-items: center; gap: 0.5rem; color: #ef4444; font-weight: 600; margin-bottom: 0.25rem;">🚫 Account Banned</div>
                <div style="color: var(--text-secondary); font-size: 0.75rem;">${data.reason} • Expires: ${expiry}</div>
            `;

            
            showToast('Your account has been banned', 'error');
        } else {
            showToast(data.error || 'Login failed', 'error');
        }
    } catch (error) {
        showToast('Login failed', 'error');
    }
}


async function register(username, password) {
    try {
        const response = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        
        const data = await response.json();
        
        if (data.success) {
            currentUser = data.user;
            updateUIForLoggedInUser();
            closeModal(registerModal);
            showToast('Welcome to CatVote! 😺', 'success');
            loadMemes();
        } else {
            showToast(data.error || 'Registration failed', 'error');
        }
    } catch (error) {
        showToast('Registration failed', 'error');
    }
}

async function logout() {
    try {
        await fetch('/api/auth/logout', { method: 'POST' });
        currentUser = null;
        updateUIForLoggedOutUser();
        showToast('See you later! 👋', 'success');
        loadMemes();
    } catch (error) {
        showToast('Logout failed', 'error');
    }
}

async function vote(memeId) {
    if (!currentUser) {
        showToast('Please login to vote', 'error');
        openModal(loginModal);
        return;
    }
    
    try {
        const response = await fetch(`/api/vote/${memeId}`, { method: 'POST' });
        const data = await response.json();
        
        if (data.success) {
            currentUser.votesUsed = data.votesUsed;
            currentUser.votedMemes = data.votedMemes;
            updateVoteCounter();
            updateUserAvatar();
            loadMemes();
            showToast('Vote added! 🎉', 'success');
            // Play vote sound
            voteSound.currentTime = 0;
            voteSound.play().catch(() => {});
        } else {
            showToast(data.error || 'Vote failed', 'error');
        }
    } catch (error) {
        showToast('Vote failed', 'error');
    }
}

async function unvote(memeId) {
    try {
        const response = await fetch(`/api/unvote/${memeId}`, { method: 'POST' });
        const data = await response.json();
        
        if (data.success) {
            currentUser.votesUsed = data.votesUsed;
            currentUser.votedMemes = data.votedMemes;
            updateVoteCounter();
            updateUserAvatar();
            loadMemes();
            showToast('Vote removed', 'success');
            // Play unvote sound (lower volume)
            voteSound.currentTime = 0;
            voteSound.volume = 0.3;
            voteSound.play().catch(() => {});
            voteSound.volume = 0.5;
        } else {
            showToast(data.error || 'Unvote failed', 'error');
        }
    } catch (error) {
        showToast('Unvote failed', 'error');
    }
}

async function searchMemes(query) {
    try {
        const response = await fetch(`/api/memes/search?q=${encodeURIComponent(query)}`);
        const data = await response.json();
        renderMemesGrid(data.memes);
    } catch (error) {
        showToast('Search failed', 'error');
    }
}

// ============================================
// UI UPDATE FUNCTIONS
// ============================================

function updateUIForLoggedInUser() {
    authContainer.classList.add('hidden');
    userProfile.classList.remove('hidden');
    usernameDisplay.textContent = currentUser.username;
    updateVoteCounter();
    updateUserAvatar();
    
    // Sidebar
    sidebarAuth.classList.add('hidden');
    sidebarLogout.classList.remove('hidden');
}

function updateUIForLoggedOutUser() {
    authContainer.classList.remove('hidden');
    userProfile.classList.add('hidden');
    
    // Sidebar
    sidebarAuth.classList.remove('hidden');
    sidebarLogout.classList.add('hidden');
}

function updateVoteCounter() {
    votesUsed.textContent = currentUser.votesUsed;
    voteLimit.textContent = currentUser.voteLimit;
}

function updateUserAvatar() {
    if (currentUser && currentUser.votedMemes.length > 0) {
        // Get the meme they voted for
        const votedMeme = allMemes.find(m => m.id === currentUser.votedMemes[0]);
        if (votedMeme) {
            userAvatar.innerHTML = `<img src="${votedMeme.link}" alt="Avatar" onerror="this.parentElement.innerHTML='<span class=\\'avatar-placeholder\\'>🐱</span>'">`;
        } else {
            userAvatar.innerHTML = '<span class="avatar-placeholder">🐱</span>';
        }
    } else {
        userAvatar.innerHTML = '<span class="avatar-placeholder">👤</span>';
    }
}

// ============================================
// CAROUSEL FUNCTIONS
// ============================================

function renderCarousel() {
    carouselTrack.innerHTML = '';
    carouselDots.innerHTML = '';
    
    top10Memes.forEach((meme, index) => {
        const hasVoted = currentUser && currentUser.votedMemes.includes(meme.id);
        
        const item = document.createElement('div');
        item.className = 'carousel-item';
        item.innerHTML = `
            <span class="carousel-rank">#${index + 1}</span>
            <img src="${meme.link}" alt="${meme.title}" class="carousel-image" 
                 onerror="this.src='https://via.placeholder.com/400x200/1a1a2e/ffffff?text=Cat+Meme'">
            <div class="carousel-info">
                <h3 class="carousel-title">${meme.title}</h3>
                <div class="carousel-meta">
                    <span class="carousel-by">by ${meme.by}</span>
                    <span class="carousel-votes"><img src="/images/vote.png" alt="votes" class="vote-count-icon"> ${meme.votes}</span>
                </div>
                <button class="vote-btn ${hasVoted ? 'voted' : ''}" data-meme-id="${meme.id}">
                    <img src="/images/${hasVoted ? 'unvote' : 'vote'}.png" alt="" class="vote-icon">
                    ${hasVoted ? 'Unvote' : 'Vote'}
                </button>
            </div>
        `;
        carouselTrack.appendChild(item);
    });
    
    // Create dots
    const dotCount = Math.ceil(top10Memes.length / 3);
    for (let i = 0; i < dotCount; i++) {
        const dot = document.createElement('button');
        dot.className = `carousel-dot ${i === 0 ? 'active' : ''}`;
        dot.addEventListener('click', () => goToSlide(i));
        carouselDots.appendChild(dot);
    }
    
    setupCarouselVoteButtons();
    setupImageClickHandlers();
}

function setupCarouselVoteButtons() {
    document.querySelectorAll('.carousel-item .vote-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const memeId = parseInt(e.target.dataset.memeId);
            const hasVoted = currentUser && currentUser.votedMemes.includes(memeId);
            if (hasVoted) {
                unvote(memeId);
            } else {
                vote(memeId);
            }
        });
    });
}

function goToSlide(index) {
    const itemWidth = document.querySelector('.carousel-item')?.offsetWidth || 300;
    const gap = 24; // 1.5rem
    carouselPosition = index * (itemWidth + gap) * 3;
    carouselTrack.style.transform = `translateX(-${carouselPosition}px)`;
    
    document.querySelectorAll('.carousel-dot').forEach((dot, i) => {
        dot.classList.toggle('active', i === index);
    });
}

function nextSlide() {
    const dotCount = Math.ceil(top10Memes.length / 3);
    const currentDot = document.querySelector('.carousel-dot.active');
    const currentIndex = Array.from(document.querySelectorAll('.carousel-dot')).indexOf(currentDot);
    const nextIndex = (currentIndex + 1) % dotCount;
    goToSlide(nextIndex);
}

function prevSlide() {
    const dotCount = Math.ceil(top10Memes.length / 3);
    const currentDot = document.querySelector('.carousel-dot.active');
    const currentIndex = Array.from(document.querySelectorAll('.carousel-dot')).indexOf(currentDot);
    const prevIndex = (currentIndex - 1 + dotCount) % dotCount;
    goToSlide(prevIndex);
}

// ============================================
// MEMES GRID FUNCTIONS
// ============================================

function renderMemesGrid(memes) {
    memesGrid.innerHTML = '';
    
    // Sort memes by votes to get rankings
    const sortedMemes = [...memes].sort((a, b) => b.votes - a.votes);
    const rankMap = new Map();
    sortedMemes.forEach((meme, idx) => rankMap.set(meme.id, idx + 1));
    
    memes.forEach((meme, index) => {
        const hasVoted = currentUser && currentUser.votedMemes.includes(meme.id);
        const rank = rankMap.get(meme.id);
        const rankClass = rank === 1 ? 'gold' : rank === 2 ? 'silver' : rank === 3 ? 'bronze' : '';
        
        const card = document.createElement('div');
        card.className = 'meme-card';
        card.style.animationDelay = `${index * 0.1}s`;
        card.innerHTML = `
            <div class="meme-image-container">
                <span class="meme-rank ${rankClass}">#${rank}</span>
                <img src="${meme.link}" alt="${meme.title}" class="meme-image"
                     onerror="this.src='https://via.placeholder.com/300x180/1a1a2e/ffffff?text=Cat+Meme'">
                <div class="meme-overlay"></div>
            </div>
            <div class="meme-info">
                <h3 class="meme-title">${meme.title}</h3>
                <div class="meme-meta">
                    <span class="meme-by">by ${meme.by}</span>
                    <span class="meme-votes"><img src="/images/vote.png" alt="votes" class="vote-count-icon"> ${meme.votes}</span>
                </div>
                <button class="vote-btn ${hasVoted ? 'voted' : ''}" data-meme-id="${meme.id}">
                    <img src="/images/${hasVoted ? 'unvote' : 'vote'}.png" alt="" class="vote-icon">
                    ${hasVoted ? 'Unvote' : 'Vote'}
                </button>
            </div>
        `;
        memesGrid.appendChild(card);
    });
    
    setupGridVoteButtons();
    setupImageClickHandlers();
}

function setupGridVoteButtons() {
    document.querySelectorAll('.meme-card .vote-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const memeId = parseInt(e.target.dataset.memeId);
            const hasVoted = currentUser && currentUser.votedMemes.includes(memeId);
            if (hasVoted) {
                unvote(memeId);
            } else {
                vote(memeId);
            }
        });
    });
}

// ============================================
// MODAL FUNCTIONS
// ============================================

function openModal(modal) {
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeModal(modal) {
    modal.classList.remove('active');
    document.body.style.overflow = '';
}

// ============================================
// TOAST NOTIFICATIONS
// ============================================

function showToast(message, type = 'success') {
    toast.className = `toast ${type}`;
    toastIcon.textContent = type === 'success' ? '✓' : '✕';
    toastMessage.textContent = message;
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// ============================================
// EVENT LISTENERS
// ============================================

function setupEventListeners() {
    // Hamburger menu
    hamburgerBtn.addEventListener('click', () => {
        hamburgerBtn.classList.toggle('active');
        sidebar.classList.toggle('active');
        sidebarOverlay.classList.toggle('active');
    });
    
    sidebarClose.addEventListener('click', closeSidebar);
    sidebarOverlay.addEventListener('click', closeSidebar);
    
    // Auth buttons
    loginBtn.addEventListener('click', () => openModal(loginModal));
    registerBtn.addEventListener('click', () => openModal(registerModal));
    logoutBtn.addEventListener('click', logout);
    sidebarLoginBtn.addEventListener('click', () => {
        closeSidebar();
        openModal(loginModal);
    });
    sidebarLogoutBtn.addEventListener('click', () => {
        closeSidebar();
        logout();
    });
    
    // Modal close
    loginModalClose.addEventListener('click', () => closeModal(loginModal));
    registerModalClose.addEventListener('click', () => closeModal(registerModal));
    
    // Switch between login/register
    switchToRegister.addEventListener('click', (e) => {
        e.preventDefault();
        closeModal(loginModal);
        setTimeout(() => openModal(registerModal), 200);
    });
    
    switchToLogin.addEventListener('click', (e) => {
        e.preventDefault();
        closeModal(registerModal);
        setTimeout(() => openModal(loginModal), 200);
    });
    
    // Click outside modal to close
    loginModal.addEventListener('click', (e) => {
        if (e.target === loginModal) closeModal(loginModal);
    });
    registerModal.addEventListener('click', (e) => {
        if (e.target === registerModal) closeModal(registerModal);
    });
    
    // Form submissions
    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const username = document.getElementById('loginUsername').value;
        const password = document.getElementById('loginPassword').value;
        login(username, password);
    });
    
    registerForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const username = document.getElementById('registerUsername').value;
        const password = document.getElementById('registerPassword').value;
        const confirmPassword = document.getElementById('confirmPassword').value;
        
        if (password !== confirmPassword) {
            showToast('Passwords do not match', 'error');
            return;
        }
        
        if (password.length < 4) {
            showToast('Password must be at least 4 characters', 'error');
            return;
        }
        
        register(username, password);
    });
    
    // Search
    searchInput.addEventListener('input', debounce((e) => {
        searchMemes(e.target.value);
    }, 300));
    
    searchBtn.addEventListener('click', () => {
        searchMemes(searchInput.value);
    });
    
    // Carousel navigation
    prevBtn.addEventListener('click', prevSlide);
    nextBtn.addEventListener('click', nextSlide);
    
    // Keyboard navigation
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeModal(loginModal);
            closeModal(registerModal);
            closeSidebar();
        }
    });
}

function closeSidebar() {
    hamburgerBtn.classList.remove('active');
    sidebar.classList.remove('active');
    sidebarOverlay.classList.remove('active');
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Auto-slide carousel
setInterval(() => {
    if (document.visibilityState === 'visible') {
        nextSlide();
    }
}, 5000);

// ============================================
// LIGHTBOX FUNCTIONALITY
// ============================================

const lightbox = document.getElementById('lightbox');
const lightboxImage = document.getElementById('lightboxImage');
const lightboxClose = document.getElementById('lightboxClose');

function openLightbox(imageSrc) {
    lightboxImage.src = imageSrc;
    lightbox.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeLightbox() {
    lightbox.classList.remove('active');
    document.body.style.overflow = '';
}

// Close button click
lightboxClose.addEventListener('click', closeLightbox);

// Click outside image to close
lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) {
        closeLightbox();
    }
});

// ESC key to close
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && lightbox.classList.contains('active')) {
        closeLightbox();
    }
});

// Setup image click handlers (called after rendering)
function setupImageClickHandlers() {
    document.querySelectorAll('.carousel-image, .meme-image').forEach(img => {
        img.addEventListener('click', () => {
            openLightbox(img.src);
        });
    });
}

// ============================================
// CLICK PARTICLES EFFECT
// ============================================

const particleEmojis = ['✨', '⭐', '💫', '🌟', '💖', '🐱', '🎉', '💜'];

function createClickParticles(x, y) {
    const particleCount = 8 + Math.floor(Math.random() * 5);
    
    for (let i = 0; i < particleCount; i++) {
        const particle = document.createElement('div');
        particle.className = 'click-particle';
        particle.textContent = particleEmojis[Math.floor(Math.random() * particleEmojis.length)];
        
        // Random angle and velocity
        const angle = (Math.PI * 2 * i) / particleCount + (Math.random() - 0.5);
        const velocity = 50 + Math.random() * 100;
        const vx = Math.cos(angle) * velocity;
        const vy = Math.sin(angle) * velocity;
        
        particle.style.left = x + 'px';
        particle.style.top = y + 'px';
        particle.style.setProperty('--vx', vx + 'px');
        particle.style.setProperty('--vy', vy + 'px');
        particle.style.fontSize = (12 + Math.random() * 16) + 'px';
        
        document.body.appendChild(particle);
        
        // Remove particle after animation
        setTimeout(() => {
            particle.remove();
        }, 800);
    }
}

// Mouse click handler
document.addEventListener('click', (e) => {
    // Don't create particles on interactive elements
    if (e.target.closest('button, a, input, .vote-btn, .lightbox-overlay')) return;
    createClickParticles(e.clientX, e.clientY);
});

// Touch handler
document.addEventListener('touchstart', (e) => {
    if (e.target.closest('button, a, input, .vote-btn, .lightbox-overlay')) return;
    const touch = e.touches[0];
    createClickParticles(touch.clientX, touch.clientY);
}, { passive: true });
