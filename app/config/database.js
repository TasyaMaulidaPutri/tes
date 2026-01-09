// TODO: Buat koneksi pool MySQL disini menggunakan Environment Variable (process.env)

const mysql = require('mysql2');
require('dotenv').config();

const pool = mysql.createPool({
    host: process.env.DB_HOST||'localhost', //ini nnti harus di hapus kata mas zilal
    user: process.env.DB_USER|| 'root', //ini nnti harus di hapus kata mas zilal
    password: process.env.DB_PASS,
    database: process.env.DB_NAME|| 'ngekos_db', //ini nnti harus di hapus kata mas zilal
    port: process.env.DB_PORT|| 3306, //ini nnti harus di hapus kata mas zilal
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

module.exports = pool.promise();
