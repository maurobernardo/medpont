const db = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();
const { distritoValido } = require('../config/provincias');

// Listar todos os pacientes
exports.listar = (req, res) => {
    db.query('SELECT * FROM pacientes ORDER BY nome ASC', (err, resultados) => {
        if (err) return res.status(500).json({ mensagem: 'Erro ao listar pacientes.' });
        res.json(resultados);
    });
};

// Buscar paciente por ID
exports.buscarPorId = (req, res) => {
    const { id } = req.params;
    db.query('SELECT * FROM pacientes WHERE id = ?', [id], (err, resultados) => {
        if (err) return res.status(500).json({ mensagem: 'Erro ao buscar paciente.' });
        if (resultados.length === 0) return res.status(404).json({ mensagem: 'Paciente não encontrado.' });
        res.json(resultados[0]);
    });
};

// Buscar paciente por nome
exports.buscarPorNome = (req, res) => {
    const { nome } = req.query;
    db.query(
        'SELECT * FROM pacientes WHERE nome LIKE ? ORDER BY nome ASC',
        [`%${nome}%`],
        (err, resultados) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao pesquisar paciente.' });
            res.json(resultados);
        }
    );
};

// Criar paciente (pelo admin/médico)
exports.criar = (req, res) => {
    const { nome, data_nascimento, genero, contacto, endereco, alergias, historico_clinico, distrito, provincia } = req.body;
    const distritoFinal = distrito || provincia;

    if (!nome || !data_nascimento || !genero) {
        return res.status(400).json({ mensagem: 'Nome, data de nascimento e género são obrigatórios.' });
    }

    if (distritoFinal && !distritoValido(distritoFinal)) {
        return res.status(400).json({ mensagem: 'Distrito inválido. Utilize um distrito de Sofala.' });
    }

    db.query(
        'INSERT INTO pacientes (nome, data_nascimento, genero, contacto, endereco, alergias, historico_clinico, distrito) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [nome, data_nascimento, genero, contacto, endereco, alergias, historico_clinico || null, distritoFinal || null],
        (err, resultado) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao criar paciente.' });
            res.status(201).json({ mensagem: 'Paciente criado com sucesso.', id: resultado.insertId });
        }
    );
};

// Actualizar paciente
exports.actualizar = (req, res) => {
    const { id } = req.params;
    const { nome, data_nascimento, genero, contacto, endereco, alergias, historico_clinico, distrito, provincia } = req.body;
    const distritoFinal = distrito || provincia;

    if (distritoFinal && !distritoValido(distritoFinal)) {
        return res.status(400).json({ mensagem: 'Distrito inválido. Utilize um distrito de Sofala.' });
    }

    db.query(
        'UPDATE pacientes SET nome=?, data_nascimento=?, genero=?, contacto=?, endereco=?, alergias=?, historico_clinico=?, distrito=? WHERE id=?',
        [nome, data_nascimento, genero, contacto, endereco, alergias, historico_clinico || null, distritoFinal || null, id],
        (err, resultado) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao actualizar paciente.' });
            if (resultado.affectedRows === 0) return res.status(404).json({ mensagem: 'Paciente não encontrado.' });
            res.json({ mensagem: 'Paciente actualizado com sucesso.' });
        }
    );
};

// Eliminar paciente
exports.eliminar = (req, res) => {
    const { id } = req.params;
    db.query('DELETE FROM pacientes WHERE id = ?', [id], (err, resultado) => {
        if (err) return res.status(500).json({ mensagem: 'Erro ao eliminar paciente.' });
        if (resultado.affectedRows === 0) return res.status(404).json({ mensagem: 'Paciente não encontrado.' });
        res.json({ mensagem: 'Paciente eliminado com sucesso.' });
    });
};

// Cadastro público do paciente
exports.cadastro = async (req, res) => {
    const { nome, data_nascimento, genero, contacto, endereco, alergias, historico_clinico, distrito, provincia, email, senha } = req.body;
    const distritoFinal = distrito || provincia;

    if (!nome || !data_nascimento || !genero || !email || !senha) {
        return res.status(400).json({ mensagem: 'Campos obrigatórios em falta.' });
    }
    if (!distritoFinal || !distritoValido(distritoFinal)) {
        return res.status(400).json({ mensagem: 'Seleccione um distrito válido de Sofala.' });
    }

    db.query('SELECT id FROM pacientes WHERE email = ?', [email], async (err, resultados) => {
        if (err) return res.status(500).json({ mensagem: 'Erro no servidor.' });
        if (resultados.length > 0) return res.status(400).json({ mensagem: 'Email já registado.' });

        const senhaHash = await bcrypt.hash(senha, 10);

        db.query(
            'INSERT INTO pacientes (nome, data_nascimento, genero, contacto, endereco, alergias, historico_clinico, distrito, email, senha) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [nome, data_nascimento, genero, contacto, endereco, alergias, historico_clinico || null, distritoFinal, email, senhaHash],
            (err, resultado) => {
                if (err) return res.status(500).json({ mensagem: 'Erro ao cadastrar paciente.' });
                res.status(201).json({ mensagem: 'Cadastro realizado com sucesso.', id: resultado.insertId });
            }
        );
    });
};

// Login do paciente
exports.loginPaciente = (req, res) => {
    const { email, senha } = req.body;

    db.query('SELECT * FROM pacientes WHERE email = ?', [email], async (err, resultados) => {
        if (err) return res.status(500).json({ mensagem: 'Erro no servidor.' });
        if (resultados.length === 0) return res.status(404).json({ mensagem: 'Paciente não encontrado.' });

        const paciente = resultados[0];
        const senhaValida = await bcrypt.compare(senha, paciente.senha);

        if (!senhaValida) return res.status(401).json({ mensagem: 'Senha incorrecta.' });

        const token = jwt.sign(
            { id: paciente.id, tipo: 'paciente' },
            process.env.JWT_SECRET,
            { expiresIn: '8h' }
        );

        res.json({
            token,
            paciente: {
                id: paciente.id,
                nome: paciente.nome,
                email: paciente.email,
                contacto: paciente.contacto,
                data_nascimento: paciente.data_nascimento,
                genero: paciente.genero,
                endereco: paciente.endereco,
                distrito: paciente.distrito || paciente.provincia || null,
                alergias: paciente.alergias,
                historico_clinico: paciente.historico_clinico
            }
        });
    });
};

exports.minhasConsultas = (req, res) => {
    if (req.usuario?.tipo !== 'paciente') return res.status(403).json({ mensagem: 'Acesso negado.' });
    db.query(
        `SELECT c.id, c.data_consulta, c.diagnostico, c.observacoes,
                c.status_online AS estado,
                m.nome AS medico_nome, m.especialidade
         FROM consultas c
         JOIN medicos m ON m.id = c.medico_id
         WHERE c.paciente_id = ?
         ORDER BY c.data_consulta DESC`,
        [req.usuario.id],
        (err, resultados) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao carregar consultas do paciente.' });
            res.json(resultados);
        }
    );
};

exports.minhasReceitas = (req, res) => {
    if (req.usuario?.tipo !== 'paciente') return res.status(403).json({ mensagem: 'Acesso negado.' });
    db.query(
        `SELECT r.id,
                COALESCE(
                    NULLIF(GROUP_CONCAT(DISTINCT rm.nome_medicamento ORDER BY rm.id SEPARATOR ', '), ''),
                    r.medicamento
                ) AS medicamentos,
                r.instrucoes AS observacoes, r.status,
                r.enviada_em AS data_emissao, r.valor_estimado_farmacia, r.moeda_estimativa,
                r.pagamento_farmavida_status, r.pagamento_farmavida_em, r.farmavida_venda_medpont_id,
                r.farmacia_escolhida_id, r.pagamento_valor_registado,
                m.nome AS medico_nome,
                CASE WHEN r.status = 'Dispensado' THEN 1 ELSE 0 END AS dispensada
         FROM receitas r
         JOIN medicos m ON m.id = r.medico_id
         LEFT JOIN receita_medicamentos rm ON rm.receita_id = r.id
         WHERE r.paciente_id = ?
         GROUP BY r.id, r.medicamento, r.instrucoes, r.status, r.enviada_em,
                  r.valor_estimado_farmacia, r.moeda_estimativa,
                  r.pagamento_farmavida_status, r.pagamento_farmavida_em, r.farmavida_venda_medpont_id,
                  r.farmacia_escolhida_id, r.pagamento_valor_registado,
                  m.nome
         ORDER BY r.enviada_em DESC`,
        [req.usuario.id],
        (err, resultados) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao carregar receitas do paciente.' });
            res.json(resultados);
        }
    );
};

// ─────────────────────────────────────────
// Reconciliação de medicação (estruturado)
// ─────────────────────────────────────────

exports.listarAlergiasEstruturadas = (req, res) => {
    const { id } = req.params;
    db.query(
        `SELECT id, paciente_id, alergeno, gravidade, reacao, criado_em
         FROM paciente_alergias
         WHERE paciente_id = ?
         ORDER BY id DESC`,
        [id],
        (err, rows) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao listar alergias.' });
            return res.json(rows || []);
        }
    );
};

exports.adicionarAlergiaEstruturada = (req, res) => {
    const { id } = req.params;
    const { alergeno, gravidade, reacao } = req.body || {};
    const a = String(alergeno || '').trim();
    if (!a) return res.status(400).json({ mensagem: 'Alergéneo é obrigatório.' });
    const g = String(gravidade || '').trim();
    const gFinal = ['Leve', 'Moderada', 'Grave'].includes(g) ? g : null;
    db.query(
        `INSERT INTO paciente_alergias (paciente_id, alergeno, gravidade, reacao)
         VALUES (?, ?, ?, ?)`,
        [id, a.slice(0, 160), gFinal, reacao || null],
        (err, result) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao adicionar alergia.' });
            return res.status(201).json({ mensagem: 'Alergia adicionada.', id: result.insertId });
        }
    );
};

exports.removerAlergiaEstruturada = (req, res) => {
    const { id, alergiaId } = req.params;
    db.query(
        `DELETE FROM paciente_alergias WHERE id = ? AND paciente_id = ?`,
        [alergiaId, id],
        (err, result) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao remover alergia.' });
            if (!result.affectedRows) return res.status(404).json({ mensagem: 'Alergia não encontrada.' });
            return res.json({ mensagem: 'Alergia removida.' });
        }
    );
};

exports.listarMedicacaoAtiva = (req, res) => {
    const { id } = req.params;
    db.query(
        `SELECT id, paciente_id, nome_medicamento, principio_ativo, dose, frequencia, inicio_em, fim_em, fonte, criado_em
         FROM paciente_medicacao_ativa
         WHERE paciente_id = ?
         ORDER BY id DESC`,
        [id],
        (err, rows) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao listar medicação ativa.' });
            return res.json(rows || []);
        }
    );
};

exports.adicionarMedicacaoAtiva = (req, res) => {
    const { id } = req.params;
    const { nome_medicamento, principio_ativo, dose, frequencia, inicio_em, fim_em, fonte } = req.body || {};
    const n = String(nome_medicamento || '').trim();
    if (!n) return res.status(400).json({ mensagem: 'Nome do medicamento é obrigatório.' });
    const f = String(fonte || 'Paciente').trim();
    const fonteFinal = ['Paciente', 'Medico', 'Sistema'].includes(f) ? f : 'Paciente';
    db.query(
        `INSERT INTO paciente_medicacao_ativa
         (paciente_id, nome_medicamento, principio_ativo, dose, frequencia, inicio_em, fim_em, fonte)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            id,
            n.slice(0, 160),
            principio_ativo || null,
            dose || null,
            frequencia || null,
            inicio_em || null,
            fim_em || null,
            fonteFinal,
        ],
        (err, result) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao adicionar medicação ativa.' });
            return res.status(201).json({ mensagem: 'Medicação registada.', id: result.insertId });
        }
    );
};

exports.removerMedicacaoAtiva = (req, res) => {
    const { id, medId } = req.params;
    db.query(
        `DELETE FROM paciente_medicacao_ativa WHERE id = ? AND paciente_id = ?`,
        [medId, id],
        (err, result) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao remover medicação.' });
            if (!result.affectedRows) return res.status(404).json({ mensagem: 'Registo não encontrado.' });
            return res.json({ mensagem: 'Medicação removida.' });
        }
    );
};