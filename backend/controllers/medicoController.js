const db = require('../config/db');
const bcrypt = require('bcryptjs');

// Listar todos os médicos
exports.listar = (req, res) => {
    db.query(
        'SELECT id, nome, especialidade, numero_ordem, email, criado_em FROM medicos ORDER BY nome ASC',
        (err, resultados) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao listar médicos.' });
            res.json(resultados);
        }
    );
};

// Buscar médico por ID
exports.buscarPorId = (req, res) => {
    const { id } = req.params;
    db.query(
        'SELECT id, nome, especialidade, numero_ordem, email, criado_em FROM medicos WHERE id = ?',
        [id],
        (err, resultados) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao buscar médico.' });
            if (resultados.length === 0) return res.status(404).json({ mensagem: 'Médico não encontrado.' });
            res.json(resultados[0]);
        }
    );
};

// Criar médico
exports.criar = async (req, res) => {
    const { nome, especialidade, numero_ordem, email, senha } = req.body;

    if (!nome || !email || !senha) {
        return res.status(400).json({ mensagem: 'Nome, email e senha são obrigatórios.' });
    }

    const senhaHash = await bcrypt.hash(senha, 10);

    db.query(
        'INSERT INTO medicos (nome, especialidade, numero_ordem, email, senha) VALUES (?, ?, ?, ?, ?)',
        [nome, especialidade, numero_ordem, email, senhaHash],
        (err, resultado) => {
            if (err) {
                if (err.code === 'ER_DUP_ENTRY') {
                    return res.status(400).json({ mensagem: 'Email já registado.' });
                }
                return res.status(500).json({ mensagem: 'Erro ao criar médico.' });
            }
            res.status(201).json({ mensagem: 'Médico criado com sucesso.', id: resultado.insertId });
        }
    );
};

// Actualizar médico
exports.actualizar = (req, res) => {
    const { id } = req.params;
    const { nome, especialidade, numero_ordem, email } = req.body;

    db.query(
        'UPDATE medicos SET nome=?, especialidade=?, numero_ordem=?, email=? WHERE id=?',
        [nome, especialidade, numero_ordem, email, id],
        (err, resultado) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao actualizar médico.' });
            if (resultado.affectedRows === 0) return res.status(404).json({ mensagem: 'Médico não encontrado.' });
            res.json({ mensagem: 'Médico actualizado com sucesso.' });
        }
    );
};

// Eliminar médico
exports.eliminar = (req, res) => {
    const { id } = req.params;
    db.query('DELETE FROM medicos WHERE id = ?', [id], (err, resultado) => {
        if (err) return res.status(500).json({ mensagem: 'Erro ao eliminar médico.' });
        if (resultado.affectedRows === 0) return res.status(404).json({ mensagem: 'Médico não encontrado.' });
        res.json({ mensagem: 'Médico eliminado com sucesso.' });
    });
};