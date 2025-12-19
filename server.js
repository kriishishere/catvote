const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const os = require("os");

// Get local IP address
function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

const app = express();
const http = require('http');
const { Server } = require('socket.io');
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 80; // Port 80 = http://localhost/

// Session middleware
const sessionMiddleware = session({
  secret: "cat-meme-secret-key-2024",
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 },
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(sessionMiddleware);

// Maintenance mode middleware - check before serving static files
app.use((req, res, next) => {
  // Skip maintenance check for admin routes and static assets
  if (req.path.startsWith('/api/admin') || 
      req.path.startsWith('/admin') ||
      req.path.match(/\.(js|css|png|jpg|jpeg|gif|ico|woff|woff2|svg|mp3|wav)$/)) {
    return next();
  }
  
  // Check maintenance mode
  const config = readJSON(path.join(__dirname, "data", "config.json"));
  if (config && config.maintenanceMode) {
    // For API requests, return JSON error
    if (req.path.startsWith('/api/')) {
      return res.status(503).json({ 
        error: 'Site is under maintenance',
        message: config.maintenanceMessage || 'We\'ll be back soon!'
      });
    }
    
    // For page requests, show maintenance page
    return res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>🔧 Maintenance Mode | CatVote</title>
        <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600&display=swap" rel="stylesheet">
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { 
            min-height: 100vh; 
            display: flex; 
            align-items: center; 
            justify-content: center;
            background: linear-gradient(135deg, #0f0f1a 0%, #1a1a2e 100%);
            font-family: 'Fredoka', sans-serif;
            color: white;
            text-align: center;
            padding: 2rem;
          }
          .container { max-width: 500px; }
          .icon { font-size: 5rem; margin-bottom: 1rem; animation: bounce 2s infinite; }
          @keyframes bounce { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-10px); } }
          h1 { font-size: 2rem; margin-bottom: 0.5rem; color: #fbbf24; }
          p { color: #a1a1aa; font-size: 1.1rem; line-height: 1.6; }
          .message { background: rgba(251, 191, 36, 0.1); border: 1px solid rgba(251, 191, 36, 0.3); border-radius: 12px; padding: 1rem; margin-top: 1.5rem; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="icon">🔧</div>
          <h1>Under Maintenance</h1>
          <p>We're making CatVote even better!</p>
          <div class="message">${config.maintenanceMessage || 'We\'ll be back soon! 🐱'}</div>
        </div>
      </body>
      </html>
    `);
  }
  
  next();
});

// Serve static files after maintenance check
// Serve static files after maintenance check
app.use(express.static(path.join(__dirname, "public")));

// Explicitly serve index.html for root route
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Share session with Socket.IO
io.use((socket, next) => {
  sessionMiddleware(socket.request, {}, next);
});


// Data file paths
const USERS_FILE = path.join(__dirname, "data", "users.json");
const MEMES_FILE = path.join(__dirname, "data", "memes.json");
const CONFIG_FILE = path.join(__dirname, "data", "config.json");
const QUIZ_FILE = path.join(__dirname, "data", "quiz_data.json");

// Helper functions to read/write JSON files
const readJSON = (filePath) => {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    console.error(`Error reading ${filePath}:`, error);
    return null;
  }
};

const writeJSON = (filePath, data) => {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
    return true;
  } catch (error) {
    console.error(`Error writing ${filePath}:`, error);
    return false;
  }
};

// Logging utility
const log = {
  info: (msg) => console.log(`\x1b[34mℹ️\x1b[0m ${msg}`),
  auth: (msg) => console.log(`\x1b[36m👤\x1b[0m ${msg}`),
  vote: (msg) => console.log(`\x1b[33m⭐\x1b[0m ${msg}`),
  meme: (msg) => console.log(`\x1b[35m📸\x1b[0m ${msg}`),
  admin: (msg) => console.log(`\x1b[31m🔐\x1b[0m ${msg}`),
  game: (msg) => console.log(`\x1b[32m🎮\x1b[0m ${msg}`),
  error: (msg) => console.log(`\x1b[31m❌\x1b[0m ${msg}`)
};

// ==================== AUTH ROUTES ====================

// Register
app.post("/api/auth/register", async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: "Username and password required" });
  }

  const usersData = readJSON(USERS_FILE);
  if (!usersData) {
    return res.status(500).json({ error: "Server error" });
  }

  // Check if username exists
  if (
    usersData.users.find(
      (u) => u.username.toLowerCase() === username.toLowerCase()
    )
  ) {
    return res.status(400).json({ error: "Username already exists" });
  }

  const config = readJSON(CONFIG_FILE);
  const hashedPassword = await bcrypt.hash(password, 10);

  const newUser = {
    id: usersData.nextId++,
    username,
    password: hashedPassword,
    votesUsed: 0,
    voteLimit: config?.defaultVoteLimit || 10,
    votedMemes: [],
    snakeHighScore: 0,
    tictactoeWins: 0,
    createdAt: new Date().toISOString(),
  };

  usersData.users.push(newUser);
  writeJSON(USERS_FILE, usersData);
  log.auth(`New user registered: ${username}`);

  // Set session
  req.session.userId = newUser.id;
  req.session.username = newUser.username;

  res.json({
    success: true,
    user: {
      id: newUser.id,
      username: newUser.username,
      votesUsed: newUser.votesUsed,
      voteLimit: newUser.voteLimit,
      votedMemes: newUser.votedMemes,
      snakeHighScore: newUser.snakeHighScore,
      tictactoeWins: newUser.tictactoeWins,
    },
  });
});

// Login
app.post("/api/auth/login", async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: "Username and password required" });
  }

  const usersData = readJSON(USERS_FILE);
  if (!usersData) {
    return res.status(500).json({ error: "Server error" });
  }

  const user = usersData.users.find(
    (u) => u.username.toLowerCase() === username.toLowerCase()
  );
  if (!user) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const validPassword = await bcrypt.compare(password, user.password);
  if (!validPassword) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  // Check if user is banned
  const bansData = readJSON(path.join(__dirname, "data", "bans.json"));
  if (bansData && bansData.users) {
    const ban = bansData.users.find(b => b.username.toLowerCase() === username.toLowerCase());
    if (ban) {
      // Check if ban has expired
      if (ban.expiresAt && new Date(ban.expiresAt) < new Date()) {
        // Ban expired, remove it
        bansData.users = bansData.users.filter(b => b.username.toLowerCase() !== username.toLowerCase());
        writeJSON(path.join(__dirname, "data", "bans.json"), bansData);
      } else {
        // Still banned
        log.auth(`Banned user tried to login: ${username}`);
        return res.status(403).json({ 
          error: 'Your account has been banned',
          reason: ban.reason || 'No reason provided',
          expiresAt: ban.expiresAt || 'Permanent'
        });
      }

    }
  }

  // Set session
  req.session.userId = user.id;
  req.session.username = user.username;
  log.auth(`User logged in: ${username}`);

  res.json({
    success: true,
    user: {
      id: user.id,
      username: user.username,
      votesUsed: user.votesUsed,
      voteLimit: user.voteLimit,
      votedMemes: user.votedMemes,
      snakeHighScore: user.snakeHighScore,
      tictactoeWins: user.tictactoeWins,
    },
  });
});


// Logout
app.post("/api/auth/logout", (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

// Get current user
app.get("/api/auth/me", (req, res) => {
  if (!req.session.userId) {
    return res.json({ loggedIn: false });
  }

  const usersData = readJSON(USERS_FILE);
  const user = usersData?.users.find((u) => u.id === req.session.userId);

  if (!user) {
    return res.json({ loggedIn: false });
  }

  res.json({
    loggedIn: true,
    user: {
      id: user.id,
      username: user.username,
      votesUsed: user.votesUsed,
      voteLimit: user.voteLimit,
      votedMemes: user.votedMemes,
      snakeHighScore: user.snakeHighScore,
      tictactoeWins: user.tictactoeWins,
    },
  });
});

// Check if logged-in user has admin privileges (check config.json)
app.get("/api/admin/status", (req, res) => {
  if (req.session.isAdmin) {
    return res.json({ isAdmin: true, username: req.session.username || 'Admin' });
  }

  if (!req.session.userId) {
    return res.json({ isAdmin: false });
  }

  const config = readJSON(CONFIG_FILE);
  if (config && config.adminUserIds && config.adminUserIds.includes(req.session.userId)) {
    const usersData = readJSON(USERS_FILE);
    const user = usersData?.users.find((u) => u.id === req.session.userId);
    if (user) {
      log.admin(`Admin auto-login: ${user.username}`);
      return res.json({ isAdmin: true, username: user.username });
    }
  }

  res.json({ isAdmin: false });
});

// ==================== MEMES ROUTES ====================


// Get all memes (sorted by votes)
app.get("/api/memes", (req, res) => {
  const memesData = readJSON(MEMES_FILE);
  if (!memesData) {
    return res.status(500).json({ error: "Server error" });
  }

  const sortedMemes = [...memesData.memes].sort((a, b) => b.votes - a.votes);
  res.json({ memes: sortedMemes });
});

// Get top 10 memes
app.get("/api/memes/top10", (req, res) => {
  const memesData = readJSON(MEMES_FILE);
  if (!memesData) {
    return res.status(500).json({ error: "Server error" });
  }

  const top10 = [...memesData.memes]
    .sort((a, b) => b.votes - a.votes)
    .slice(0, 10);

  res.json({ memes: top10 });
});

// Search memes
app.get("/api/memes/search", (req, res) => {
  const { q } = req.query;
  const memesData = readJSON(MEMES_FILE);

  if (!memesData) {
    return res.status(500).json({ error: "Server error" });
  }

  if (!q) {
    return res.json({
      memes: memesData.memes.sort((a, b) => b.votes - a.votes),
    });
  }

  const searchTerm = q.toLowerCase();
  const filtered = memesData.memes
    .filter(
      (m) =>
        m.title.toLowerCase().includes(searchTerm) ||
        m.by.toLowerCase().includes(searchTerm)
    )
    .sort((a, b) => b.votes - a.votes);

  res.json({ memes: filtered });
});

// ==================== VOTING ROUTES ====================

// Vote for a meme
app.post("/api/vote/:memeId", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Please login to vote" });
  }

  const memeId = parseInt(req.params.memeId);
  const usersData = readJSON(USERS_FILE);
  const memesData = readJSON(MEMES_FILE);

  if (!usersData || !memesData) {
    return res.status(500).json({ error: "Server error" });
  }

  const user = usersData.users.find((u) => u.id === req.session.userId);
  const meme = memesData.memes.find((m) => m.id === memeId);

  if (!user || !meme) {
    return res.status(404).json({ error: "User or meme not found" });
  }

  // Check vote limit
  if (user.votesUsed >= user.voteLimit) {
    return res.status(400).json({ error: "Vote limit reached" });
  }

  // Check if already voted
  if (user.votedMemes.includes(memeId)) {
    return res.status(400).json({ error: "Already voted for this meme" });
  }

  // Add vote
  user.votesUsed++;
  user.votedMemes.push(memeId);
  meme.votes++;

  writeJSON(USERS_FILE, usersData);
  writeJSON(MEMES_FILE, memesData);
  log.vote(`${user.username} voted for "${meme.title}" (${user.votesUsed}/${user.voteLimit})`);

  res.json({
    success: true,
    votesUsed: user.votesUsed,
    voteLimit: user.voteLimit,
    votedMemes: user.votedMemes,
    memeVotes: meme.votes,
  });
});

// Unvote (remove vote)
app.post("/api/unvote/:memeId", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Please login" });
  }

  const memeId = parseInt(req.params.memeId);
  const usersData = readJSON(USERS_FILE);
  const memesData = readJSON(MEMES_FILE);

  if (!usersData || !memesData) {
    return res.status(500).json({ error: "Server error" });
  }

  const user = usersData.users.find((u) => u.id === req.session.userId);
  const meme = memesData.memes.find((m) => m.id === memeId);

  if (!user || !meme) {
    return res.status(404).json({ error: "User or meme not found" });
  }

  // Check if voted
  if (!user.votedMemes.includes(memeId)) {
    return res.status(400).json({ error: "Not voted for this meme" });
  }

  // Remove vote
  user.votesUsed--;
  user.votedMemes = user.votedMemes.filter((id) => id !== memeId);
  meme.votes--;

  writeJSON(USERS_FILE, usersData);
  writeJSON(MEMES_FILE, memesData);

  res.json({
    success: true,
    votesUsed: user.votesUsed,
    voteLimit: user.voteLimit,
    votedMemes: user.votedMemes,
    memeVotes: meme.votes,
  });
});

// ==================== GAME SCORES ROUTES ====================

// Update snake high score
app.post("/api/scores/snake", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Please login" });
  }

  const { score } = req.body;
  const usersData = readJSON(USERS_FILE);

  if (!usersData) {
    return res.status(500).json({ error: "Server error" });
  }

  const user = usersData.users.find((u) => u.id === req.session.userId);
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  if (score > user.snakeHighScore) {
    user.snakeHighScore = score;
    writeJSON(USERS_FILE, usersData);
  }

  res.json({ success: true, highScore: user.snakeHighScore });
});

// Get snake leaderboard
app.get("/api/scores/snake/leaderboard", (req, res) => {
  const usersData = readJSON(USERS_FILE);

  if (!usersData) {
    return res.status(500).json({ error: "Server error" });
  }

  const leaderboard = usersData.users
    .map((u) => ({ username: u.username, score: u.snakeHighScore }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  res.json({ leaderboard });
});

// Update tictactoe wins
app.post("/api/scores/tictactoe", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Please login" });
  }

  const usersData = readJSON(USERS_FILE);

  if (!usersData) {
    return res.status(500).json({ error: "Server error" });
  }

  const user = usersData.users.find((u) => u.id === req.session.userId);
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  user.tictactoeWins++;
  writeJSON(USERS_FILE, usersData);

  res.json({ success: true, wins: user.tictactoeWins });
});

// ==================== ADMIN ROUTES ====================

// Admin login
app.post("/api/admin/login", (req, res) => {
  const { password } = req.body;
  const config = readJSON(CONFIG_FILE);

  if (password === config?.adminPassword) {
    req.session.isAdmin = true;
    log.admin("Admin logged in");
    res.json({ success: true });
  } else {
    log.error("Failed admin login attempt");
    res.status(401).json({ error: "Invalid admin password" });
  }
});

// Change admin password
app.put("/api/admin/password", (req, res) => {
  if (!req.session.isAdmin) {
    log.error("Password change failed - not admin");
    return res.status(401).json({ error: "Unauthorized" });
  }

  const { newPassword } = req.body;

  if (!newPassword || newPassword.length < 4) {
    return res.status(400).json({ error: "Password must be at least 4 characters" });
  }

  const config = readJSON(CONFIG_FILE);
  if (!config) {
    return res.status(500).json({ error: "Server error" });
  }

  config.adminPassword = newPassword;
  writeJSON(CONFIG_FILE, config);
  log.admin(`Password changed to: ${newPassword}`);

  res.json({ success: true, message: "Admin password changed successfully" });
});


// Admin middleware - allows access via admin password OR user ID in config.adminUserIds
const adminAuth = (req, res, next) => {
  // Check if logged in via admin password
  if (req.session.isAdmin) {
    return next();
  }
  
  // Check if logged-in user ID is in adminUserIds in config.json
  if (req.session.userId) {
    const config = readJSON(CONFIG_FILE);
    if (config && config.adminUserIds && config.adminUserIds.includes(req.session.userId)) {
      return next();
    }
  }
  
  return res.status(403).json({ error: "Admin access required" });
};

// Admin: Get all admin users
app.get("/api/admin/admin-users", adminAuth, (req, res) => {
  const config = readJSON(CONFIG_FILE);
  const usersData = readJSON(USERS_FILE);
  
  if (!config || !usersData) {
    return res.status(500).json({ error: "Server error" });
  }
  
  const adminIds = config.adminUserIds || [];
  const adminUsers = usersData.users
    .filter(u => adminIds.includes(u.id))
    .map(u => ({ id: u.id, username: u.username }));
    
  res.json({ adminUsers });
});

// Admin: Add user as admin
app.post("/api/admin/admin-users", adminAuth, (req, res) => {
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ error: "User ID required" });
  
  const config = readJSON(CONFIG_FILE);
  if (!config) return res.status(500).json({ error: "Server error" });
  
  if (!config.adminUserIds) config.adminUserIds = [];
  
  if (!config.adminUserIds.includes(userId)) {
    config.adminUserIds.push(userId);
    writeJSON(CONFIG_FILE, config);
    
    const usersData = readJSON(USERS_FILE);
    const user = usersData?.users.find(u => u.id === userId);
    log.admin(`User ${user?.username || userId} added to admin list`);
  }
  
  res.json({ success: true });
});

// Admin: Remove user from admin list
app.delete("/api/admin/admin-users/:userId", adminAuth, (req, res) => {
  const userId = parseInt(req.params.userId);
  const config = readJSON(CONFIG_FILE);
  if (!config) return res.status(500).json({ error: "Server error" });
  
  if (config.adminUserIds) {
    config.adminUserIds = config.adminUserIds.filter(id => id !== userId);
    writeJSON(CONFIG_FILE, config);
    log.admin(`User ID ${userId} removed from admin list`);
  }
  
  res.json({ success: true });
});


// Add new meme
app.post("/api/admin/memes", adminAuth, (req, res) => {
  const { title, by, link } = req.body;

  if (!title || !by || !link) {
    return res.status(400).json({ error: "Title, by, and link required" });
  }

  const memesData = readJSON(MEMES_FILE);
  if (!memesData) {
    return res.status(500).json({ error: "Server error" });
  }

  const newMeme = {
    id: memesData.nextId++,
    title,
    by,
    link,
    votes: 0,
  };

  memesData.memes.push(newMeme);
  writeJSON(MEMES_FILE, memesData);

  res.json({ success: true, meme: newMeme });
});

// Delete meme
app.delete("/api/admin/memes/:memeId", adminAuth, (req, res) => {
  const memeId = parseInt(req.params.memeId);
  const memesData = readJSON(MEMES_FILE);
  const usersData = readJSON(USERS_FILE);

  if (!memesData || !usersData) {
    return res.status(500).json({ error: "Server error" });
  }

  const memeIndex = memesData.memes.findIndex((m) => m.id === memeId);
  if (memeIndex === -1) {
    return res.status(404).json({ error: "Meme not found" });
  }

  // Remove meme
  memesData.memes.splice(memeIndex, 1);

  // Remove from all users' voted lists
  usersData.users.forEach((user) => {
    if (user.votedMemes.includes(memeId)) {
      user.votedMemes = user.votedMemes.filter((id) => id !== memeId);
      user.votesUsed--;
    }
  });

  writeJSON(MEMES_FILE, memesData);
  writeJSON(USERS_FILE, usersData);

  res.json({ success: true });
});

// Get all users (admin)
app.get("/api/admin/users", adminAuth, (req, res) => {
  const usersData = readJSON(USERS_FILE);

  if (!usersData) {
    return res.status(500).json({ error: "Server error" });
  }

  const users = usersData.users.map((u) => ({
    id: u.id,
    username: u.username,
    votesUsed: u.votesUsed,
    voteLimit: u.voteLimit,
    votedMemes: u.votedMemes,
    snakeHighScore: u.snakeHighScore,
    tictactoeWins: u.tictactoeWins,
  }));

  res.json({ users });
});

// Update user vote limit
app.put("/api/admin/users/:userId/voteLimit", adminAuth, (req, res) => {
  const userId = parseInt(req.params.userId);
  const { voteLimit } = req.body;

  const usersData = readJSON(USERS_FILE);
  if (!usersData) {
    return res.status(500).json({ error: "Server error" });
  }

  const user = usersData.users.find((u) => u.id === userId);
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  user.voteLimit = voteLimit;
  writeJSON(USERS_FILE, usersData);

  res.json({ success: true });
});

// Reset user votes
app.post("/api/admin/users/:userId/resetVotes", adminAuth, (req, res) => {
  const userId = parseInt(req.params.userId);

  const usersData = readJSON(USERS_FILE);
  const memesData = readJSON(MEMES_FILE);

  if (!usersData || !memesData) {
    return res.status(500).json({ error: "Server error" });
  }

  const user = usersData.users.find((u) => u.id === userId);
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  // Remove votes from memes
  user.votedMemes.forEach((memeId) => {
    const meme = memesData.memes.find((m) => m.id === memeId);
    if (meme) meme.votes--;
  });

  user.votesUsed = 0;
  user.votedMemes = [];

  writeJSON(USERS_FILE, usersData);
  writeJSON(MEMES_FILE, memesData);

  res.json({ success: true });
});

// Reset user password
app.put("/api/admin/users/:userId/password", adminAuth, async (req, res) => {
  const userId = parseInt(req.params.userId);
  const { password } = req.body;

  const usersData = readJSON(USERS_FILE);
  if (!usersData) {
    return res.status(500).json({ error: "Server error" });
  }

  const user = usersData.users.find((u) => u.id === userId);
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  user.password = await bcrypt.hash(password, 10);
  writeJSON(USERS_FILE, usersData);

  res.json({ success: true });
});

// Set default vote limit
app.put("/api/admin/config/voteLimit", adminAuth, (req, res) => {
  const { defaultVoteLimit } = req.body;

  const config = readJSON(CONFIG_FILE);
  if (!config) {
    return res.status(500).json({ error: "Server error" });
  }

  config.defaultVoteLimit = defaultVoteLimit;
  writeJSON(CONFIG_FILE, config);

  res.json({ success: true });
});

// Reset all votes
app.post("/api/admin/resetAllVotes", adminAuth, (req, res) => {
  const usersData = readJSON(USERS_FILE);
  const memesData = readJSON(MEMES_FILE);

  if (!usersData || !memesData) {
    return res.status(500).json({ error: "Server error" });
  }

  // Reset all users
  usersData.users.forEach((user) => {
    user.votesUsed = 0;
    user.votedMemes = [];
  });

  // Reset all meme votes
  memesData.memes.forEach((meme) => {
    meme.votes = 0;
  });

  writeJSON(USERS_FILE, usersData);
  writeJSON(MEMES_FILE, memesData);

  res.json({ success: true });
});

// Get config
app.get("/api/admin/config", adminAuth, (req, res) => {
  const config = readJSON(CONFIG_FILE);
  res.json({ defaultVoteLimit: config?.defaultVoteLimit || 10 });
});

// Get admin stats/analytics
app.get("/api/admin/stats", adminAuth, (req, res) => {
  const usersData = readJSON(USERS_FILE);
  const memesData = readJSON(MEMES_FILE);

  if (!usersData || !memesData) {
    return res.status(500).json({ error: "Server error" });
  }

  const totalVotes = memesData.memes.reduce((sum, m) => sum + m.votes, 0);
  const topMeme = [...memesData.memes].sort((a, b) => b.votes - a.votes)[0];
  const mostActiveUser = [...usersData.users].sort((a, b) => b.votesUsed - a.votesUsed)[0];

  res.json({
    totalMemes: memesData.memes.length,
    totalUsers: usersData.users.length,
    totalVotes,
    topMeme: topMeme ? { title: topMeme.title, votes: topMeme.votes } : null,
    mostActiveUser: mostActiveUser ? { username: mostActiveUser.username, votes: mostActiveUser.votesUsed } : null
  });
});

// Delete user
app.delete("/api/admin/users/:userId", adminAuth, (req, res) => {
  const userId = parseInt(req.params.userId);
  const usersData = readJSON(USERS_FILE);
  const memesData = readJSON(MEMES_FILE);

  if (!usersData || !memesData) {
    return res.status(500).json({ error: "Server error" });
  }

  const userIndex = usersData.users.findIndex((u) => u.id === userId);
  if (userIndex === -1) {
    return res.status(404).json({ error: "User not found" });
  }

  const user = usersData.users[userIndex];
  
  // Remove user's votes from memes
  user.votedMemes.forEach((memeId) => {
    const meme = memesData.memes.find((m) => m.id === memeId);
    if (meme && meme.votes > 0) meme.votes--;
  });

  // Remove user
  usersData.users.splice(userIndex, 1);
  log.admin(`User deleted: ${user.username}`);

  writeJSON(USERS_FILE, usersData);
  writeJSON(MEMES_FILE, memesData);

  res.json({ success: true });
});

// Edit meme
app.put("/api/admin/memes/:memeId", adminAuth, (req, res) => {
  const memeId = parseInt(req.params.memeId);
  const { title, by, link } = req.body;

  const memesData = readJSON(MEMES_FILE);
  if (!memesData) {
    return res.status(500).json({ error: "Server error" });
  }

  const meme = memesData.memes.find((m) => m.id === memeId);
  if (!meme) {
    return res.status(404).json({ error: "Meme not found" });
  }

  if (title) meme.title = title;
  if (by) meme.by = by;
  if (link) meme.link = link;

  writeJSON(MEMES_FILE, memesData);
  log.meme(`Meme edited: ${meme.title}`);

  res.json({ success: true, meme });
});

// Export memes
app.get("/api/admin/export/memes", adminAuth, (req, res) => {
  const memesData = readJSON(MEMES_FILE);
  if (!memesData) {
    return res.status(500).json({ error: "Server error" });
  }
  res.setHeader('Content-Disposition', 'attachment; filename=catvote-memes.json');
  res.json(memesData.memes);
});

// Export users (no passwords)
app.get("/api/admin/export/users", adminAuth, (req, res) => {
  const usersData = readJSON(USERS_FILE);
  if (!usersData) {
    return res.status(500).json({ error: "Server error" });
  }
  const safeUsers = usersData.users.map(u => ({
    id: u.id,
    username: u.username,
    votesUsed: u.votesUsed,
    voteLimit: u.voteLimit,
    snakeHighScore: u.snakeHighScore,
    tictactoeWins: u.tictactoeWins,
    createdAt: u.createdAt
  }));
  res.setHeader('Content-Disposition', 'attachment; filename=catvote-users.json');
  res.json(safeUsers);
});

// Bulk delete memes
app.post("/api/admin/memes/bulk-delete", adminAuth, (req, res) => {
  const { memeIds } = req.body;
  const memesData = readJSON(MEMES_FILE);
  const usersData = readJSON(USERS_FILE);

  if (!memesData || !usersData) {
    return res.status(500).json({ error: "Server error" });
  }

  memeIds.forEach(memeId => {
    const memeIndex = memesData.memes.findIndex((m) => m.id === memeId);
    if (memeIndex !== -1) {
      memesData.memes.splice(memeIndex, 1);
      // Remove from users' voted lists
      usersData.users.forEach((user) => {
        if (user.votedMemes.includes(memeId)) {
          user.votedMemes = user.votedMemes.filter((id) => id !== memeId);
          user.votesUsed--;
        }
      });
    }
  });

  writeJSON(MEMES_FILE, memesData);
  writeJSON(USERS_FILE, usersData);
  log.admin(`Bulk deleted ${memeIds.length} memes`);

  res.json({ success: true, deleted: memeIds.length });
});

// Bulk reset user votes
app.post("/api/admin/users/bulk-reset-votes", adminAuth, (req, res) => {
  const { userIds } = req.body;
  const usersData = readJSON(USERS_FILE);
  const memesData = readJSON(MEMES_FILE);

  if (!usersData || !memesData) {
    return res.status(500).json({ error: "Server error" });
  }

  userIds.forEach(userId => {
    const user = usersData.users.find((u) => u.id === userId);
    if (user) {
      user.votedMemes.forEach((memeId) => {
        const meme = memesData.memes.find((m) => m.id === memeId);
        if (meme && meme.votes > 0) meme.votes--;
      });
      user.votesUsed = 0;
      user.votedMemes = [];
    }
  });

  writeJSON(USERS_FILE, usersData);
  writeJSON(MEMES_FILE, memesData);
  log.admin(`Bulk reset votes for ${userIds.length} users`);

  res.json({ success: true, reset: userIds.length });
});

// ==================== CLEAN URL ROUTES ====================

// Serve HTML pages without .html extension
app.get("/admin", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "admin.html"));
});

app.get("/games/tictactoe", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "games", "tictactoe.html"));
});

app.get("/games/snake", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "games", "snake.html"));
});

app.get("/profile", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "profile.html"));
});

app.get("/games/memory", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "games", "memory.html"));
});

app.get("/games", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "games", "index.html"));
});

app.get("/games/whack", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "games", "whack.html"));
});

app.get("/games/quiz", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "games", "quiz.html"));
});

app.get("/upload", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "upload.html"));
});

// ==================== UPLOAD API ROUTES ====================

// Get upload config status
app.get("/api/config/uploads", (req, res) => {
  const config = readJSON(CONFIG_FILE);
  res.json({ enabled: config?.uploadsEnabled ?? true });
});

// Submit a meme (user must be logged in)
app.post("/api/memes/submit", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Please login to submit memes" });
  }

  const config = readJSON(CONFIG_FILE);
  if (!config?.uploadsEnabled) {
    return res.status(403).json({ error: "Uploads are disabled" });
  }

  const { title, link } = req.body;
  if (!title || !link) {
    return res.status(400).json({ error: "Title and link required" });
  }

  const memesData = readJSON(MEMES_FILE);
  if (!memesData) {
    return res.status(500).json({ error: "Server error" });
  }

  // Initialize pending array if not exists
  if (!memesData.pending) {
    memesData.pending = [];
  }
  if (!memesData.pendingNextId) {
    memesData.pendingNextId = 1;
  }

  const pendingMeme = {
    id: memesData.pendingNextId++,
    title,
    link,
    submittedBy: req.session.username,
    submittedAt: new Date().toISOString()
  };

  memesData.pending.push(pendingMeme);
  writeJSON(MEMES_FILE, memesData);
  log.meme(`New meme submitted by ${req.session.username}: ${title}`);

  res.json({ success: true, message: "Meme submitted for review" });
});

// Admin: Toggle uploads enabled
app.post("/api/admin/uploads/toggle", adminAuth, (req, res) => {
  const config = readJSON(CONFIG_FILE);
  config.uploadsEnabled = !config.uploadsEnabled;
  writeJSON(CONFIG_FILE, config);
  log.admin(`Uploads ${config.uploadsEnabled ? 'enabled' : 'disabled'}`);
  res.json({ success: true, enabled: config.uploadsEnabled });
});

// Admin: Get pending memes
app.get("/api/admin/memes/pending", adminAuth, (req, res) => {
  const memesData = readJSON(MEMES_FILE);
  res.json({ pending: memesData?.pending || [] });
});

// Admin: Approve pending meme
app.post("/api/admin/memes/pending/:id/approve", adminAuth, (req, res) => {
  const pendingId = parseInt(req.params.id);
  const memesData = readJSON(MEMES_FILE);
  
  if (!memesData?.pending) {
    return res.status(404).json({ error: "No pending memes" });
  }

  const pendingIndex = memesData.pending.findIndex(m => m.id === pendingId);
  if (pendingIndex === -1) {
    return res.status(404).json({ error: "Pending meme not found" });
  }

  const pending = memesData.pending[pendingIndex];
  
  // Add to main memes list
  const newMeme = {
    id: memesData.nextId++,
    title: pending.title,
    by: pending.submittedBy,
    link: pending.link,
    votes: 0
  };
  
  memesData.memes.push(newMeme);
  memesData.pending.splice(pendingIndex, 1);
  writeJSON(MEMES_FILE, memesData);
  log.admin(`Approved meme: ${pending.title} by ${pending.submittedBy}`);

  res.json({ success: true, meme: newMeme });
});

// Admin: Reject pending meme
app.post("/api/admin/memes/pending/:id/reject", adminAuth, (req, res) => {
  const pendingId = parseInt(req.params.id);
  const memesData = readJSON(MEMES_FILE);
  
  if (!memesData?.pending) {
    return res.status(404).json({ error: "No pending memes" });
  }

  const pendingIndex = memesData.pending.findIndex(m => m.id === pendingId);
  if (pendingIndex === -1) {
    return res.status(404).json({ error: "Pending meme not found" });
  }

  const pending = memesData.pending[pendingIndex];
  memesData.pending.splice(pendingIndex, 1);
  writeJSON(MEMES_FILE, memesData);
  log.admin(`Rejected meme: ${pending.title}`);

  res.json({ success: true });
});

// ==================== ANNOUNCEMENTS API ====================

// Get active announcements (public)
app.get("/api/announcements", (req, res) => {
  const config = readJSON(CONFIG_FILE);
  if (!config) {
    return res.status(500).json({ error: "Server error" });
  }

  const now = new Date();
  const today = now.toISOString().split('T')[0];

  // Filter active announcements based on date range
  const activeAnnouncements = (config.announcements || []).filter(a => {
    const start = a.startDate || '1970-01-01';
    const end = a.endDate || '2099-12-31';
    return today >= start && today <= end;
  });

  res.json({ announcements: activeAnnouncements });
});

// Admin: Get all announcements
app.get("/api/admin/announcements", adminAuth, (req, res) => {
  const config = readJSON(CONFIG_FILE);
  if (!config) {
    return res.status(500).json({ error: "Server error" });
  }

  res.json({ announcements: config.announcements || [] });
});

// Admin: Add announcement
app.post("/api/admin/announcements", adminAuth, (req, res) => {
  const { message, type, startDate, endDate } = req.body;

  if (!message) {
    return res.status(400).json({ error: "Message is required" });
  }

  const config = readJSON(CONFIG_FILE);
  if (!config) {
    return res.status(500).json({ error: "Server error" });
  }

  // Initialize announcements array if needed
  if (!config.announcements) {
    config.announcements = [];
  }
  if (!config.announcementNextId) {
    config.announcementNextId = 1;
  }

  const newAnnouncement = {
    id: config.announcementNextId++,
    message,
    type: type || 'info',
    startDate: startDate || null,
    endDate: endDate || null,
    createdAt: new Date().toISOString()
  };

  config.announcements.push(newAnnouncement);
  writeJSON(CONFIG_FILE, config);
  log.admin(`New announcement posted: ${message.substring(0, 30)}...`);

  res.json({ success: true, announcement: newAnnouncement });
});

// Admin: Delete announcement
app.delete("/api/admin/announcements/:id", adminAuth, (req, res) => {
  const announcementId = parseInt(req.params.id);

  const config = readJSON(CONFIG_FILE);
  if (!config) {
    return res.status(500).json({ error: "Server error" });
  }

  const index = (config.announcements || []).findIndex(a => a.id === announcementId);
  if (index === -1) {
    return res.status(404).json({ error: "Announcement not found" });
  }

  config.announcements.splice(index, 1);
  writeJSON(CONFIG_FILE, config);
  log.admin(`Announcement deleted (ID: ${announcementId})`);

  res.json({ success: true });
});

// ==================== BANS MANAGEMENT API ====================

const BANS_FILE = path.join(__dirname, "data", "bans.json");
const LOGS_FILE = path.join(__dirname, "data", "logs.json");

// Helper to add activity log
function addLog(action, details) {
  try {
    let logs = [];
    const existing = readJSON(LOGS_FILE);
    
    // Handle both array format and { logs: [] } format
    if (Array.isArray(existing)) {
      logs = existing;
    } else if (existing && existing.logs) {
      logs = existing.logs;
    }
    
    logs.unshift({
      id: Date.now(),
      action,
      details,
      timestamp: new Date().toISOString(),
      username: 'Admin'
    });
    
    // Keep only last 100 logs
    if (logs.length > 100) {
      logs = logs.slice(0, 100);
    }
    
    writeJSON(LOGS_FILE, logs);
  } catch (error) {
    console.error('Failed to add log:', error);
  }
}


// Get all bans
app.get("/api/admin/bans", adminAuth, (req, res) => {
  const bansData = readJSON(BANS_FILE);
  if (!bansData) {
    return res.json({ users: [], ips: [] });
  }
  res.json({ users: bansData.users || [], ips: bansData.ips || [] });
});

// Ban a user
app.post("/api/admin/bans/user", adminAuth, (req, res) => {
  const { username, duration, reason } = req.body;

  if (!username) {
    return res.status(400).json({ error: "Username is required" });
  }

  const bansData = readJSON(BANS_FILE) || { users: [], ips: [] };
  
  // Calculate expiration
  let expiresAt = null;
  if (duration !== 'permanent') {
    const days = parseInt(duration) || 1;
    expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  }

  // Check if already banned
  const existingIndex = bansData.users.findIndex(b => b.username.toLowerCase() === username.toLowerCase());
  if (existingIndex !== -1) {
    bansData.users[existingIndex] = { username, reason: reason || 'No reason', expiresAt, bannedAt: new Date().toISOString() };
  } else {
    bansData.users.push({ username, reason: reason || 'No reason', expiresAt, bannedAt: new Date().toISOString() });
  }

  writeJSON(BANS_FILE, bansData);
  addLog('BAN_USER', `Banned user: ${username} - ${reason || 'No reason'}`);
  log.admin(`Banned user: ${username}`);

  res.json({ success: true });
});

// Ban an IP
app.post("/api/admin/bans/ip", adminAuth, (req, res) => {
  const { ip, duration, reason } = req.body;

  if (!ip) {
    return res.status(400).json({ error: "IP is required" });
  }

  const bansData = readJSON(BANS_FILE) || { users: [], ips: [] };
  
  // Calculate expiration
  let expiresAt = null;
  if (duration !== 'permanent') {
    const days = parseInt(duration) || 1;
    expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  }

  // Check if already banned
  const existingIndex = bansData.ips.findIndex(b => b.ip === ip);
  if (existingIndex !== -1) {
    bansData.ips[existingIndex] = { ip, reason: reason || 'No reason', expiresAt, bannedAt: new Date().toISOString() };
  } else {
    bansData.ips.push({ ip, reason: reason || 'No reason', expiresAt, bannedAt: new Date().toISOString() });
  }

  writeJSON(BANS_FILE, bansData);
  addLog('BAN_IP', `Banned IP: ${ip} - ${reason || 'No reason'}`);
  log.admin(`Banned IP: ${ip}`);

  res.json({ success: true });
});

// Unban a user
app.delete("/api/admin/bans/user/:username", adminAuth, (req, res) => {
  const username = decodeURIComponent(req.params.username);
  const bansData = readJSON(BANS_FILE);

  if (!bansData) {
    return res.status(500).json({ error: "Server error" });
  }

  const index = bansData.users.findIndex(b => b.username.toLowerCase() === username.toLowerCase());
  if (index === -1) {
    return res.status(404).json({ error: "Ban not found" });
  }

  bansData.users.splice(index, 1);
  writeJSON(BANS_FILE, bansData);
  addLog('UNBAN_USER', `Unbanned user: ${username}`);
  log.admin(`Unbanned user: ${username}`);

  res.json({ success: true });
});

// Unban an IP
app.delete("/api/admin/bans/ip/:ip", adminAuth, (req, res) => {
  const ip = decodeURIComponent(req.params.ip);
  const bansData = readJSON(BANS_FILE);

  if (!bansData) {
    return res.status(500).json({ error: "Server error" });
  }

  const index = bansData.ips.findIndex(b => b.ip === ip);
  if (index === -1) {
    return res.status(404).json({ error: "Ban not found" });
  }

  bansData.ips.splice(index, 1);
  writeJSON(BANS_FILE, bansData);
  addLog('UNBAN_IP', `Unbanned IP: ${ip}`);
  log.admin(`Unbanned IP: ${ip}`);

  res.json({ success: true });
});

// ==================== ACTIVITY LOGS API ====================

// Get logs
app.get("/api/admin/logs", adminAuth, (req, res) => {
  const limit = parseInt(req.query.limit) || 50;
  const existing = readJSON(LOGS_FILE);
  
  // Handle both array format and { logs: [] } format
  let logs = [];
  if (Array.isArray(existing)) {
    logs = existing;
  } else if (existing && existing.logs) {
    logs = existing.logs;
  }
  
  res.json({ logs: logs.slice(0, limit) });
});

// Clear logs
app.delete("/api/admin/logs", adminAuth, (req, res) => {
  writeJSON(LOGS_FILE, []);
  log.admin("Activity logs cleared");
  res.json({ success: true });
});


// ==================== MAINTENANCE MODE API ====================

// Get maintenance status
app.get("/api/admin/maintenance", adminAuth, (req, res) => {
  const config = readJSON(CONFIG_FILE);
  res.json({
    maintenanceMode: config?.maintenanceMode || false,
    maintenanceMessage: config?.maintenanceMessage || ''
  });
});

// Set maintenance mode
app.post("/api/admin/maintenance", adminAuth, (req, res) => {
  const { enabled, message } = req.body;
  const config = readJSON(CONFIG_FILE);

  if (!config) {
    return res.status(500).json({ error: "Server error" });
  }

  config.maintenanceMode = enabled;
  config.maintenanceMessage = message || '';
  writeJSON(CONFIG_FILE, config);
  addLog('MAINTENANCE', `Maintenance mode ${enabled ? 'enabled' : 'disabled'}`);
  log.admin(`Maintenance mode ${enabled ? 'enabled' : 'disabled'}`);

  res.json({ success: true });
});

// ==================== BACKUP & RESTORE API ====================

// Download backup
app.get("/api/admin/backup", adminAuth, (req, res) => {
  const backup = {
    timestamp: new Date().toISOString(),
    users: readJSON(USERS_FILE),
    memes: readJSON(MEMES_FILE),
    config: readJSON(CONFIG_FILE),
    bans: readJSON(BANS_FILE),
    logs: readJSON(LOGS_FILE)
  };

  res.setHeader('Content-Disposition', `attachment; filename=catvote-backup-${new Date().toISOString().split('T')[0]}.json`);
  res.json(backup);
});

// Restore backup
app.post("/api/admin/restore", adminAuth, (req, res) => {
  const { backup } = req.body;

  if (!backup || !backup.users || !backup.memes) {
    return res.status(400).json({ error: "Invalid backup file" });
  }

  try {
    if (backup.users) writeJSON(USERS_FILE, backup.users);
    if (backup.memes) writeJSON(MEMES_FILE, backup.memes);
    if (backup.config) writeJSON(CONFIG_FILE, backup.config);
    if (backup.bans) writeJSON(BANS_FILE, backup.bans);
    if (backup.logs) writeJSON(LOGS_FILE, backup.logs);

    addLog('RESTORE', `Backup restored from ${backup.timestamp || 'unknown date'}`);
    log.admin("Backup restored successfully");

    res.json({ success: true });
  } catch (error) {
    log.error("Failed to restore backup: " + error.message);
    res.status(500).json({ error: "Failed to restore backup" });
  }
});

// ==================== GAME SCORES API ====================


// Get snake leaderboard
app.get("/api/scores/snake/leaderboard", (req, res) => {
  const usersData = readJSON(USERS_FILE);
  if (!usersData) {
    return res.status(500).json({ error: "Server error" });
  }
  
  const leaderboard = usersData.users
    .filter(u => u.snakeHighScore > 0)
    .sort((a, b) => b.snakeHighScore - a.snakeHighScore)
    .slice(0, 10)
    .map(u => ({ username: u.username, score: u.snakeHighScore }));
  
  res.json({ leaderboard });
});

// Save snake score
app.post("/api/scores/snake", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Login required" });
  }
  
  const { score } = req.body;
  const usersData = readJSON(USERS_FILE);
  const user = usersData.users.find(u => u.id === req.session.userId);
  
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }
  
  if (score > (user.snakeHighScore || 0)) {
    user.snakeHighScore = score;
    writeJSON(USERS_FILE, usersData);
    log.info(`New snake high score: ${user.username} - ${score}`);
  }
  
  res.json({ success: true, highScore: user.snakeHighScore });
});

// Get memory leaderboard
app.get("/api/scores/memory/leaderboard", (req, res) => {
  const usersData = readJSON(USERS_FILE);
  if (!usersData) {
    return res.status(500).json({ error: "Server error" });
  }
  
  const leaderboard = usersData.users
    .filter(u => u.memoryBestTime > 0)
    .sort((a, b) => a.memoryBestTime - b.memoryBestTime) // Lower time is better
    .slice(0, 10)
    .map(u => ({ username: u.username, score: u.memoryBestTime }));
  
  res.json({ leaderboard });
});

// Save memory score
app.post("/api/scores/memory", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Login required" });
  }
  
  const { time } = req.body;
  const usersData = readJSON(USERS_FILE);
  const user = usersData.users.find(u => u.id === req.session.userId);
  
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }
  
  // Initialize if not exists
  if (!user.memoryBestTime) user.memoryBestTime = 0;
  
  // Lower time is better, or if no previous score
  if (user.memoryBestTime === 0 || time < user.memoryBestTime) {
    user.memoryBestTime = time;
    writeJSON(USERS_FILE, usersData);
    log.info(`New memory best time: ${user.username} - ${time}s`);
  }
  
  res.json({ success: true, bestTime: user.memoryBestTime });
});

// Get whack-a-cat leaderboard
app.get("/api/scores/whack/leaderboard", (req, res) => {
  const usersData = readJSON(USERS_FILE);
  if (!usersData) {
    return res.status(500).json({ error: "Server error" });
  }
  
  const leaderboard = usersData.users
    .filter(u => u.whackHighScore > 0)
    .sort((a, b) => b.whackHighScore - a.whackHighScore)
    .slice(0, 10)
    .map(u => ({ username: u.username, score: u.whackHighScore }));
  
  res.json({ leaderboard });
});

// Save whack score
app.post("/api/scores/whack", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Login required" });
  }
  
  const { score } = req.body;
  const usersData = readJSON(USERS_FILE);
  const user = usersData.users.find(u => u.id === req.session.userId);
  
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }
  
  if (score > (user.whackHighScore || 0)) {
    user.whackHighScore = score;
    writeJSON(USERS_FILE, usersData);
    log.info(`New whack high score: ${user.username} - ${score}`);
  }
  
  res.json({ success: true, highScore: user.whackHighScore });
});

// Get quiz leaderboard
app.get("/api/scores/quiz/leaderboard", (req, res) => {
  const usersData = readJSON(USERS_FILE);
  if (!usersData) {
    return res.status(500).json({ error: "Server error" });
  }
  
  const leaderboard = usersData.users
    .filter(u => u.quizHighScore > 0)
    .sort((a, b) => b.quizHighScore - a.quizHighScore)
    .slice(0, 10)
    .map(u => ({ username: u.username, score: u.quizHighScore }));
  
  res.json({ leaderboard });
});

// Save quiz score
app.post("/api/scores/quiz", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Login required" });
  }
  
  const { score } = req.body;
  const usersData = readJSON(USERS_FILE);
  const user = usersData.users.find(u => u.id === req.session.userId);
  
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }
  
  if (score > (user.quizHighScore || 0)) {
    user.quizHighScore = score;
    writeJSON(USERS_FILE, usersData);
    log.info(`New quiz high score: ${user.username} - ${score}`);
  }
  
  res.json({ success: true, highScore: user.quizHighScore });
});

// Get racing leaderboard
app.get("/api/scores/racing/leaderboard", (req, res) => {
  const usersData = readJSON(USERS_FILE);
  if (!usersData) {
    return res.status(500).json({ error: "Server error" });
  }
  
  const leaderboard = usersData.users
    .filter(u => u.racingWins > 0)
    .sort((a, b) => b.racingWins - a.racingWins)
    .slice(0, 10)
    .map(u => ({ username: u.username, score: u.racingWins }));
  
  res.json({ leaderboard });
});

// Save racing score/win
app.post("/api/scores/racing", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Login required" });
  }
  
  const { won } = req.body;
  const usersData = readJSON(USERS_FILE);
  const user = usersData.users.find(u => u.id === req.session.userId);
  
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }
  
  // Initialize racing stats if not present
  if (!user.racingWins) user.racingWins = 0;
  if (!user.racingRaces) user.racingRaces = 0;
  
  user.racingRaces++;
  if (won) {
    user.racingWins++;
  }
  
  writeJSON(USERS_FILE, usersData);
  log.info(`Racing: ${user.username} - ${won ? 'WIN' : 'LOSS'} (Total: ${user.racingWins} wins)`);
  
  res.json({ success: true, wins: user.racingWins, races: user.racingRaces });
});

// Admin: Edit user game scores
app.put("/api/admin/users/:userId/scores", adminAuth, (req, res) => {
  const userId = parseInt(req.params.userId);
  const { snakeHighScore, tictactoeWins, memoryBestTime, whackHighScore, quizHighScore } = req.body;
  
  const usersData = readJSON(USERS_FILE);
  if (!usersData) {
    return res.status(500).json({ error: "Server error" });
  }
  
  const user = usersData.users.find(u => u.id === userId);
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }
  
  // Update scores if provided
  if (snakeHighScore !== undefined) user.snakeHighScore = parseInt(snakeHighScore);
  if (tictactoeWins !== undefined) user.tictactoeWins = parseInt(tictactoeWins);
  if (memoryBestTime !== undefined) user.memoryBestTime = parseInt(memoryBestTime);
  if (whackHighScore !== undefined) user.whackHighScore = parseInt(whackHighScore);
  if (quizHighScore !== undefined) user.quizHighScore = parseInt(quizHighScore);
  
  writeJSON(USERS_FILE, usersData);
  log.admin(`Updated scores for user: ${user.username}`);
  
  res.json({ success: true, user: {
    id: user.id,
    username: user.username,
    snakeHighScore: user.snakeHighScore || 0,
    tictactoeWins: user.tictactoeWins || 0,
    memoryBestTime: user.memoryBestTime || 0,
    whackHighScore: user.whackHighScore || 0,
    quizHighScore: user.quizHighScore || 0
  }});
});

// ==================== DAILY CHALLENGES ====================

// Challenge definitions - rotates by day of week
const DAILY_CHALLENGES = {
  0: { // Sunday
    id: 'weekend_warrior',
    name: 'Weekend Warrior',
    description: 'Play any 3 different games today',
    emoji: '🏆',
    target: 3,
    type: 'multi_game',
    games: ['snake', 'memory', 'whack', 'quiz', 'tictactoe'],
    bonusPoints: 50
  },
  1: { // Monday
    id: 'snake_master',
    name: 'Snake Master',
    description: 'Score 50+ points in Snake',
    emoji: '🐍',
    target: 50,
    type: 'score',
    game: 'snake',
    bonusPoints: 30
  },
  2: { // Tuesday
    id: 'memory_pro',
    name: 'Memory Pro',
    description: 'Complete Memory Match in under 60 seconds',
    emoji: '🧠',
    target: 60,
    type: 'time_under',
    game: 'memory',
    bonusPoints: 35
  },
  3: { // Wednesday
    id: 'quiz_genius',
    name: 'Quiz Genius',
    description: 'Get a perfect 10/10 in Cat Quiz',
    emoji: '❓',
    target: 10,
    type: 'score',
    game: 'quiz',
    bonusPoints: 40
  },
  4: { // Thursday
    id: 'whack_champion',
    name: 'Whack Champion',
    description: 'Score 40+ in Whack-a-Cat (EXTREME!)',
    emoji: '🔨',
    target: 40,
    type: 'score',
    game: 'whack',
    bonusPoints: 45
  },
  5: { // Friday
    id: 'vote_spree',
    name: 'Vote Spree',
    description: 'Vote for 5 different memes',
    emoji: '⭐',
    target: 5,
    type: 'votes',
    bonusPoints: 25
  },
  6: { // Saturday
    id: 'snake_marathon',
    name: 'Snake Marathon',
    description: 'Score 100+ points in Snake',
    emoji: '🏃',
    target: 100,
    type: 'score',
    game: 'snake',
    bonusPoints: 60
  }
};

// Get today's challenge
function getTodayChallenge() {
  const today = new Date();
  const dayOfWeek = today.getDay();
  const dateKey = today.toISOString().split('T')[0]; // YYYY-MM-DD
  return { ...DAILY_CHALLENGES[dayOfWeek], date: dateKey };
}

// GET - Get today's daily challenge
app.get('/api/daily-challenge', (req, res) => {
  const challenge = getTodayChallenge();
  const userId = req.session?.userId;
  
  let progress = 0;
  let completed = false;
  
  if (userId) {
    const usersData = readJSON(USERS_FILE);
    const user = usersData?.users.find(u => u.id === userId);
    
    if (user) {
      // Check if already completed today
      if (user.dailyChallenges && user.dailyChallenges[challenge.date]) {
        completed = true;
        progress = challenge.target;
      } else {
        // Calculate current progress based on challenge type
        switch (challenge.type) {
          case 'score':
            if (challenge.game === 'snake') progress = user.snakeHighScore || 0;
            else if (challenge.game === 'whack') progress = user.whackHighScore || 0;
            else if (challenge.game === 'quiz') progress = user.quizHighScore || 0;
            break;
          case 'time_under':
            if (challenge.game === 'memory' && user.memoryBestTime) {
              progress = user.memoryBestTime <= challenge.target ? challenge.target : 0;
            }
            break;
          case 'votes':
            progress = user.votedMemes?.length || 0;
            break;
          case 'multi_game':
            // Count unique games played today (simplified - just check if they have scores)
            let gamesPlayed = 0;
            if (user.snakeHighScore > 0) gamesPlayed++;
            if (user.memoryBestTime > 0) gamesPlayed++;
            if (user.whackHighScore > 0) gamesPlayed++;
            if (user.quizHighScore > 0) gamesPlayed++;
            if (user.tictactoeWins > 0) gamesPlayed++;
            progress = gamesPlayed;
            break;
        }
      }
    }
  }
  
  res.json({
    challenge: {
      ...challenge,
      progress: Math.min(progress, challenge.target),
      completed
    }
  });
});

// POST - Complete daily challenge and claim bonus
app.post('/api/daily-challenge/complete', (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Login required' });
  }
  
  const challenge = getTodayChallenge();
  const usersData = readJSON(USERS_FILE);
  const user = usersData.users.find(u => u.id === req.session.userId);
  
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }
  
  // Initialize dailyChallenges if needed
  if (!user.dailyChallenges) {
    user.dailyChallenges = {};
  }
  
  // Check if already claimed
  if (user.dailyChallenges[challenge.date]) {
    return res.json({ success: false, error: 'Already claimed today' });
  }
  
  // Verify completion based on challenge type
  let isComplete = false;
  switch (challenge.type) {
    case 'score':
      if (challenge.game === 'snake') isComplete = (user.snakeHighScore || 0) >= challenge.target;
      else if (challenge.game === 'whack') isComplete = (user.whackHighScore || 0) >= challenge.target;
      else if (challenge.game === 'quiz') isComplete = (user.quizHighScore || 0) >= challenge.target;
      break;
    case 'time_under':
      if (challenge.game === 'memory') isComplete = user.memoryBestTime && user.memoryBestTime <= challenge.target;
      break;
    case 'votes':
      isComplete = (user.votedMemes?.length || 0) >= challenge.target;
      break;
    case 'multi_game':
      let gamesPlayed = 0;
      if (user.snakeHighScore > 0) gamesPlayed++;
      if (user.memoryBestTime > 0) gamesPlayed++;
      if (user.whackHighScore > 0) gamesPlayed++;
      if (user.quizHighScore > 0) gamesPlayed++;
      if (user.tictactoeWins > 0) gamesPlayed++;
      isComplete = gamesPlayed >= challenge.target;
      break;
  }
  
  if (!isComplete) {
    return res.json({ success: false, error: 'Challenge not completed yet' });
  }
  
  // Mark as claimed and add bonus points
  user.dailyChallenges[challenge.date] = {
    challengeId: challenge.id,
    completedAt: new Date().toISOString(),
    bonusEarned: challenge.bonusPoints
  };
  
  // Add bonus to a total bonus points field
  user.bonusPoints = (user.bonusPoints || 0) + challenge.bonusPoints;
  
  writeJSON(USERS_FILE, usersData);
  
  log.game(`${user.username} completed daily challenge "${challenge.name}" (+${challenge.bonusPoints} bonus)`);
  
  res.json({ 
    success: true, 
    bonusEarned: challenge.bonusPoints,
    totalBonus: user.bonusPoints,
    message: `🎉 Challenge complete! +${challenge.bonusPoints} bonus points!`
  });
});

// ==================== CLEAN URL ROUTES FOR GAMES ====================

// Serve game pages without .html extension
app.get('/games/:game', (req, res, next) => {
  const gameName = req.params.game;
  const gamePath = path.join(__dirname, 'public', 'games', `${gameName}.html`);
  
  // Check if the file exists
  if (fs.existsSync(gamePath)) {
    return res.sendFile(gamePath);
  }
  
  // If not found, pass to next handler (404)
  next();
});

// ==================== MULTIPLAYER TIC-TAC-TOE ====================


// Game state storage
const gameRooms = new Map();
const playerRooms = new Map(); // socket.id -> roomId

// Generate short room code
function generateRoomCode() {
  return Math.random().toString(36).substring(2, 6).toUpperCase();
}

// Get public rooms for lobby
function getPublicRooms() {
  const rooms = [];
  gameRooms.forEach((room, id) => {
    if (!room.isPrivate && !room.isFull && !room.gameStarted) {
      rooms.push({
        id,
        name: room.name,
        host: room.host,
        isPrivate: room.isPrivate,
        code: room.code
      });
    }
  });
  return rooms;
}

// Serve multiplayer page
app.get('/games/tictactoe-mp', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'games', 'tictactoe-mp.html'));
});

// Socket.IO connection handling
io.on('connection', (socket) => {
  const session = socket.request.session;
  const username = session?.userId ? (() => {
    const usersData = readJSON(USERS_FILE);
    const user = usersData?.users.find(u => u.id === session.userId);
    return user?.username || 'Guest';
  })() : 'Guest_' + Math.floor(Math.random() * 1000);
  
  log.game(`${username} connected to multiplayer (${socket.id})`);
  
  // Get available rooms
  socket.on('getRooms', () => {
    socket.emit('roomsList', getPublicRooms());
  });
  
  // Create a room
  socket.on('createRoom', ({ name, password, isPrivate }) => {
    const roomId = `room_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    const roomCode = generateRoomCode();
    
    const room = {
      name: name || `${username}'s Room`,
      host: username,
      hostSocket: socket,
      password: password || null,
      isPrivate: isPrivate || false,
      code: roomCode,
      isFull: false,
      gameStarted: false,
      board: Array(9).fill(null),
      players: {
        X: { socket: socket, username: username }
      },
      currentTurn: 'X',
      winner: null,
      gameOver: false
    };
    
    gameRooms.set(roomId, room);
    playerRooms.set(socket.id, roomId);
    socket.join(roomId);
    
    socket.emit('roomCreated', { roomId, roomCode });
    
    // Broadcast updated room list to all clients
    io.emit('roomsList', getPublicRooms());
    
    log.game(`${username} created room "${room.name}" (${isPrivate ? 'Private' : 'Public'})`);
  });
  
  // Join a room
  socket.on('joinRoom', ({ roomId, password }) => {
    const room = gameRooms.get(roomId);
    
    if (!room) {
      socket.emit('joinError', { message: 'Room not found' });
      return;
    }
    
    if (room.isFull) {
      socket.emit('joinError', { message: 'Room is full' });
      return;
    }
    
    if (room.isPrivate && room.password !== password) {
      socket.emit('joinError', { message: 'Incorrect password' });
      return;
    }
    
    // Add player O
    room.players.O = { socket: socket, username: username };
    room.isFull = true;
    room.gameStarted = true;
    
    playerRooms.set(socket.id, roomId);
    socket.join(roomId);
    
    // Notify both players
    room.players.X.socket.emit('gameStart', {
      roomId,
      symbol: 'X',
      opponentName: username,
      yourTurn: true
    });
    
    socket.emit('gameStart', {
      roomId,
      symbol: 'O',
      opponentName: room.host,
      yourTurn: false
    });
    
    // Update room list
    io.emit('roomsList', getPublicRooms());
    
    log.game(`${username} joined ${room.host}'s room - Game starting!`);
  });
  
  // Leave room (before game starts or after)
  socket.on('leaveRoom', () => {
    const roomId = playerRooms.get(socket.id);
    if (!roomId) return;
    
    const room = gameRooms.get(roomId);
    if (room) {
      socket.to(roomId).emit('opponentDisconnected', { message: `${username} left the game` });
      
      // Clean up room
      gameRooms.delete(roomId);
    }
    
    socket.leave(roomId);
    playerRooms.delete(socket.id);
    
    // Update room list
    io.emit('roomsList', getPublicRooms());
  });
  
  // Handle move
  socket.on('makeMove', ({ cellIndex }) => {
    const roomId = playerRooms.get(socket.id);
    if (!roomId) return;
    
    const game = gameRooms.get(roomId);
    if (!game || game.gameOver || !game.gameStarted) return;
    
    // Determine player symbol
    const symbol = game.players.X.socket.id === socket.id ? 'X' : 'O';
    
    // Check if it's their turn
    if (game.currentTurn !== symbol) {
      socket.emit('error', { message: 'Not your turn!' });
      return;
    }
    
    // Check if cell is empty
    if (game.board[cellIndex] !== null) {
      socket.emit('error', { message: 'Cell already taken!' });
      return;
    }
    
    // Make the move
    game.board[cellIndex] = symbol;
    game.currentTurn = symbol === 'X' ? 'O' : 'X';
    
    // Check for winner
    const winPatterns = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
      [0, 3, 6], [1, 4, 7], [2, 5, 8], // cols
      [0, 4, 8], [2, 4, 6]              // diagonals
    ];
    
    for (const pattern of winPatterns) {
      const [a, b, c] = pattern;
      if (game.board[a] && game.board[a] === game.board[b] && game.board[a] === game.board[c]) {
        game.winner = symbol;
        game.gameOver = true;
        game.winPattern = pattern;
        break;
      }
    }
    
    // Check for draw
    if (!game.winner && !game.board.includes(null)) {
      game.gameOver = true;
    }
    
    // Broadcast updated state
    io.to(roomId).emit('gameUpdate', {
      board: game.board,
      currentTurn: game.currentTurn,
      winner: game.winner,
      gameOver: game.gameOver,
      winPattern: game.winPattern,
      lastMove: { cellIndex, symbol }
    });
    
    if (game.gameOver) {
      const winnerName = game.winner ? game.players[game.winner].username : null;
      log.game(`Game ended: ${winnerName ? winnerName + ' wins!' : 'Draw!'} (Room: ${roomId})`);
    }
  });
  
  // Handle chat
  socket.on('chat', ({ message }) => {
    const roomId = playerRooms.get(socket.id);
    if (!roomId) return;
    
    io.to(roomId).emit('chatMessage', {
      from: username,
      message: message.substring(0, 100)
    });
  });
  
  // Handle rematch request
  socket.on('requestRematch', () => {
    const roomId = playerRooms.get(socket.id);
    if (!roomId) return;
    
    const game = gameRooms.get(roomId);
    if (!game) return;
    
    socket.to(roomId).emit('rematchRequested', { from: username });
  });
  
  // Handle rematch accept
  socket.on('acceptRematch', () => {
    const roomId = playerRooms.get(socket.id);
    if (!roomId) return;
    
    const game = gameRooms.get(roomId);
    if (!game) return;
    
    // Reset game
    game.board = Array(9).fill(null);
    game.currentTurn = game.winner === 'X' ? 'O' : 'X';
    game.winner = null;
    game.gameOver = false;
    game.winPattern = null;
    
    io.to(roomId).emit('rematchStarted', {
      board: game.board,
      currentTurn: game.currentTurn
    });
    
    log.game(`Rematch started in room ${roomId}`);
  });
  
  // ==================== CAT RACING MULTIPLAYER ====================
  
  // Racing room storage
  const racingRooms = new Map();
  const racingPlayerRooms = new Map();
  
  function generateRoomCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }
  
  // Create racing room
  socket.on('racing:createRoom', ({ cat }) => {
    const roomCode = generateRoomCode();
    const roomId = `racing_${roomCode}`;
    
    const room = {
      code: roomCode,
      players: [{
        id: socket.id,
        username: username,
        cat: cat || 0,
        ready: false,
        position: 0
      }],
      state: 'waiting', // waiting, countdown, racing, finished
      countdown: 3
    };
    
    racingRooms.set(roomId, room);
    racingPlayerRooms.set(socket.id, roomId);
    socket.join(roomId);
    
    socket.emit('racing:roomCreated', { roomId, roomCode });
    log.game(`Racing room created: ${roomCode} by ${username}`);
  });
  
  // Join racing room
  socket.on('racing:joinRoom', ({ code, cat }) => {
    const roomId = `racing_${code.toUpperCase()}`;
    const room = racingRooms.get(roomId);
    
    if (!room) {
      socket.emit('racing:error', { message: 'Room not found!' });
      return;
    }
    
    if (room.players.length >= 4) {
      socket.emit('racing:error', { message: 'Room is full!' });
      return;
    }
    
    if (room.state !== 'waiting') {
      socket.emit('racing:error', { message: 'Race already in progress!' });
      return;
    }
    
    room.players.push({
      id: socket.id,
      username: username,
      cat: cat || 0,
      ready: false,
      position: 0
    });
    
    racingPlayerRooms.set(socket.id, roomId);
    socket.join(roomId);
    
    socket.emit('racing:roomCreated', { roomId, roomCode: code.toUpperCase() });
    io.to(roomId).emit('racing:playerJoined', { players: room.players });
    log.game(`${username} joined racing room: ${code}`);
  });
  
  // Player ready toggle
  socket.on('racing:ready', ({ ready }) => {
    const roomId = racingPlayerRooms.get(socket.id);
    if (!roomId) return;
    
    const room = racingRooms.get(roomId);
    if (!room) return;
    
    const player = room.players.find(p => p.id === socket.id);
    if (player) {
      player.ready = ready;
      io.to(roomId).emit('racing:playerJoined', { players: room.players });
      
      // Check if all players ready (minimum 2)
      if (room.players.length >= 2 && room.players.every(p => p.ready)) {
        startRacingCountdown(roomId);
      }
    }
  });
  
  function startRacingCountdown(roomId) {
    const room = racingRooms.get(roomId);
    if (!room) return;
    
    room.state = 'countdown';
    let count = 3;
    
    const interval = setInterval(() => {
      io.to(roomId).emit('racing:countdown', { count });
      count--;
      
      if (count < 0) {
        clearInterval(interval);
        startRace(roomId);
      }
    }, 1000);
  }
  
  function startRace(roomId) {
    const room = racingRooms.get(roomId);
    if (!room) return;
    
    room.state = 'racing';
    
    // Reset positions and assign speeds
    room.players.forEach(p => {
      p.position = 0;
      p.speed = 0.8 + Math.random() * 0.4; // Random speed factor
    });
    
    // Race update loop
    const raceInterval = setInterval(() => {
      let winner = null;
      
      room.players.forEach(p => {
        const speedVar = 0.5 + Math.random() * 1.0;
        p.position += p.speed * speedVar * 0.8;
        
        if (p.position >= 85) {
          p.position = 85;
          if (!winner) winner = p;
        }
      });
      
      io.to(roomId).emit('racing:update', { 
        positions: room.players.map(p => ({ id: p.id, position: p.position, cat: p.cat }))
      });
      
      if (winner) {
        clearInterval(raceInterval);
        room.state = 'finished';
        
        const results = room.players
          .sort((a, b) => b.position - a.position)
          .map(p => ({
            username: p.username,
            cat: p.cat,
            isMe: false // Client will set this
          }));
        
        io.to(roomId).emit('racing:finished', { results, winner: winner.username });
        log.game(`Racing: ${winner.username} won in room ${room.code}`);
      }
    }, 50);
    
    // Store interval to clear on disconnect
    room.raceInterval = raceInterval;
  }
  
  // Leave racing room
  socket.on('racing:leaveRoom', () => {
    const roomId = racingPlayerRooms.get(socket.id);
    if (!roomId) return;
    
    const room = racingRooms.get(roomId);
    if (room) {
      room.players = room.players.filter(p => p.id !== socket.id);
      
      if (room.players.length === 0) {
        if (room.raceInterval) clearInterval(room.raceInterval);
        racingRooms.delete(roomId);
      } else {
        io.to(roomId).emit('racing:playerJoined', { players: room.players });
      }
    }
    
    socket.leave(roomId);
    racingPlayerRooms.delete(socket.id);
  });
  
  // Handle disconnect

  socket.on('disconnect', () => {
    const roomId = playerRooms.get(socket.id);
    if (roomId) {
      const room = gameRooms.get(roomId);
      if (room) {
        socket.to(roomId).emit('opponentDisconnected', { message: `${username} disconnected` });
        gameRooms.delete(roomId);
      }
      playerRooms.delete(socket.id);
      io.emit('roomsList', getPublicRooms());
    }
    
    log.game(`${username} disconnected from multiplayer`);
  });
});

// ==================== QUIZ API ROUTES ====================

// Get all quiz questions (public)
app.get("/api/quiz/questions", (req, res) => {
  const quizData = readJSON(QUIZ_FILE);
  if (!quizData) {
    return res.status(500).json({ error: "Failed to load quiz data" });
  }
  res.json({ questions: quizData.questions });
});

// Add quiz question (admin only)
app.post("/api/admin/quiz", (req, res) => {
  if (!req.session.isAdmin) {
    return res.status(401).json({ error: "Admin access required" });
  }
  
  const { emoji, question, answers, correct } = req.body;
  
  if (!emoji || !question || !answers || answers.length !== 4 || correct === undefined) {
    return res.status(400).json({ error: "Invalid question format" });
  }
  
  const quizData = readJSON(QUIZ_FILE);
  if (!quizData) {
    return res.status(500).json({ error: "Failed to load quiz data" });
  }
  
  const newQuestion = {
    id: quizData.nextId++,
    emoji,
    question,
    answers,
    correct
  };
  
  quizData.questions.push(newQuestion);
  writeJSON(QUIZ_FILE, quizData);
  
  log.admin(`Added quiz question: ${question.substring(0, 30)}...`);
  res.json({ success: true, question: newQuestion });
});

// Update quiz question (admin only)
app.put("/api/admin/quiz/:id", (req, res) => {
  if (!req.session.isAdmin) {
    return res.status(401).json({ error: "Admin access required" });
  }
  
  const id = parseInt(req.params.id);
  const { emoji, question, answers, correct } = req.body;
  
  const quizData = readJSON(QUIZ_FILE);
  if (!quizData) {
    return res.status(500).json({ error: "Failed to load quiz data" });
  }
  
  const questionIndex = quizData.questions.findIndex(q => q.id === id);
  if (questionIndex === -1) {
    return res.status(404).json({ error: "Question not found" });
  }
  
  quizData.questions[questionIndex] = {
    id,
    emoji: emoji || quizData.questions[questionIndex].emoji,
    question: question || quizData.questions[questionIndex].question,
    answers: answers || quizData.questions[questionIndex].answers,
    correct: correct !== undefined ? correct : quizData.questions[questionIndex].correct
  };
  
  writeJSON(QUIZ_FILE, quizData);
  
  log.admin(`Updated quiz question ID ${id}`);
  res.json({ success: true, question: quizData.questions[questionIndex] });
});

// Delete quiz question (admin only)
app.delete("/api/admin/quiz/:id", (req, res) => {
  if (!req.session.isAdmin) {
    return res.status(401).json({ error: "Admin access required" });
  }
  
  const id = parseInt(req.params.id);
  
  const quizData = readJSON(QUIZ_FILE);
  if (!quizData) {
    return res.status(500).json({ error: "Failed to load quiz data" });
  }
  
  const questionIndex = quizData.questions.findIndex(q => q.id === id);
  if (questionIndex === -1) {
    return res.status(404).json({ error: "Question not found" });
  }
  
  const deletedQuestion = quizData.questions.splice(questionIndex, 1)[0];
  writeJSON(QUIZ_FILE, quizData);
  
  log.admin(`Deleted quiz question ID ${id}`);
  res.json({ success: true, deleted: deletedQuestion });
});

// Start server - listen on all interfaces for local network access
const HOST = process.env.HOST || '0.0.0.0';
const localIP = getLocalIP();
const configData = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'config.json'), 'utf-8'));
const startTime = new Date().toLocaleString('en-US', { 
  weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
});

server.listen(PORT, HOST, () => {
  console.clear();
  console.log(`
\x1b[38;5;213m  ╔════════════════════════════════════════════════════════════════╗\x1b[0m
\x1b[38;5;177m  ║\x1b[0m  \x1b[1m\x1b[38;5;213m🐱 CATVOTE SERVER\x1b[0m                       \x1b[38;5;39mv1.6\x1b[0m  \x1b[1m\x1b[38;5;46m● LIVE\x1b[0m    \x1b[38;5;177m║\x1b[0m
\x1b[38;5;141m  ╠════════════════════════════════════════════════════════════════╣\x1b[0m
\x1b[38;5;105m  ║\x1b[0m  \x1b[38;5;51m🌐\x1b[0m Local: \x1b[38;5;87mhttp://localhost\x1b[0m                                   \x1b[38;5;105m║\x1b[0m
\x1b[38;5;69m  ║\x1b[0m  \x1b[38;5;51m🌍\x1b[0m Network: \x1b[1m\x1b[38;5;123mhttp://${localIP}\x1b[0m                                 \x1b[38;5;69m║\x1b[0m
\x1b[38;5;33m  ║\x1b[0m  \x1b[38;5;220m🔐\x1b[0m Admin: \x1b[1m\x1b[38;5;226m${configData.adminPassword}\x1b[0m  \x1b[38;5;240m→\x1b[0m \x1b[38;5;214m/admin\x1b[0m                           \x1b[38;5;33m║\x1b[0m
\x1b[38;5;39m  ╠════════════════════════════════════════════════════════════════╣\x1b[0m
\x1b[38;5;51m  ║\x1b[0m  \x1b[38;5;46m✓\x1b[0m API  \x1b[38;5;46m✓\x1b[0m Auth  \x1b[38;5;46m✓\x1b[0m Voting  \x1b[38;5;46m✓\x1b[0m Games(5)  \x1b[38;5;46m✓\x1b[0m Admin  \x1b[38;5;46m✓\x1b[0m Upload   \x1b[38;5;51m║\x1b[0m
\x1b[38;5;105m  ╠════════════════════════════════════════════════════════════════╣\x1b[0m
\x1b[38;5;69m  ║\x1b[0m  \x1b[38;5;255m📦 GitHub\x1b[0m    \x1b[38;5;75mgithub.com/kriish_is_here\x1b[0m                       \x1b[38;5;69m║\x1b[0m
\x1b[38;5;196m  ║\x1b[0m  \x1b[38;5;196m📺 YouTube\x1b[0m   \x1b[38;5;196myoutube.com/@kriish_is_here\x1b[0m                     \x1b[38;5;196m║\x1b[0m
\x1b[38;5;201m  ║\x1b[0m  \x1b[38;5;201m📸 Instagram\x1b[0m \x1b[38;5;201minstagram.com/kriish_is_here\x1b[0m                    \x1b[38;5;201m║\x1b[0m
\x1b[38;5;75m  ║\x1b[0m  \x1b[38;5;75m💬 Discord\x1b[0m   \x1b[38;5;75mkriish_is_here\x1b[0m                                  \x1b[38;5;75m║\x1b[0m
\x1b[38;5;213m  ╚════════════════════════════════════════════════════════════════╝\x1b[0m
  \x1b[38;5;240m${startTime}\x1b[0m  \x1b[38;5;213m♥\x1b[0m \x1b[1m\x1b[38;5;213mMade by kriish_is_here\x1b[0m
`);
});


