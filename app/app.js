const express = require('express');
const path = require('path');
const morgan = require('morgan');
const session = require('express-session'); // Tambahkan ini di atas
require('dotenv').config();

const app = express();
const PORT = 3000;

// Middleware Dasar
app.use(morgan('dev'));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Konfigurasi Session (Wajib sebelum Routes)
app.use(session({
    secret: 'rahasia-ngekos-yuk',
    resave: false,
    saveUninitialized: true,
    cookie: { maxAge: 3600000 } // Sesi aktif 1 jam
}));

// Global Middleware untuk variabel User di EJS
app.use((req, res, next) => {
    res.locals.user = req.session.user || null;
    next();
});

// Set view engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'view'));

// Routes
app.use('/', require('./routes/index'));

// Health check endpoint
app.get('/health', (req, res) => {
    res.status(200).json({ 
        status: 'OK', 
        service: 'ngekos-yuk-api'
    });
});

// Error handling
app.use((req, res) => {
    res.status(404).render('error', { 
        title: '404 Not Found',
        message: 'Halaman tidak ditemukan'
    });
});

app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).render('error', { 
        title: '500 Server Error',
        message: 'Terjadi kesalahan pada server'
    });
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});