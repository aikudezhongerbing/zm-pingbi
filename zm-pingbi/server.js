const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const DATA_FILE = path.join(__dirname, 'data.json');
const ADMIN_PASSWORD = 'zm2026'; // 您可以改成自己的密码

if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({ rounds: [], ratings: [] }));
}

function readData() {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

function writeData(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function requireAdmin(req, res, next) {
    const auth = req.headers.authorization;
    if (auth === `Bearer ${ADMIN_PASSWORD}`) {
        next();
    } else {
        res.status(401).json({ error: '无管理权限' });
    }
}

app.get('/api/data', (req, res) => {
    res.json(readData());
});

app.post('/api/ratings', (req, res) => {
    const { roundId, deviceId, target, type, scores, total } = req.body;
    if (!roundId || !deviceId || !target || !type) {
        return res.status(400).json({ error: '参数不全' });
    }
    const data = readData();
    const alreadyRated = data.ratings.some(r =>
        r.roundId === roundId && r.deviceId === deviceId && r.target === target && r.type === type
    );
    if (alreadyRated) {
        return res.status(400).json({ error: '您在本轮已为该目标评过分' });
    }
    const newRating = {
        id: Date.now() + '-' + Math.random().toString(36),
        roundId, deviceId, target, type, scores, total,
        timestamp: new Date().toISOString()
    };
    data.ratings.push(newRating);
    writeData(data);
    res.json(newRating);
});

app.post('/api/admin/verify', (req, res) => {
    const { password } = req.body;
    if (password === ADMIN_PASSWORD) {
        res.json({ success: true, token: ADMIN_PASSWORD });
    } else {
        res.status(401).json({ error: '密码错误' });
    }
});

app.post('/api/admin/rounds', requireAdmin, (req, res) => {
    const data = readData();
    const newRound = {
        id: 'round_' + Date.now(),
        name: `第${data.rounds.length + 1}期评比`,
        createdAt: new Date().toISOString()
    };
    data.rounds.push(newRound);
    writeData(data);
    res.json(newRound);
});

app.delete('/api/admin/ratings/:roundId', requireAdmin, (req, res) => {
    const { roundId } = req.params;
    const data = readData();
    data.ratings = data.ratings.filter(r => r.roundId !== roundId);
    writeData(data);
    res.json({ success: true });
});

app.get('/api/admin/full-data', requireAdmin, (req, res) => {
    res.json(readData());
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`服务运行在端口 ${PORT}`));