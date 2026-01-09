const express = require('express');
const router = express.Router();
const db = require('../config/database');

// --- MIDDLEWARE: PROTEKSI PEMILIK ---
const pastikanPemilik = (req, res, next) => {
    if (req.session.user && req.session.user.role === 'pemilik') {
        return next();
    }
    res.status(403).send('Akses Ditolak: Hanya Pemilik yang boleh mengedit data!');
};

// --- 1. DASHBOARD UTAMA ---
router.get('/', async (req, res) => {
    try {
        const [kamar] = await db.query(`
            SELECT k.*, p.nama_penyewa 
            FROM kamar k 
            LEFT JOIN penyewa p ON k.id_penyewa = p.id_penyewa 
            ORDER BY k.id_kamar DESC
        `);
        const [pemilik] = await db.query('SELECT * FROM pemilik_kos LIMIT 1');
        
        res.render('index', { 
            title: 'Ngekos.Yuk', 
            kamar, 
            infoPemilik: pemilik[0] || {}, 
            user: req.session.user || null 
        });
    } catch (e) { 
        res.status(500).send(e.message); 
    }
});

// --- 2. FITUR TAMBAH KAMAR ---
router.get('/kamar/tambah', pastikanPemilik, (req, res) => {
    res.render('tambah', { title: 'Tambah Kamar', user: req.session.user });
});

router.post('/kamar/simpan', pastikanPemilik, async (req, res) => {
    const { jenis_kamar, harga, status_kamar, fasilitas, nama_penyewa } = req.body;
    try {
        let id_penyewa = null;

        // Logika: Hanya simpan penyewa jika status TERISI
        if (status_kamar === 'terisi' && nama_penyewa && nama_penyewa.trim() !== "") {
            const [result] = await db.query('INSERT INTO penyewa (nama_penyewa) VALUES (?)', [nama_penyewa]);
            id_penyewa = result.insertId;
        }

        await db.query(
            'INSERT INTO kamar (jenis_kamar, harga, status_kamar, fasilitas, id_penyewa) VALUES (?, ?, ?, ?, ?)', 
            [jenis_kamar, harga, status_kamar, fasilitas, id_penyewa]
        );
        
        res.redirect('/');
    } catch (e) { 
        res.status(500).send(e.message); 
    }
});

// --- 3. FITUR EDIT KAMAR ---
router.get('/kamar/edit/:id', pastikanPemilik, async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT k.*, p.nama_penyewa 
            FROM kamar k 
            LEFT JOIN penyewa p ON k.id_penyewa = p.id_penyewa 
            WHERE k.id_kamar = ?`, [req.params.id]);
            
        if (rows.length > 0) {
            res.render('edit', { title: 'Edit Kamar', kamar: rows[0], user: req.session.user });
        } else {
            res.status(404).send('Data Kamar Tidak Ditemukan');
        }
    } catch (e) { 
        res.status(500).send(e.message); 
    }
});

router.post('/kamar/update/:id', pastikanPemilik, async (req, res) => {
    const { jenis_kamar, harga, status_kamar, fasilitas, nama_penyewa } = req.body;
    try {
        let id_penyewa_baru = null;

        // Ambil ID penyewa lama untuk pengecekan
        const [kamarLama] = await db.query('SELECT id_penyewa FROM kamar WHERE id_kamar = ?', [req.params.id]);
        const id_penyewa_lama = kamarLama[0].id_penyewa;

        // LOGIKA UTAMA: Jika status "terisi", kelola data penyewa
        if (status_kamar === 'terisi' && nama_penyewa && nama_penyewa.trim() !== "") {
            if (id_penyewa_lama) {
                // Jika sudah ada penyewa, update namanya
                await db.query('UPDATE penyewa SET nama_penyewa = ? WHERE id_penyewa = ?', [nama_penyewa, id_penyewa_lama]);
                id_penyewa_baru = id_penyewa_lama;
            } else {
                // Jika sebelumnya kosong (NULL), buat penyewa baru
                const [result] = await db.query('INSERT INTO penyewa (nama_penyewa) VALUES (?)', [nama_penyewa]);
                id_penyewa_baru = result.insertId;
            }
        } 
        // Jika status bukan "terisi", maka id_penyewa di-set NULL (dihapus hubungannya)
        else {
            id_penyewa_baru = null;
        }

        // Update data kamar termasuk id_penyewa
        await db.query(
            'UPDATE kamar SET jenis_kamar=?, harga=?, status_kamar=?, fasilitas=?, id_penyewa=? WHERE id_kamar=?', 
            [jenis_kamar, harga, status_kamar, fasilitas, id_penyewa_baru, req.params.id]
        );
        
        res.redirect('/');
    } catch (e) { 
        res.status(500).send(e.message); 
    }
});

// --- 4. FITUR HAPUS ---
router.post('/kamar/hapus/:id', pastikanPemilik, async (req, res) => {
    try {
        await db.query('DELETE FROM kamar WHERE id_kamar = ?', [req.params.id]);
        res.redirect('/');
    } catch (e) { 
        res.status(500).send(e.message); 
    }
});

// --- 5. AUTH (LOGIN & LOGOUT) ---
router.get('/login', (req, res) => res.render('login', { title: 'Login Pemilik' }));

router.post('/login', async (req, res) => {
    const { email, password } = req.body;
    try {
        const [rows] = await db.query('SELECT * FROM pemilik_kos WHERE email = ? AND password = ?', [email, password]);
        if (rows.length > 0) {
            req.session.user = { id: rows[0].id_pemilik, nama: rows[0].nama_pemilik, role: 'pemilik' };
            res.redirect('/');
        } else {
            res.send("<script>alert('Login Gagal! Periksa Email/Password'); window.location='/login';</script>");
        }
    } catch (e) { 
        res.status(500).send(e.message); 
    }
});

router.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/');
});

// --- 6. DAFTAR PENYEWA ---
router.get('/penyewa', pastikanPemilik, async (req, res) => {
    try {
        // Mengambil data penyewa dan informasi kamar yang mereka sewa (jika ada)
        const [penyewa] = await db.query(`
            SELECT p.*, k.jenis_kamar 
            FROM penyewa p
            LEFT JOIN kamar k ON p.id_penyewa = k.id_penyewa
            ORDER BY p.id_penyewa DESC
        `);
        
        res.render('penyewa', { 
            title: 'Daftar Penyewa', 
            penyewa, 
            user: req.session.user 
        });
    } catch (e) { 
        res.status(500).send(e.message); 
    }
});

module.exports = router;