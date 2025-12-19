# 🐱 CatVote - Cat Meme Voting Platform

A full-featured cat meme voting website with user authentication, games, leaderboards, and a powerful admin panel.

![Node.js](https://img.shields.io/badge/Node.js-18+-brightgreen)
![Express](https://img.shields.io/badge/Express-4.x-blue)
![License](https://img.shields.io/badge/License-MIT-yellow)

---

## ✨ Features

### 🏠 Main Page

- **Top 10 Carousel** - Rotating showcase of highest-voted memes
- **Meme Grid** - Browse and vote on all memes
- **Real-time Search** - Filter memes by title or creator
- **Vote System** - Like/unlike memes with personal vote limits
- **Dark Theme** - Beautiful cat-themed dark blue design with animations

### 👤 User System

- User registration & login
- Personal profile with stats
- Vote tracking & history
- Game high scores saved per user

### 📤 Upload Page

- Upload your own cat memes
- Image URL support
- Meme title and creator attribution

### 🎮 Games Hub (7 Games!)

| Game                           | Description                       |
| ------------------------------ | --------------------------------- |
| 🐍 **Snake**                   | Classic snake game with cat food  |
| ⭕ **Tic-Tac-Toe**             | Play against AI                   |
| 🆚 **Tic-Tac-Toe Multiplayer** | Real-time 2-player with Socket.IO |
| 🧠 **Memory Match**            | Flip cards to find cat pairs      |
| 🐱 **Cat Clicker**             | Cookie clicker but with cats      |
| 🔨 **Whack-a-Cat**             | Whack the cats as they pop up     |
| ❓ **Cat Quiz**                | Test your cat knowledge           |

All games feature:

- Persistent leaderboards
- High score tracking
- Animated UI with sound effects

### 🔐 Admin Panel (`/admin`)

| Feature             | Description                                            |
| ------------------- | ------------------------------------------------------ |
| **Meme Management** | Add, edit, delete memes                                |
| **User Management** | View users, adjust vote limits, reset votes, ban users |
| **Admin Users**     | Promote/demote users to admin role                     |
| **Site Settings**   | Toggle maintenance mode, enable/disable uploads        |
| **Quiz Management** | Add/edit/delete quiz questions                         |
| **Announcements**   | Create site-wide announcements                         |
| **Password Change** | Update admin password                                  |

---

## 🚀 Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) v18 or higher
- npm (comes with Node.js)

### Installation

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/catvote.git
cd catvote

# Install dependencies
npm install

# Start the server
node server.js
```

### Access the Site

- **Local**: http://localhost (or http://localhost:80)
- **Network**: Check the terminal for your network IP

---

## 🔑 Default Credentials

| Access          | Credentials       |
| --------------- | ----------------- |
| **Admin Panel** | Password: `admin` |

> ⚠️ **Change the admin password immediately after first login!**

---

## 🌐 Hosting Options

### Option 1: Local Network

The server automatically binds to `0.0.0.0`, making it accessible on your local network.

```bash
# Set a custom port (optional)
$env:PORT = 10297   # Windows PowerShell
export PORT=10297   # Linux/Mac

node server.js
```

### Option 2: Custom IP/Port

To host on a specific IP and port (e.g., `http://217.154.114.227:10297`):

1. **Edit `server.js`** line 28:

   ```javascript
   const PORT = process.env.PORT || 10297;
   ```

2. **Configure your firewall** to allow the port

3. **Port forward** on your router if hosting from home

4. **Run the server**:
   ```bash
   node server.js
   ```

### Option 3: Cloud Deployment (Render)

A `render.yaml` is included for easy deployment:

1. Push to GitHub
2. Connect to [Render](https://render.com)
3. Create new Web Service from your repo
4. It will auto-detect the config

### Option 4: Other Platforms

Works with any Node.js hosting:

- **Railway** - `railway up`
- **Heroku** - `git push heroku main`
- **DigitalOcean App Platform**
- **VPS** - Use PM2 for production: `pm2 start server.js`

---

## 📁 Project Structure

```
catvote/
├── server.js           # Main Express server
├── package.json        # Dependencies
├── render.yaml         # Render deployment config
├── data/               # JSON data storage
│   ├── config.json     # Site settings & admin password
│   ├── memes.json      # Meme data
│   ├── users.json      # User accounts
│   ├── bans.json       # Banned users
│   └── quiz_data.json  # Quiz questions
└── public/             # Frontend files
    ├── index.html      # Main page
    ├── admin.html      # Admin panel
    ├── upload.html     # Upload page
    ├── profile.html    # User profile
    ├── games/          # Game pages
    ├── css/            # Stylesheets
    ├── js/             # JavaScript
    ├── audio/          # Sound effects
    └── images/         # Assets
```

---

## ⚙️ Configuration

Edit `data/config.json`:

```json
{
  "defaultVoteLimit": 10, // Votes per user
  "adminPassword": "admin", // Admin panel password
  "uploadsEnabled": true, // Allow meme uploads
  "maintenanceMode": false, // Show maintenance page
  "maintenanceMessage": "...", // Maintenance message
  "adminUserIds": [] // User IDs with admin access
}
```

---

## 🛡️ Security Notes

1. **Change the admin password** from default `admin`
2. **Use HTTPS** in production (use a reverse proxy like Nginx)
3. **Backup your `data/` folder** regularly
4. Sessions expire after 24 hours

---

## 📞 Contact

- **GitHub**: [kriish_is_here](https://github.com/kriish_is_here)
- **YouTube**: [kriish_is_here](https://youtube.com/@kriish_is_here)
- **Instagram**: [kriish_is_here](https://instagram.com/kriish_is_here)
- **Discord**: kriish_is_here

---

## 📄 License

MIT License - Feel free to use, modify, and distribute!

---

<p align="center">Made with ♥ by <strong>kriish_is_here</strong> 🐱</p>
