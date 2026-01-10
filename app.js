const express = require('express');
const mysql = require('mysql2');
const session = require('express-session');
const crypto = require('crypto');
const path = require('path');

const app = express();

// Database Connection (Data Tier)
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'Deandwib12345*', 
    database: 'rumah_sakit',
    port: 3308
});

db.connect(err => {
    if (err) {
        console.error('Koneksi database gagal:', err);
        return;
    }
    console.log('Terhubung ke MySQL Workbench');
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public')); 
app.use(session({
    secret: 'rs-secret',
    resave: false,
    saveUninitialized: true
}));

function openWeatherApi() {
    window.location.href = '/user/weather';
}

function isUserLogin(req, res, next) {
    if (!req.session.user) {
        return res.redirect('/login.html');
    }
    next();
}


// --- ROUTES HALAMAN UTAMA ---
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'register.html'));
});

// --- API AUTH & REGISTER ---

// Register User
app.post('/register', (req, res) => {
    const { username, password, role } = req.body;
    const query = 'INSERT INTO users (username, password, role) VALUES (?, ?, ?)';
    db.query(query, [username, password, role], (err, result) => {
        if (err) return res.status(500).send("Gagal registrasi");
        res.redirect('/login.html');
    });
});



// Login API
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    db.query('SELECT * FROM users WHERE username = ? AND password = ?', [username, password], (err, results) => {
        if (results.length > 0) {
            req.session.user = results[0];
            res.json({ success: true, role: results[0].role });
        } else {
            res.status(401).json({ success: false, message: "Kredensial salah" });
        }
    });
});

// --- API CRUD PASIEN (Admin) ---

app.get('/api/patients', (req, res) => {
    db.query('SELECT * FROM pasien', (err, results) => {
        if (err) return res.status(500).json(err);
        res.json(results);
    });
});

app.post('/admin/pasien/add', (req, res) => {
    const { nama, keluhan } = req.body;
    db.query('INSERT INTO pasien (nama_pasien, keluhan) VALUES (?, ?)', [nama, keluhan], (err) => {
        if (err) return res.status(500).send("Gagal simpan");
        res.status(200).send("Berhasil");
    });
});

app.put('/api/patients/:id', (req, res) => {
    const { nama_pasien, keluhan } = req.body;
    db.query('UPDATE pasien SET nama_pasien = ?, keluhan = ? WHERE id = ?', [nama_pasien, keluhan, req.params.id], (err) => {
        if (err) return res.status(500).send("Gagal update");
        res.send("Updated");
    });
});

app.delete('/api/patients/:id', (req, res) => {
    db.query('DELETE FROM pasien WHERE id = ?', [req.params.id], (err) => {
        if (err) return res.status(500).send("Gagal hapus");
        res.send("Deleted");
    });
});

// --- API CRUD DOKTER (Admin) DENGAN UPDATE DESKRIPSI ---

app.get('/api/doctors', (req, res) => {
    // Menambahkan kolom deskripsi pada query SELECT
    db.query('SELECT * FROM doctors', (err, results) => {
        if (err) return res.status(500).json(err);
        res.json(results);
    });
});

// ===== USER WEATHER API PAGE =====
app.get('/user/weather', isUserLogin, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'weather_api_explorer.html'));
});



app.post('/api/doctors/add', (req, res) => {
    // Menambahkan field deskripsi dari body request
    const { nama_dokter, spesialis, jadwal, deskripsi } = req.body;
    const query = 'INSERT INTO doctors (nama_dokter, spesialis, jadwal, deskripsi) VALUES (?, ?, ?, ?)';
    db.query(query, [nama_dokter, spesialis, jadwal, deskripsi], (err) => {
        if (err) return res.status(500).send("Gagal menambahkan dokter");
        res.send("Dokter ditambahkan");
    });
});

app.put('/api/doctors/:id', (req, res) => {
    // Menambahkan field deskripsi pada logika UPDATE
    const { nama_dokter, spesialis, jadwal, deskripsi } = req.body;
    const query = 'UPDATE doctors SET nama_dokter = ?, spesialis = ?, jadwal = ?, deskripsi = ? WHERE id = ?';
    db.query(query, [nama_dokter, spesialis, jadwal, deskripsi, req.params.id], (err) => {
        if (err) return res.status(500).send("Gagal mengupdate dokter");
        res.send("Dokter diupdate");
    });
});

app.delete('/api/doctors/:id', (req, res) => {
    db.query('DELETE FROM doctors WHERE id = ?', [req.params.id], (err) => {
        if (err) return res.status(500).send("Gagal menghapus dokter");
        res.send("Dokter dihapus");
    });
});

// --- API USER INFO & KEY ---
app.get('/api/user-info', (req, res) => {
    if (!req.session.user) return res.status(401).json({ message: "Unauthorized" });
    db.query('SELECT username, role, api_key FROM users WHERE id = ?', [req.session.user.id], (err, results) => {
        if (err) return res.status(500).json(err);
        res.json(results[0]);
    });
});

app.post('/api/generate-key', (req, res) => {
    if (!req.session.user) return res.status(401).json({ message: "Unauthorized" });
    const newKey = crypto.randomBytes(12).toString('hex');
    db.query('UPDATE users SET api_key = ? WHERE id = ?', [newKey, req.session.user.id], (err) => {
        if (err) return res.status(500).json({ message: "Gagal generate key" });
        res.json({ api_key: newKey });
    });
});

app.use((req, res) => {
    res.status(404).send('Halaman tidak ditemukan.');
});

app.listen(3000, () => console.log('Server running on http://localhost:3000'));