const mysql = require('mysql2');
require('dotenv').config();

const conexao = mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
});

conexao.connect((err) => {
    if (err) {
        console.error('Erro ao conectar à base de dados:', err.message);
        return;
    }
    console.log('Conectado ao MySQL — medpont_db');
    /* Moçambique: UTC+2 (não depende de tabelas de time zone nomeadas no MySQL). */
    conexao.query("SET time_zone = '+02:00'", (e2) => {
        if (e2) console.error('Aviso: não foi possível definir time_zone da sessão:', e2.message);
    });
});

module.exports = conexao;