const db = require('../config/db');

// Listar todas as consultas
exports.listar = (req, res) => {
    const query = `
        SELECT c.id, c.paciente_id, c.medico_id, c.data_consulta, c.diagnostico, c.observacoes,
               c.status_online, c.encerrada_em,
               p.nome AS paciente, m.nome AS medico
        FROM consultas c
        JOIN pacientes p ON c.paciente_id = p.id
        JOIN medicos m ON c.medico_id = m.id
        ORDER BY c.data_consulta DESC
    `;
    db.query(query, (err, resultados) => {
        if (err) return res.status(500).json({ mensagem: 'Erro ao listar consultas.' });
        res.json(resultados);
    });
};

// Buscar consulta por ID
exports.buscarPorId = (req, res) => {
    const { id } = req.params;
    const query = `
        SELECT c.id, c.paciente_id, c.medico_id, c.data_consulta, c.diagnostico, c.observacoes,
               c.status_online, c.encerrada_em,
               p.nome AS paciente, p.alergias, m.nome AS medico
        FROM consultas c
        JOIN pacientes p ON c.paciente_id = p.id
        JOIN medicos m ON c.medico_id = m.id
        WHERE c.id = ?
    `;
    db.query(query, [id], (err, resultados) => {
        if (err) return res.status(500).json({ mensagem: 'Erro ao buscar consulta.' });
        if (resultados.length === 0) return res.status(404).json({ mensagem: 'Consulta não encontrada.' });
        res.json(resultados[0]);
    });
};

// Listar consultas por paciente
exports.buscarPorPaciente = (req, res) => {
    const { paciente_id } = req.params;
    const query = `
        SELECT c.id, c.paciente_id, c.medico_id, c.data_consulta, c.diagnostico, c.observacoes,
               c.status_online, c.encerrada_em,
               m.nome AS medico
        FROM consultas c
        JOIN medicos m ON c.medico_id = m.id
        WHERE c.paciente_id = ?
        ORDER BY c.data_consulta DESC
    `;
    db.query(query, [paciente_id], (err, resultados) => {
        if (err) return res.status(500).json({ mensagem: 'Erro ao buscar consultas do paciente.' });
        res.json(resultados);
    });
};

// Criar consulta
exports.criar = (req, res) => {
    const { paciente_id, medico_id, data_consulta, diagnostico, observacoes, pedido_id, especialidade, prioridade } = req.body;

    if (!paciente_id || !medico_id || !data_consulta || !diagnostico) {
        return res.status(400).json({ mensagem: 'Paciente, médico, data e diagnóstico são obrigatórios.' });
    }

    // Verificar alergias do paciente antes de criar consulta
    db.query('SELECT alergias FROM pacientes WHERE id = ?', [paciente_id], (err, resultados) => {
        if (err) return res.status(500).json({ mensagem: 'Erro ao verificar paciente.' });
        if (resultados.length === 0) return res.status(404).json({ mensagem: 'Paciente não encontrado.' });

        const alergias = resultados[0].alergias;

        db.query(
            `INSERT INTO consultas
             (paciente_id, medico_id, data_consulta, diagnostico, observacoes, especialidade, prioridade, sla_limite_em)
             VALUES (?, ?, ?, ?, ?, ?, ?, DATE_ADD(?, INTERVAL 24 HOUR))`,
            [paciente_id, medico_id, data_consulta, diagnostico, observacoes, especialidade || null, prioridade || 'Media', data_consulta],
            (err, resultado) => {
                if (err) return res.status(500).json({ mensagem: 'Erro ao criar consulta.' });
                const consultaId = resultado.insertId;

                // Se veio de uma marcação presencial do portal, concluir o pedido agora (atendimento presencial realizado).
                if (pedido_id) {
                    db.query(
                        `UPDATE pedido_consultas_online
                         SET estado = 'Concluida', consulta_id = ?, concluida_em = NOW()
                         WHERE id = ? AND tipo = 'presencial'`,
                        [consultaId, pedido_id],
                        () => {
                            // Mesmo se falhar, a consulta já foi criada; não bloquear o fluxo.
                            res.status(201).json({
                                mensagem: 'Consulta criada com sucesso.',
                                id: consultaId,
                                alerta_alergias: alergias ? `Atenção: Paciente tem alergias registadas — ${alergias}` : null
                            });
                        }
                    );
                    return;
                }

                res.status(201).json({
                    mensagem: 'Consulta criada com sucesso.',
                    id: consultaId,
                    alerta_alergias: alergias ? `Atenção: Paciente tem alergias registadas — ${alergias}` : null
                });
            }
        );
    });
};

// Actualizar consulta
exports.actualizar = (req, res) => {
    const { id } = req.params;
    const { data_consulta, diagnostico, observacoes } = req.body;

    db.query(
        'UPDATE consultas SET data_consulta=?, diagnostico=?, observacoes=? WHERE id=?',
        [data_consulta, diagnostico, observacoes, id],
        (err, resultado) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao actualizar consulta.' });
            if (resultado.affectedRows === 0) return res.status(404).json({ mensagem: 'Consulta não encontrada.' });
            res.json({ mensagem: 'Consulta actualizada com sucesso.' });
        }
    );
};

exports.filaAtendimento = (req, res) => {
    const { especialidade, prioridade } = req.query;
    let sql = `
        SELECT c.id, c.data_consulta, c.diagnostico, c.observacoes, c.status_online, c.prioridade, c.especialidade, c.sla_limite_em, c.no_show,
               p.nome AS paciente, m.nome AS medico
        FROM consultas c
        JOIN pacientes p ON p.id = c.paciente_id
        JOIN medicos m ON m.id = c.medico_id
        WHERE c.status_online IN ('Agendada','Em curso')
    `;
    const params = [];
    if (especialidade) {
        sql += ' AND c.especialidade = ?';
        params.push(especialidade);
    }
    if (prioridade) {
        sql += ' AND c.prioridade = ?';
        params.push(prioridade);
    }
    sql += " ORDER BY FIELD(c.prioridade, 'Critica','Alta','Media','Baixa'), c.data_consulta ASC";
    db.query(sql, params, (err, rows) => {
        if (err) return res.status(500).json({ mensagem: 'Erro ao carregar fila de atendimento.' });
        return res.json(rows || []);
    });
};

exports.marcarNoShow = (req, res) => {
    const { id } = req.params;
    db.query(
        "UPDATE consultas SET no_show = 1, status_online = 'Encerrada', encerrada_em = NOW() WHERE id = ?",
        [id],
        (err, result) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao marcar no-show.' });
            if (!result.affectedRows) return res.status(404).json({ mensagem: 'Consulta não encontrada.' });
            return res.json({ mensagem: 'Consulta marcada como no-show.' });
        }
    );
};

exports.reagendar = (req, res) => {
    const { id } = req.params;
    const { data_consulta, motivo } = req.body || {};
    if (!data_consulta) return res.status(400).json({ mensagem: 'Nova data da consulta é obrigatória.' });

    db.query('SELECT * FROM consultas WHERE id = ?', [id], (err, rows) => {
        if (err) return res.status(500).json({ mensagem: 'Erro ao reagendar consulta.' });
        if (!rows.length) return res.status(404).json({ mensagem: 'Consulta não encontrada.' });
        const atual = rows[0];

        db.query(
            `INSERT INTO consultas
             (paciente_id, medico_id, data_consulta, diagnostico, observacoes, status_online, prioridade, especialidade, sla_limite_em, no_show, reagendada_de)
             VALUES (?, ?, ?, ?, ?, 'Agendada', ?, ?, DATE_ADD(?, INTERVAL 24 HOUR), 0, ?)`,
            [
                atual.paciente_id,
                atual.medico_id,
                data_consulta,
                atual.diagnostico,
                motivo || atual.observacoes || 'Consulta reagendada',
                atual.prioridade || 'Media',
                atual.especialidade || null,
                data_consulta,
                atual.id,
            ],
            (e2, result) => {
                if (e2) return res.status(500).json({ mensagem: 'Erro ao criar reagendamento.' });
                db.query(
                    "UPDATE consultas SET status_online = 'Encerrada', encerrada_em = NOW() WHERE id = ?",
                    [id],
                    () => {}
                );
                return res.status(201).json({ mensagem: 'Consulta reagendada com sucesso.', id: result.insertId });
            }
        );
    });
};

exports.salaOnline = (req, res) => {
    const { id } = req.params;
    db.query(
        `SELECT c.id, c.paciente_id, c.medico_id, c.data_consulta, c.diagnostico, c.observacoes, c.status_online,
                p.nome AS paciente_nome, m.nome AS medico_nome
         FROM consultas c
         JOIN pacientes p ON c.paciente_id = p.id
         JOIN medicos m ON c.medico_id = m.id
         WHERE c.id = ?`,
        [id],
        (err, rows) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao carregar sala da consulta.' });
            if (!rows.length) return res.status(404).json({ mensagem: 'Consulta não encontrada.' });
            const row = rows[0];
            const isPaciente = req.usuario?.tipo === 'paciente';
            if (isPaciente) {
                if (Number(row.paciente_id) !== Number(req.usuario.id)) {
                    return res.status(403).json({ mensagem: 'Não tem permissão para esta consulta.' });
                }
                if (String(row.status_online) === 'Encerrada') {
                    return res.status(403).json({
                        mensagem: 'Consulta já encerrada. Não é possível voltar à videochamada.',
                    });
                }
            }
            return res.json(row);
        }
    );
};

exports.encerrar = (req, res) => {
    const { id } = req.params;
    db.query(
        "UPDATE consultas SET status_online='Encerrada', encerrada_em=NOW() WHERE id=?",
        [id],
        (err, resultado) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao encerrar consulta.' });
            if (resultado.affectedRows === 0) return res.status(404).json({ mensagem: 'Consulta não encontrada.' });
            // Emitir receita pela sala Jitsi só encerra a consulta no API; o pedido no portal ficava "Em atendimento".
            db.query(
                `UPDATE pedido_consultas_online
                 SET estado = 'Concluida', concluida_em = COALESCE(concluida_em, NOW())
                 WHERE consulta_id = ?`,
                [id],
                () => {}
            );
            return res.json({ mensagem: 'Consulta encerrada com sucesso.' });
        }
    );
};

exports.mensagensSala = (req, res) => {
    const { id } = req.params;
    db.query(
        `SELECT id, consulta_id, remetente_tipo, nome_remetente AS nome, mensagem, criado_em
         FROM chat_consulta_mensagens
         WHERE consulta_id = ?
         ORDER BY id ASC
         LIMIT 300`,
        [id],
        (err, rows) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao carregar mensagens da consulta.' });
            return res.json(Array.isArray(rows) ? rows : []);
        }
    );
};

exports.marcarEmCurso = (consultaId) =>
    new Promise((resolve, reject) => {
        db.query(
            "UPDATE consultas SET status_online='Em curso' WHERE id=? AND status_online <> 'Encerrada'",
            [consultaId],
            (err) => (err ? reject(err) : resolve())
        );
    });

// Eliminar consulta
exports.eliminar = (req, res) => {
    const { id } = req.params;
    db.query('DELETE FROM consultas WHERE id = ?', [id], (err, resultado) => {
        if (err) return res.status(500).json({ mensagem: 'Erro ao eliminar consulta.' });
        if (resultado.affectedRows === 0) return res.status(404).json({ mensagem: 'Consulta não encontrada.' });
        res.json({ mensagem: 'Consulta eliminada com sucesso.' });
    });
};