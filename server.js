const express = require('express');
const multer = require('multer');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');
const path = require('path');

const app = express();
const PORT = 3000;

// Middleware
app.use(bodyParser.urlencoded({ extended: true }));
app.use(cookieParser());

// Serve frontend files
app.use(express.static(path.join(__dirname, '../frontend'))); // updated path

// Ensure sites folder exists
const sitesDir = path.join(__dirname, 'sites');
if (!fs.existsSync(sitesDir)) fs.mkdirSync(sitesDir);

// Ensure users.json exists
const usersFile = path.join(__dirname, 'users.json');
if (!fs.existsSync(usersFile)) fs.writeFileSync(usersFile, '{}');

// Load & save users
function loadUsers() {
    return JSON.parse(fs.readFileSync(usersFile, 'utf8'));
}
function saveUsers(users) {
    fs.writeFileSync(usersFile, JSON.stringify(users, null, 2));
}

// Simple auth middleware
function auth(req, res, next) {
    const users = loadUsers();
    const username = req.cookies.username;
    if (username && users[username]) {
        req.user = username;
        next();
    } else {
        res.redirect('/');
    }
}

// Signup endpoint
app.post('/signup', (req, res) => {
    const { username, password } = req.body;
    const users = loadUsers();
    if (users[username]) return res.status(400).send('Username already exists!');
    const hash = bcrypt.hashSync(password, 10);
    users[username] = { password: hash };
    saveUsers(users);

    // Create user folder
    const userDir = path.join(sitesDir, username);
    if (!fs.existsSync(userDir)) fs.mkdirSync(userDir);

    res.cookie('username', username);
    res.status(200).send('Signup successful!');
});

// Login endpoint
app.post('/login', (req, res) => {
    const { username, password } = req.body;
    const users = loadUsers();
    if (!users[username]) return res.status(400).send('User not found!');
    if (!bcrypt.compareSync(password, users[username].password)) return res.status(400).send('Wrong password!');

    res.cookie('username', username);
    res.status(200).send('Login successful!');
});

// File upload setup
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const userDir = path.join(sitesDir, req.user);
        cb(null, userDir);
    },
    filename: (req, file, cb) => {
        cb(null, file.originalname);
    }
});
const upload = multer({ storage });

// Upload HTML endpoint
app.post('/upload', auth, upload.single('htmlFile'), (req, res) => {
    res.status(200).send(`Site uploaded! Access it at /sites/${req.user}/${req.file.originalname}`);
});

// Serve user sites
app.use('/sites', express.static(sitesDir));

// Start server
app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));