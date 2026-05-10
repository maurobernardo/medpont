const db = require('../config/db');

exports.listar = (req, res) => {
    const termo = String(req.query?.q || '').trim();
    const soAtivos = String(req.query?.ativos || '').toLowerCase() === 'true';
    const params = [];
    let sql = `
        SELECT id, nome, principio_ativo, forma_farmaceutica, dosagem, lote, validade,
               quantidade, servico_destino, preco_referencia, ativo, criado_em, actualizado_em
        FROM farmacia_hospitalar_medicamentos
        WHERE 1=1
    `;
    if (soAtivos) sql += ' AND ativo = 1';
    if (termo) {
        sql += ' AND (nome LIKE ? OR principio_ativo LIKE ? OR lote LIKE ? OR servico_destino LIKE ?)';
        const like = `%${termo}%`;
        params.push(like, like, like, like);
    }
    sql += ' ORDER BY nome ASC, validade ASC';
    db.query(sql, params, (err, rows) => {
        if (err) return res.status(500).json({ mensagem: 'Erro ao listar medicamentos da farmácia hospitalar.' });
        return res.json(Array.isArray(rows) ? rows : []);
    });
};

exports.criar = (req, res) => {
    const {
        nome, principio_ativo, forma_farmaceutica, dosagem, lote, validade,
        quantidade, servico_destino, preco_referencia, ativo,
    } = req.body || {};
    if (!String(nome || '').trim()) {
        return res.status(400).json({ mensagem: 'Nome do medicamento é obrigatório.' });
    }
    const qtd = Number.parseInt(String(quantidade ?? 0), 10);
    const preco = preco_referencia == null || preco_referencia === '' ? null : Number(preco_referencia);
    db.query(
        `INSERT INTO farmacia_hospitalar_medicamentos
         (nome, principio_ativo, forma_farmaceutica, dosagem, lote, validade, quantidade, servico_destino, preco_referencia, ativo)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            String(nome).trim(),
            principio_ativo || null,
            forma_farmaceutica || null,
            dosagem || null,
            lote || null,
            validade || null,
            Number.isFinite(qtd) && qtd >= 0 ? qtd : 0,
            servico_destino || null,
            Number.isFinite(preco) ? preco : null,
            ativo === false ? 0 : 1,
        ],
        (err, result) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao cadastrar medicamento hospitalar.' });
            const medId = result.insertId;
            const qtdVal = Number.isFinite(qtd) && qtd >= 0 ? qtd : 0;
            if (qtdVal > 0) {
                return db.query(
                    `INSERT INTO farmacia_hospitalar_movimentos (medicamento_id, tipo, quantidade, lote, observacao)
                     VALUES (?, 'entrada', ?, ?, ?)`,
                    [medId, qtdVal, lote || null, 'Entrada de stock no cadastro.'],
                    (e2) => {
                        if (e2) console.error('[farmacia-hospitalar] registo movimento entrada:', e2.message);
                        return res.status(201).json({ mensagem: 'Medicamento cadastrado com sucesso.', id: medId });
                    }
                );
            }
            return res.status(201).json({ mensagem: 'Medicamento cadastrado com sucesso.', id: medId });
        }
    );
};

exports.actualizar = (req, res) => {
    const { id } = req.params;
    const {
        nome, principio_ativo, forma_farmaceutica, dosagem, lote, validade,
        quantidade, servico_destino, preco_referencia, ativo,
    } = req.body || {};
    if (!String(nome || '').trim()) {
        return res.status(400).json({ mensagem: 'Nome do medicamento é obrigatório.' });
    }
    const qtd = Number.parseInt(String(quantidade ?? 0), 10);
    const preco = preco_referencia == null || preco_referencia === '' ? null : Number(preco_referencia);
    db.query(
        `UPDATE farmacia_hospitalar_medicamentos
         SET nome = ?, principio_ativo = ?, forma_farmaceutica = ?, dosagem = ?, lote = ?, validade = ?,
             quantidade = ?, servico_destino = ?, preco_referencia = ?, ativo = ?
         WHERE id = ?`,
        [
            String(nome).trim(),
            principio_ativo || null,
            forma_farmaceutica || null,
            dosagem || null,
            lote || null,
            validade || null,
            Number.isFinite(qtd) && qtd >= 0 ? qtd : 0,
            servico_destino || null,
            Number.isFinite(preco) ? preco : null,
            ativo === false ? 0 : 1,
            id,
        ],
        (err, result) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao actualizar medicamento hospitalar.' });
            if (!result.affectedRows) return res.status(404).json({ mensagem: 'Medicamento não encontrado.' });
            return res.json({ mensagem: 'Medicamento actualizado com sucesso.' });
        }
    );
};

exports.listarMovimentos = (req, res) => {
    const limite = Math.min(500, Math.max(1, Number.parseInt(String(req.query?.limite || '120'), 10) || 120));
    db.query(
        `SELECT m.id, m.tipo, m.quantidade, m.nome_linha_receita, m.lote, m.observacao, m.criado_em,
                mh.nome AS medicamento_nome,
                p.nome AS paciente_nome
         FROM farmacia_hospitalar_movimentos m
         LEFT JOIN farmacia_hospitalar_medicamentos mh ON mh.id = m.medicamento_id
         LEFT JOIN pacientes p ON p.id = m.paciente_id
         ORDER BY m.criado_em DESC
         LIMIT ?`,
        [limite],
        (err, rows) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao listar movimentos de stock.' });
            const dados = (rows || []).map((r) => ({
                _key: r.id,
                tipo: r.tipo,
                quantidade: r.quantidade,
                medicamento: r.medicamento_nome || '—',
                linha_receita: r.nome_linha_receita,
                lote: r.lote,
                paciente: r.paciente_nome,
                observacao: r.observacao,
                quando: r.criado_em,
            }));
            return res.json(dados);
        }
    );
};

exports.eliminar = (req, res) => {
    const { id } = req.params;
    db.query('DELETE FROM farmacia_hospitalar_medicamentos WHERE id = ?', [id], (err, result) => {
        if (err) return res.status(500).json({ mensagem: 'Erro ao eliminar medicamento hospitalar.' });
        if (!result.affectedRows) return res.status(404).json({ mensagem: 'Medicamento não encontrado.' });
        return res.json({ mensagem: 'Medicamento eliminado com sucesso.' });
    });
};

