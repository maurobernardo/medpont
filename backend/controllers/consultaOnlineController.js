const axios = require('axios');
const db = require('../config/db');
const { distritoValido } = require('../config/provincias');
const { persistirValoresFarmacia } = require('../utils/persistirFarmaciaValores');
const path = require('path');
const fs = require('fs');
const multer = require('multer');

const STATUS_VALIDOS_FARMAVIDA = ['Disponivel', 'Parcial', 'Indisponivel'];
const FARMAVIDA_ATIVO = String(process.env.FARMAVIDA_ENABLED || '').toLowerCase() === 'true';

const intensidadeParaUrgencia = {
    leve: 'Baixa',
    moderada: 'Media',
    grave: 'Alta',
    'muito grave': 'Critica'
};

const TRIAGEM_FILA_POR_URGENCIA = {
    Critica: 'Reanimação',
    Alta: 'Urgência',
    Media: 'Prioritário',
    Baixa: 'Geral'
};

const intensidadePorScore = (score = 0) => {
    if (score >= 12) return 'muito grave';
    if (score >= 8) return 'grave';
    if (score >= 4) return 'moderada';
    return 'leve';
};

const triageScoreFrom = (triagem = {}) => {
    const sintomas = Array.isArray(triagem.sintomas) ? triagem.sintomas.map((s) => String(s).toLowerCase()) : [];
    const areas = Array.isArray(triagem.areas) ? triagem.areas.map((s) => String(s).toLowerCase()) : [];
    const vitais = triagem.vitais && typeof triagem.vitais === 'object' ? triagem.vitais : {};
    const fc = Number(vitais.frequencia_cardiaca ?? vitais.fc);
    const temp = Number(vitais.temperatura ?? vitais.temp);
    const spo2 = Number(vitais.saturacao_o2 ?? vitais.spo2);
    const glic = Number(vitais.glicemia ?? vitais.glucose);
    const paRaw = String(vitais.pressao_arterial ?? vitais.pa ?? '').trim();
    let score = 0;

    // Sintomas-chave (heurística)
    const flagsCriticos = ['dor no peito', 'falta de ar', 'desmaio', 'convulsao', 'convulsão', 'hemorragia', 'sangramento'];
    if (sintomas.some((s) => flagsCriticos.some((f) => s.includes(f)))) score += 6;
    if (areas.some((a) => a.includes('cardio') || a.includes('resp'))) score += 2;

    // Vitals
    if (Number.isFinite(spo2) && spo2 > 0 && spo2 < 92) score += 6;
    if (Number.isFinite(temp) && temp >= 39) score += 3;
    if (Number.isFinite(fc) && (fc >= 130 || fc <= 45)) score += 4;
    if (Number.isFinite(glic) && (glic >= 300 || glic <= 55)) score += 4;

    // PA (apenas se vier "120/80")
    if (paRaw.includes('/')) {
        const [sisS, diaS] = paRaw.split('/').map((x) => Number(x));
        if (Number.isFinite(sisS) && sisS >= 180) score += 4;
        if (Number.isFinite(sisS) && sisS <= 90) score += 3;
        if (Number.isFinite(diaS) && diaS >= 120) score += 3;
    }

    return Math.max(0, Math.min(25, Math.round(score)));
};

const urgenciaFromScore = (score = 0) => {
    if (!Number.isFinite(score) || score <= 0) return 'Baixa';
    if (score >= 12) return 'Critica';
    if (score >= 8) return 'Alta';
    if (score >= 4) return 'Media';
    return 'Baixa';
};

const uploadRoot = path.join(__dirname, '..', 'uploads', 'teleconsulta');
const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
        try {
            fs.mkdirSync(uploadRoot, { recursive: true });
        } catch (_) {}
        cb(null, uploadRoot);
    },
    filename: (_req, file, cb) => {
        const safe = String(file.originalname || 'anexo').replace(/[^\w.\-() ]+/g, '_').slice(0, 80);
        const stamp = `${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
        cb(null, `${stamp}_${safe}`);
    },
});
const upload = multer({ storage, limits: { fileSize: 8 * 1024 * 1024 } });

const montarResumoTriagem = (triagem) => {
    if (!triagem) return '';
    const areas = (triagem.areas || []).join(', ') || 'N/D';
    const sintomas = (triagem.sintomas || []).join(', ') || 'N/D';
    return `Areas: ${areas} | Sintomas: ${sintomas} | Duracao: ${triagem.duracao || 'N/D'} | Intensidade: ${triagem.intensidade || 'N/D'} | Condicoes: ${(triagem.condicoes || []).join(', ') || 'N/D'}`;
};

const notificarPaciente = (paciente_id, pedido_id, tipo, mensagem) => {
    db.query(
        'INSERT INTO notificacoes (paciente_id, pedido_id, tipo, mensagem) VALUES (?, ?, ?, ?)',
        [paciente_id, pedido_id, tipo, mensagem]
    );
};

const normalizarStatusFarma = (status) => (STATUS_VALIDOS_FARMAVIDA.includes(status) ? status : 'Pendente');

const consolidarStatusReceita = (statuses = []) => {
    if (!statuses.length) return 'Pendente';
    if (statuses.includes('Indisponivel')) return 'Indisponivel';
    if (statuses.includes('Parcial')) return 'Parcial';
    if (statuses.every((s) => s === 'Disponivel')) return 'Disponivel';
    return 'Pendente';
};

exports.criarPedido = (req, res) => {
    const paciente_id = req.usuario?.id;
    const { tipo, data_pretendida, distrito, provincia, triagem } = req.body;
    const distritoFinal = distrito || provincia;

    if (!paciente_id || req.usuario?.tipo !== 'paciente') {
        return res.status(403).json({ mensagem: 'Apenas pacientes podem submeter pedidos.' });
    }
    if (!tipo || !data_pretendida || !distritoFinal) {
        return res.status(400).json({ mensagem: 'Tipo, data pretendida e distrito são obrigatórios.' });
    }
    if (!distritoValido(distritoFinal)) {
        return res.status(400).json({ mensagem: 'Distrito inválido. Utilize um distrito de Sofala.' });
    }
    if (tipo === 'online' && !triagem) {
        return res.status(400).json({ mensagem: 'Triagem fase 1 é obrigatória para consulta online.' });
    }

    const triagemScore = tipo === 'online' ? triageScoreFrom(triagem) : null;
    const intensidadeSugerida = tipo === 'online' ? intensidadePorScore(triagemScore) : null;
    const nivel_urgencia = tipo === 'presencial' ? 'Baixa' : urgenciaFromScore(triagemScore);
    const fila_recomendada = tipo === 'online' ? (TRIAGEM_FILA_POR_URGENCIA[nivel_urgencia] || 'Geral') : null;

    const triagemComInferencia = tipo === 'online' && triagem
        ? { ...triagem, intensidade: triagem?.intensidade || intensidadeSugerida }
        : triagem;
    const triagemJson = tipo === 'online' && triagemComInferencia ? JSON.stringify(triagemComInferencia) : null;
    const resumo = tipo === 'online' ? montarResumoTriagem(triagemComInferencia) : null;

    db.query(
        `INSERT INTO pedido_consultas_online
        (paciente_id, tipo, data_pretendida, distrito, provincia, triagem_json, resumo_triagem, nivel_urgencia, triagem_score, fila_recomendada)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [paciente_id, tipo, data_pretendida, distritoFinal, distritoFinal, triagemJson, resumo, nivel_urgencia, triagemScore, fila_recomendada],
        (err, result) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao criar pedido de consulta.' });
            res.status(201).json({
                mensagem: 'Pedido de consulta submetido.',
                id: result.insertId,
                nivel_urgencia,
                triagem_score: triagemScore,
                fila_recomendada,
                intensidade_sugerida: intensidadeSugerida,
            });
        }
    );
};

exports.sugerirTriagem = (req, res) => {
    const { triagem } = req.body || {};
    if (!triagem) return res.status(400).json({ mensagem: 'Triagem é obrigatória.' });
    const score = triageScoreFrom(triagem);
    const nivel_urgencia = urgenciaFromScore(score);
    const fila_recomendada = TRIAGEM_FILA_POR_URGENCIA[nivel_urgencia] || 'Geral';
    const intensidade_sugerida = intensidadePorScore(score);
    return res.json({ nivel_urgencia, triagem_score: score, fila_recomendada, intensidade_sugerida });
};

exports.listarAnexosPedido = (req, res) => {
    const { id } = req.params;
    db.query(
        `SELECT id, pedido_id, remetente_tipo, remetente_id, nome, mime, path, criado_em
         FROM teleconsulta_anexos
         WHERE pedido_id = ?
         ORDER BY id DESC`,
        [id],
        (err, rows) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao listar anexos.' });
            const out = (rows || []).map((r) => ({
                ...r,
                url: r.path ? `/uploads/teleconsulta/${String(r.path).split(/[\\/]/).pop()}` : null,
            }));
            return res.json(out);
        }
    );
};

exports.uploadAnexoPedido = [
    upload.single('ficheiro'),
    (req, res) => {
        const { id } = req.params;
        const file = req.file;
        if (!file) return res.status(400).json({ mensagem: 'Ficheiro é obrigatório (campo: ficheiro).' });

        const remetente_tipo = req.usuario?.tipo === 'paciente' ? 'Paciente' : 'Medico';
        const remetente_id = req.usuario?.id || 0;
        const nome = String(file.originalname || 'anexo').slice(0, 160);
        const mime = String(file.mimetype || '').slice(0, 80) || null;
        const rel = file.filename;

        db.query(
            `INSERT INTO teleconsulta_anexos (pedido_id, remetente_tipo, remetente_id, nome, mime, path)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [id, remetente_tipo, remetente_id, nome, mime, rel],
            (err, result) => {
                if (err) return res.status(500).json({ mensagem: 'Erro ao registar anexo.' });
                return res.status(201).json({
                    mensagem: 'Anexo carregado.',
                    id: result.insertId,
                    nome,
                    mime,
                    url: `/uploads/teleconsulta/${rel}`,
                });
            }
        );
    },
];

exports.listarPedidosPaciente = (req, res) => {
    if (req.usuario?.tipo !== 'paciente') {
        return res.status(403).json({ mensagem: 'Acesso negado.' });
    }
    db.query(
        `SELECT id, tipo, data_pretendida, COALESCE(distrito, provincia) AS distrito, nivel_urgencia, estado, resumo_triagem, criado_em, concluida_em, consulta_id
         FROM pedido_consultas_online
         WHERE paciente_id = ?
         ORDER BY criado_em DESC`,
        [req.usuario.id],
        (err, rows) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao listar pedidos.' });
            res.json(rows);
        }
    );
};

exports.listarPendentesMedico = (req, res) => {
    db.query(
        `SELECT p.id, p.tipo, p.data_pretendida, COALESCE(p.distrito, p.provincia) AS distrito, p.nivel_urgencia, p.estado, p.consulta_id, p.resumo_triagem, p.triagem_json, p.criado_em,
                pa.nome AS paciente
         FROM pedido_consultas_online p
         JOIN pacientes pa ON pa.id = p.paciente_id
         WHERE p.tipo = 'online' AND p.estado IN ('Pendente', 'Em atendimento')
         ORDER BY FIELD(p.nivel_urgencia, 'Critica', 'Alta', 'Media', 'Baixa'), p.criado_em ASC`,
        (err, rows) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao listar pedidos pendentes.' });
            res.json(rows);
        }
    );
};

exports.listarPresenciais = (req, res) => {
    db.query(
        `SELECT p.id, p.paciente_id, p.tipo, p.data_pretendida, COALESCE(p.distrito, p.provincia) AS distrito, p.nivel_urgencia, p.estado, p.criado_em,
                pa.nome AS paciente
         FROM pedido_consultas_online p
         JOIN pacientes pa ON pa.id = p.paciente_id
         WHERE p.tipo = 'presencial' AND p.estado IN ('Pendente', 'Em atendimento')
         ORDER BY p.criado_em DESC`,
        (err, rows) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao listar marcações presenciais.' });
            res.json(rows);
        }
    );
};

exports.iniciarAtendimento = (req, res) => {
    const { id } = req.params;
    const medico_id = req.usuario?.id;
    db.query('SELECT * FROM pedido_consultas_online WHERE id = ?', [id], (e0, rows) => {
        if (e0) return res.status(500).json({ mensagem: 'Erro ao iniciar atendimento.' });
        if (!rows.length) return res.status(404).json({ mensagem: 'Pedido não encontrado.' });
        const pedido = rows[0];

        const concluirAtualizacaoPedido = (consultaId) => {
            db.query(
                'UPDATE pedido_consultas_online SET estado = ?, medico_id = ?, consulta_id = ? WHERE id = ?',
                ['Em atendimento', medico_id, consultaId, id],
                (err, result) => {
                    if (err) return res.status(500).json({ mensagem: 'Erro ao iniciar atendimento.' });
                    if (!result.affectedRows) return res.status(404).json({ mensagem: 'Pedido não encontrado.' });
                    return res.json({ mensagem: 'Pedido marcado como Em atendimento.', consulta_id: consultaId });
                }
            );
        };

        if (pedido.consulta_id) {
            db.query(
                "UPDATE consultas SET status_online='Em curso' WHERE id = ?",
                [pedido.consulta_id],
                () => concluirAtualizacaoPedido(pedido.consulta_id)
            );
            return;
        }

        db.query(
            `INSERT INTO consultas (paciente_id, medico_id, data_consulta, diagnostico, observacoes, status_online)
             VALUES (?, ?, NOW(), ?, ?, 'Em curso')`,
            [
                pedido.paciente_id,
                medico_id,
                'Consulta online em curso',
                'Atendimento iniciado em teleconsulta',
            ],
            (e1, result) => {
                if (e1) return res.status(500).json({ mensagem: 'Erro ao criar consulta online.' });
                return concluirAtualizacaoPedido(result.insertId);
            }
        );
    });
};

exports.listarMensagens = (req, res) => {
    const { id } = req.params;
    db.query(
        `SELECT m.id, m.remetente_tipo, m.remetente_id, m.mensagem, m.criado_em
         FROM chat_mensagens m
         WHERE m.pedido_id = ?
         ORDER BY m.criado_em ASC`,
        [id],
        (err, rows) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao listar mensagens.' });
            res.json(rows);
        }
    );
};

exports.enviarMensagem = (req, res) => {
    const { id } = req.params;
    const { mensagem } = req.body;
    if (!mensagem?.trim()) return res.status(400).json({ mensagem: 'Mensagem é obrigatória.' });

    const remetente_tipo = req.usuario?.tipo === 'paciente' ? 'Paciente' : 'Medico';
    db.query(
        'INSERT INTO chat_mensagens (pedido_id, remetente_tipo, remetente_id, mensagem) VALUES (?, ?, ?, ?)',
        [id, remetente_tipo, req.usuario?.id, mensagem.trim()],
        (err) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao enviar mensagem.' });
            db.query('SELECT paciente_id FROM pedido_consultas_online WHERE id = ?', [id], (err2, pedidoRows) => {
                if (!err2 && pedidoRows.length && remetente_tipo === 'Medico') {
                    notificarPaciente(pedidoRows[0].paciente_id, id, 'chat', 'O médico respondeu no chat da sua consulta.');
                }
                res.status(201).json({ mensagem: 'Mensagem enviada.' });
            });
        }
    );
};

exports.concluirConsulta = (req, res) => {
    const { id } = req.params;
    const medico_id = req.usuario?.id;
    const { diagnostico, receita } = req.body;

    if (!diagnostico) return res.status(400).json({ mensagem: 'Diagnóstico final é obrigatório.' });
    const receitaLegadaValida = !!(receita?.medicamento && receita?.dosagem);
    const receitaDetalhadaValida = Array.isArray(receita?.medicamentos) && receita.medicamentos.length > 0;

    // Neste fluxo de consulta online, a conclusão deve sempre levar uma receita válida.
    if (!receitaLegadaValida && !receitaDetalhadaValida) {
        return res.status(400).json({ mensagem: 'Adicione pelo menos 1 medicamento válido antes de concluir a consulta.' });
    }
    if (receita?.medicamentos?.length) {
        for (let i = 0; i < receita.medicamentos.length; i += 1) {
            const med = receita.medicamentos[i] || {};
            if (!med.nome_medicamento?.trim()) {
                return res.status(400).json({ mensagem: `Medicamento ${i + 1}: nome do medicamento é obrigatório.` });
            }
            if (!med.dose_por_toma?.trim()) {
                return res.status(400).json({ mensagem: `Medicamento ${i + 1}: dose por toma é obrigatória.` });
            }
            if (!med.frequencia_tipo?.trim()) {
                return res.status(400).json({ mensagem: `Medicamento ${i + 1}: frequência diária é obrigatória.` });
            }
            if (!med.via_administracao?.trim()) {
                return res.status(400).json({ mensagem: `Medicamento ${i + 1}: via de administração é obrigatória.` });
            }
            const qtdMed = Number.parseInt(String(med.quantidade_total ?? ''), 10);
            if (!Number.isFinite(qtdMed) || qtdMed < 1) {
                return res.status(400).json({
                    mensagem: `Medicamento ${i + 1}: indique a quantidade a comprar (inteiro ≥ 1). O servidor não calcula esta quantidade a partir da dose ou dos dias — deve vir do médico.`,
                });
            }
        }
    }

    db.query('SELECT * FROM pedido_consultas_online WHERE id = ?', [id], async (err, pedidoRows) => {
        if (err) return res.status(500).json({ mensagem: 'Erro ao concluir consulta.' });
        if (!pedidoRows.length) return res.status(404).json({ mensagem: 'Pedido não encontrado.' });

        const pedido = pedidoRows[0];

        const continuarConclusao = async (consultaId) => {
                let receitaInfo = null;

                const nomePaciente = await new Promise((resolve) => {
                    db.query('SELECT nome FROM pacientes WHERE id = ?', [pedido.paciente_id], (_e, rows) => {
                        resolve(rows?.[0]?.nome || '');
                    });
                });

                if (receitaLegadaValida) {
                    try {
                        const receitaResult = await new Promise((resolve, reject) => {
                            db.query(
                                `INSERT INTO receitas
                                (consulta_id, paciente_id, medico_id, medicamento, dosagem, instrucoes, status)
                                VALUES (?, ?, ?, ?, ?, ?, ?)`,
                                [
                                    consultaId,
                                    pedido.paciente_id,
                                    medico_id,
                                    receita.medicamento,
                                    receita.dosagem,
                                    receita.instrucoes || '',
                                    'Pendente'
                                ],
                                (insertErr, result) => (insertErr ? reject(insertErr) : resolve(result))
                            );
                        });

                        receitaInfo = { id: receitaResult.insertId, status: 'Pendente' };

                        if (FARMAVIDA_ATIVO && process.env.FARMAVIDA_API) {
                            const bodyLeg = {
                                receita_id: receitaResult.insertId,
                                paciente_id: pedido.paciente_id,
                                paciente: nomePaciente,
                                medicamento: receita.medicamento,
                                dosagem: receita.dosagem,
                                instrucoes: receita.instrucoes || '',
                            };
                            const lid = Number.parseInt(String(receita.medicamento_id || ''), 10);
                            if (Number.isFinite(lid) && lid > 0) bodyLeg.medicamento_id = lid;
                            const qleg = Number.parseInt(String(receita.quantidade ?? 1), 10);
                            bodyLeg.quantidade = Number.isFinite(qleg) && qleg > 0 ? qleg : 1;
                            const resposta = await axios.post(`${process.env.FARMAVIDA_API}/receitas/receber`, bodyLeg);
                            const statusFarma = resposta?.data?.status || 'Pendente';
                            await persistirValoresFarmacia(receitaResult.insertId, resposta);
                            await new Promise((resolve, reject) => {
                                db.query(
                                    'UPDATE receitas SET status = ?, respondida_em = NOW() WHERE id = ?',
                                    [statusFarma, receitaResult.insertId],
                                    (uErr) => (uErr ? reject(uErr) : resolve())
                                );
                            });
                            receitaInfo.status = statusFarma;
                        }
                    } catch (receitaErr) {
                        console.error('Erro ao criar/enviar receita:', receitaErr.message);
                        return res.status(500).json({ mensagem: `Erro ao criar receita: ${receitaErr.message}` });
                    }
                }

                // Novo formato detalhado: múltiplos medicamentos com posologia estruturada.
                if (receitaDetalhadaValida) {
                    try {
                        const primeira = receita.medicamentos[0];
                        const resumoMedicamentos = receita.medicamentos.map((m) => m.nome_medicamento).filter(Boolean).join('; ');

                        const receitaResult = await new Promise((resolve, reject) => {
                            db.query(
                                `INSERT INTO receitas
                                (consulta_id, paciente_id, medico_id, medicamento, dosagem, instrucoes, status)
                                VALUES (?, ?, ?, ?, ?, ?, ?)`,
                                [
                                    consultaId,
                                    pedido.paciente_id,
                                    medico_id,
                                    resumoMedicamentos || 'Receita detalhada',
                                    primeira?.dose_por_toma || primeira?.dose || '',
                                    Array.isArray(receita?.instrucoes_adicionais) ? receita.instrucoes_adicionais.join(' | ') : (receita?.instrucoes_adicionais || ''),
                                    'Pendente'
                                ],
                                (insertErr, result) => (insertErr ? reject(insertErr) : resolve(result))
                            );
                        });

                        const receitaId = receitaResult.insertId;
                        let statusPorLinha = [];
                        let statusAgregadoFarma = 'Pendente';
                        let fvRespostaDetalhe = null;

                        if (FARMAVIDA_ATIVO && process.env.FARMAVIDA_API) {
                            const medicamentosPayload = receita.medicamentos.map((med) => {
                                const qPedido = Number.isFinite(Number(med.quantidade_total))
                                    ? Number(med.quantidade_total)
                                    : 1;
                                const row = {
                                    nome_medicamento: med.nome_medicamento,
                                    dosagem: med.dose_por_toma || med.dose || '',
                                    instrucoes: med.instrucoes_adicionais || '',
                                    quantidade_total: qPedido > 0 ? qPedido : 1,
                                };
                                const mid = Number.parseInt(String(med.medicamento_id || ''), 10);
                                if (Number.isFinite(mid) && mid > 0) row.medicamento_id = mid;
                                const upe = Number.parseInt(String(med.unidades_por_embalagem || ''), 10);
                                if (Number.isFinite(upe) && upe > 1) row.unidades_por_embalagem = upe;
                                return row;
                            });
                            try {
                                fvRespostaDetalhe = await axios.post(`${process.env.FARMAVIDA_API}/receitas/receber`, {
                                    receita_id: receitaId,
                                    paciente_id: pedido.paciente_id,
                                    paciente: nomePaciente,
                                    medicamentos: medicamentosPayload,
                                });
                                statusAgregadoFarma = normalizarStatusFarma(fvRespostaDetalhe?.data?.status);
                                const linhas = Array.isArray(fvRespostaDetalhe?.data?.itens)
                                    ? fvRespostaDetalhe.data.itens
                                    : [];
                                statusPorLinha = receita.medicamentos.map((_, idx) =>
                                    normalizarStatusFarma(linhas[idx]?.status_item || fvRespostaDetalhe?.data?.status));
                            } catch (e) {
                                statusPorLinha = receita.medicamentos.map(() => 'Pendente');
                                fvRespostaDetalhe = null;
                            }
                        } else {
                            statusPorLinha = receita.medicamentos.map(() => 'Pendente');
                        }

                            let idxMed = 0;
                        for (const med of receita.medicamentos) {
                            const statusItem =
                                statusPorLinha[idxMed] ||
                                normalizarStatusFarma(statusAgregadoFarma) ||
                                'Pendente';
                            idxMed += 1;

                            let fvMid = null;
                            const parsed = Number.parseInt(String(med.medicamento_id || ''), 10);
                            if (Number.isFinite(parsed) && parsed > 0) fvMid = parsed;

                            const refFarmaciaId = med.medicamento_ref_farmacia_id != null ? String(med.medicamento_ref_farmacia_id) : null;
                            const refIdParsed = Number.parseInt(String(med.medicamento_ref_id || ''), 10);
                            const refMedId = Number.isFinite(refIdParsed) && refIdParsed > 0 ? refIdParsed : null;

                            const upeLinha = Number.parseInt(String(med.unidades_por_embalagem || ''), 10);
                            const qPed = Number.isFinite(Number(med.quantidade_total)) ? Number(med.quantidade_total) : null;
                            const quantidadeTotalUnidades =
                                Number.isFinite(upeLinha) && upeLinha > 1 && Number.isFinite(qPed) && qPed > 0
                                    ? qPed * upeLinha
                                    : qPed;

                            await new Promise((resolve, reject) => {
                                db.query(
                                    `INSERT INTO receita_medicamentos
                                    (receita_id, nome_medicamento, forma_farmaceutica, dose_por_toma, frequencia_tipo, horarios_dia, hora_especifica, intervalo_horas,
                                    condicao_toma, via_administracao, duracao_dias, quantidade_total, instrucoes_adicionais, status_farmavida,
                                    farmavida_medicamento_id, medicamento_ref_farmacia_id, medicamento_ref_id, unidades_por_embalagem)
                                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                                    [
                                        receitaId,
                                        med.nome_medicamento || '',
                                        med.forma_farmaceutica || null,
                                        med.dose_por_toma || med.dose || null,
                                        med.frequencia_tipo || null,
                                        Array.isArray(med.horarios_dia) ? JSON.stringify(med.horarios_dia) : null,
                                        med.hora_especifica || null,
                                        Number.isFinite(Number(med.intervalo_horas)) ? Number(med.intervalo_horas) : null,
                                        med.condicao_toma || null,
                                        med.via_administracao || null,
                                        Number.isFinite(Number(med.duracao_dias)) ? Number(med.duracao_dias) : null,
                                        quantidadeTotalUnidades,
                                        med.instrucoes_adicionais || '',
                                        statusItem,
                                        fvMid,
                                        refFarmaciaId,
                                        refMedId,
                                        Number.isFinite(upeLinha) && upeLinha > 1 ? upeLinha : null,
                                    ],
                                    (insertErr) => (insertErr ? reject(insertErr) : resolve())
                                );
                            });
                        }

                        if (fvRespostaDetalhe) await persistirValoresFarmacia(receitaId, fvRespostaDetalhe);

                        const statusItens = statusPorLinha;

                        const statusFinal = consolidarStatusReceita(statusItens.length ? statusItens : [statusAgregadoFarma]);
                        await new Promise((resolve, reject) => {
                            db.query(
                                'UPDATE receitas SET status = ?, respondida_em = NOW() WHERE id = ?',
                                [statusFinal, receitaId],
                                (uErr) => (uErr ? reject(uErr) : resolve())
                            );
                        });

                        receitaInfo = { id: receitaId, status: statusFinal, itens: receita.medicamentos.length };
                    } catch (receitaDetalhadaErr) {
                        console.error('Erro ao criar receita detalhada:', receitaDetalhadaErr.message);
                        return res.status(500).json({ mensagem: `Erro ao criar receita detalhada: ${receitaDetalhadaErr.message}` });
                    }
                }

                if (!receitaInfo?.id) {
                    return res.status(500).json({ mensagem: 'Consulta não pode ser concluída sem receita salva.' });
                }

                db.query(
                    `UPDATE pedido_consultas_online
                     SET estado = 'Concluida', diagnostico_final = ?, consulta_id = ?, concluida_em = NOW()
                     WHERE id = ?`,
                    [diagnostico, consultaId, id],
                    (err3) => {
                        if (err3) return res.status(500).json({ mensagem: 'Erro ao finalizar pedido.' });
                        db.query(
                            "UPDATE consultas SET diagnostico=?, observacoes=?, status_online='Encerrada', encerrada_em=NOW() WHERE id=?",
                            [diagnostico, 'Consulta online concluída via chat', consultaId],
                            () => {}
                        );
                        notificarPaciente(pedido.paciente_id, id, 'consulta_concluida', 'A sua consulta foi concluída com diagnóstico e receita.');
                        res.json({ mensagem: `Consulta concluída com sucesso. Receita #${receitaInfo.id} salva.`, consulta_id: consultaId, receita: receitaInfo });
                    }
                );
        };

        if (pedido.consulta_id) {
            continuarConclusao(pedido.consulta_id);
            return;
        }

        db.query(
            'INSERT INTO consultas (paciente_id, medico_id, data_consulta, diagnostico, observacoes) VALUES (?, ?, NOW(), ?, ?)',
            [pedido.paciente_id, medico_id, diagnostico, 'Consulta online concluída via chat'],
            async (err2, consultaResult) => {
                if (err2) return res.status(500).json({ mensagem: 'Erro ao gerar consulta.' });
                continuarConclusao(consultaResult.insertId);
            }
        );
    });
};

exports.listarNotificacoesPaciente = (req, res) => {
    if (req.usuario?.tipo !== 'paciente') {
        return res.status(403).json({ mensagem: 'Acesso negado.' });
    }
    db.query(
        `SELECT id, pedido_id, tipo, mensagem, lida, criado_em
         FROM notificacoes
         WHERE paciente_id = ?
         ORDER BY criado_em DESC
         LIMIT 50`,
        [req.usuario.id],
        (err, rows) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao listar notificações.' });
            res.json(rows);
        }
    );
};
