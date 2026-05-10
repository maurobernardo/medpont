const db = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

// Login
exports.login = (req, res) => {
    const { email, senha } = req.body;

    // 1º tenta na tabela usuarios (admin)
    db.query('SELECT * FROM usuarios WHERE email = ?', [email], async (err, resultados) => {
        if (err) return res.status(500).json({ mensagem: 'Erro no servidor.' });

        if (resultados.length > 0) {
            // encontrou em usuarios
            const usuario = resultados[0];
            const senhaValida = await bcrypt.compare(senha, usuario.senha);
            if (!senhaValida) return res.status(401).json({ mensagem: 'Senha incorrecta.' });

            const token = jwt.sign(
                { id: usuario.id, perfil: usuario.perfil },
                process.env.JWT_SECRET,
                { expiresIn: '8h' }
            );
            return res.json({ token, usuario: { id: usuario.id, nome: usuario.nome, perfil: usuario.perfil } });
        }

        // 2º tenta na tabela medicos
        db.query('SELECT * FROM medicos WHERE email = ?', [email], async (err2, resultados2) => {
            if (err2) return res.status(500).json({ mensagem: 'Erro no servidor.' });
            if (resultados2.length === 0) return res.status(404).json({ mensagem: 'Utilizador não encontrado.' });

            const medico = resultados2[0];
            const senhaValida = await bcrypt.compare(senha, medico.senha);
            if (!senhaValida) return res.status(401).json({ mensagem: 'Senha incorrecta.' });

            const token = jwt.sign(
                { id: medico.id, perfil: 'Medico' },
                process.env.JWT_SECRET,
                { expiresIn: '8h' }
            );
            return res.json({ token, usuario: { id: medico.id, nome: medico.nome, perfil: 'Medico' } });
        });
    });
};

// Registar utilizador
exports.registar = async (req, res) => {
    const { nome, email, senha, perfil } = req.body;
    const senhaHash = await bcrypt.hash(senha, 10);

    db.query(
        'INSERT INTO usuarios (nome, email, senha, perfil) VALUES (?, ?, ?, ?)',
        [nome, email, senhaHash, perfil],
        (err, resultado) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao registar utilizador.' });
            res.status(201).json({ mensagem: 'Utilizador registado com sucesso.' });
        }
    );
};