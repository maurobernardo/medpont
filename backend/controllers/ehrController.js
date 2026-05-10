const db = require('../config/db');

exports.listarEpisodiosPaciente = (req, res) => {
    const { pacienteId } = req.params;
    db.query(
        `SELECT id, paciente_id, consulta_id, tipo, estado, motivo, aberto_em, encerrado_em
         FROM episodios_clinicos
         WHERE paciente_id = ?
         ORDER BY aberto_em DESC`,
        [pacienteId],
        (err, rows) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao listar episódios clínicos.' });
            return res.json(rows || []);
        }
    );
};

exports.criarEpisodioPaciente = (req, res) => {
    const { pacienteId } = req.params;
    const { consulta_id, tipo, motivo } = req.body || {};
    db.query(
        `INSERT INTO episodios_clinicos (paciente_id, consulta_id, tipo, motivo)
         VALUES (?, ?, ?, ?)`,
        [pacienteId, consulta_id || null, tipo || 'Ambulatorio', motivo || null],
        (err, result) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao criar episódio clínico.' });
            return res.status(201).json({ mensagem: 'Episódio clínico criado.', id: result.insertId });
        }
    );
};

exports.listarEvolucoes = (req, res) => {
    const { episodioId } = req.params;
    db.query(
        `SELECT id, episodio_id, medico_id, nota, criado_em
         FROM evolucoes_clinicas
         WHERE episodio_id = ?
         ORDER BY criado_em DESC`,
        [episodioId],
        (err, rows) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao listar evoluções clínicas.' });
            return res.json(rows || []);
        }
    );
};

exports.criarEvolucao = (req, res) => {
    const { episodioId } = req.params;
    const { nota } = req.body || {};
    if (!String(nota || '').trim()) return res.status(400).json({ mensagem: 'Nota clínica é obrigatória.' });
    db.query(
        `INSERT INTO evolucoes_clinicas (episodio_id, medico_id, nota)
         VALUES (?, ?, ?)`,
        [episodioId, req.usuario?.id || null, String(nota).trim()],
        (err, result) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao registar evolução clínica.' });
            return res.status(201).json({ mensagem: 'Evolução registada.', id: result.insertId });
        }
    );
};

exports.listarSinaisVitais = (req, res) => {
    const { episodioId } = req.params;
    db.query(
        `SELECT id, episodio_id, pressao_arterial, frequencia_cardiaca, temperatura,
                saturacao_o2, glicemia, peso, altura, criado_em
         FROM sinais_vitais
         WHERE episodio_id = ?
         ORDER BY criado_em DESC`,
        [episodioId],
        (err, rows) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao listar sinais vitais.' });
            return res.json(rows || []);
        }
    );
};

exports.registarSinaisVitais = (req, res) => {
    const { episodioId } = req.params;
    const {
        pressao_arterial, frequencia_cardiaca, temperatura, saturacao_o2, glicemia, peso, altura,
    } = req.body || {};
    db.query(
        `INSERT INTO sinais_vitais
         (episodio_id, pressao_arterial, frequencia_cardiaca, temperatura, saturacao_o2, glicemia, peso, altura)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            episodioId,
            pressao_arterial || null,
            frequencia_cardiaca || null,
            temperatura || null,
            saturacao_o2 || null,
            glicemia || null,
            peso || null,
            altura || null,
        ],
        (err, result) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao registar sinais vitais.' });
            return res.status(201).json({ mensagem: 'Sinais vitais registados.', id: result.insertId });
        }
    );
};

exports.listarAnexos = (req, res) => {
    const { episodioId } = req.params;
    db.query(
        `SELECT id, episodio_id, nome, tipo, url, criado_em
         FROM anexos_clinicos
         WHERE episodio_id = ?
         ORDER BY criado_em DESC`,
        [episodioId],
        (err, rows) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao listar anexos clínicos.' });
            return res.json(rows || []);
        }
    );
};

exports.criarAnexo = (req, res) => {
    const { episodioId } = req.params;
    const { nome, tipo, url } = req.body || {};
    if (!String(nome || '').trim() || !String(url || '').trim()) {
        return res.status(400).json({ mensagem: 'Nome e URL do anexo são obrigatórios.' });
    }
    db.query(
        `INSERT INTO anexos_clinicos (episodio_id, nome, tipo, url)
         VALUES (?, ?, ?, ?)`,
        [episodioId, String(nome).trim(), tipo || null, String(url).trim()],
        (err, result) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao criar anexo clínico.' });
            return res.status(201).json({ mensagem: 'Anexo clínico registado.', id: result.insertId });
        }
    );
};

exports.listarExamesPedidos = (req, res) => {
    const { episodioId } = req.params;
    db.query(
        `SELECT id, episodio_id, medico_id, tipo, prioridade, observacoes, estado, criado_em
         FROM exames_pedidos
         WHERE episodio_id = ?
         ORDER BY id DESC`,
        [episodioId],
        (err, rows) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao listar pedidos de exames.' });
            return res.json(rows || []);
        }
    );
};

exports.criarExamePedido = (req, res) => {
    const { episodioId } = req.params;
    const { tipo, prioridade, observacoes } = req.body || {};
    const tipoFinal = String(tipo || '').trim();
    if (!tipoFinal) return res.status(400).json({ mensagem: 'Tipo de exame é obrigatório.' });
    const pr = String(prioridade || 'Rotina').trim();
    const prioridadeFinal = ['Rotina', 'Urgente', 'Critico'].includes(pr) ? pr : 'Rotina';
    db.query(
        `INSERT INTO exames_pedidos (episodio_id, medico_id, tipo, prioridade, observacoes)
         VALUES (?, ?, ?, ?, ?)`,
        [episodioId, req.usuario?.id || null, tipoFinal.slice(0, 80), prioridadeFinal, observacoes || null],
        (err, result) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao criar pedido de exame.' });
            return res.status(201).json({ mensagem: 'Pedido de exame criado.', id: result.insertId });
        }
    );
};

exports.listarExameResultados = (req, res) => {
    const { pedidoId } = req.params;
    db.query(
        `SELECT id, pedido_id, resumo, valores_json, anexo_url, critico, criado_em
         FROM exames_resultados
         WHERE pedido_id = ?
         ORDER BY id DESC`,
        [pedidoId],
        (err, rows) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao listar resultados.' });
            return res.json(rows || []);
        }
    );
};

exports.registarExameResultado = (req, res) => {
    const { pedidoId } = req.params;
    const { resumo, valores, anexo_url, critico } = req.body || {};
    const resumoFinal = resumo != null ? String(resumo) : null;
    let valoresJson = null;
    if (valores != null) {
        try {
            valoresJson = typeof valores === 'string' ? valores : JSON.stringify(valores);
        } catch {
            valoresJson = null;
        }
    }
    const crit = Number(critico) === 1 || critico === true ? 1 : 0;
    db.query(
        `INSERT INTO exames_resultados (pedido_id, resumo, valores_json, anexo_url, critico)
         VALUES (?, ?, ?, ?, ?)`,
        [pedidoId, resumoFinal, valoresJson, anexo_url || null, crit],
        (err, result) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao registar resultado.' });
            // marca pedido como concluído se for o primeiro resultado
            db.query(
                `UPDATE exames_pedidos SET estado = 'Concluido' WHERE id = ?`,
                [pedidoId],
                () => {}
            );
            return res.status(201).json({ mensagem: 'Resultado registado.', id: result.insertId });
        }
    );
};

