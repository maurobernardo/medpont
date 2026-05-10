const axios = require('axios');
const db = require('../config/db');

/** Lista medicamentos públicos FarmaVida para prescrição (requer JWT staff). */
exports.catalogoMedicamentos = async (req, res) => {
    const ativo = String(process.env.FARMAVIDA_ENABLED || '').toLowerCase() === 'true';
    const base = process.env.FARMAVIDA_API;
    if (!ativo || !base) {
        return res.json([]);
    }
    try {
        const url = `${String(base).replace(/\/$/, '')}/loja/medicamentos`;
        const r = await axios.get(url, { timeout: 12000 });
        const list = Array.isArray(r.data) ? r.data : [];
        const slim = list.map((m) => {
            const upe = m.unidades_por_embalagem;
            const n = Number(upe);
            return {
                id: m.id,
                nome: m.nome || '',
                quantidade: Number(m.quantidade ?? 0),
                preco: m.preco,
                disponivel: m.disponivel,
                principio_activo: m.principio_activo,
                unidades_por_embalagem: Number.isFinite(n) && n > 1 ? n : null,
            };
        });
        return res.json(slim);
    } catch (err) {
        console.error('[integração FarmaVida] catálogo:', err.response?.data || err.message);
        return res.status(502).json({
            mensagem: 'Não foi possível obter o catálogo do FarmaVida.',
            detalhe: err.response?.data?.mensagem || err.message,
        });
    }
};

const tokenValido = (req) => {
    const esperado = process.env.FARMAVIDA_CALLBACK_TOKEN;
    if (!esperado || !String(esperado).trim()) return true;
    const recebido = req.headers['x-integration-token'];
    return recebido === esperado;
};

/**
 * Chamado pelo FarmaVida após dispensação (POST JSON).
 * Body: { receita_id, status?, observacao? }
 * receita_id = ID da receita no MedPont (o mesmo enviado em /receitas/receber).
 */
exports.confirmarDispensacao = (req, res) => {
    if (!tokenValido(req)) {
        return res.status(401).json({ mensagem: 'Token de integração inválido.' });
    }

    const { receita_id, status, observacao } = req.body || {};
    if (receita_id === undefined || receita_id === null || receita_id === '') {
        return res.status(400).json({ mensagem: 'receita_id é obrigatório.' });
    }

    const id = Number.parseInt(String(receita_id), 10);
    if (!Number.isFinite(id) || id <= 0) {
        return res.status(400).json({ mensagem: 'receita_id deve ser o ID numérico da receita no MedPont.' });
    }

    const st = (status || 'Dispensado').trim();
    const permitidos = ['Pendente', 'Disponivel', 'Parcial', 'Indisponivel', 'Dispensado'];
    if (!permitidos.includes(st)) {
        return res.status(400).json({ mensagem: `Status inválido. Use: ${permitidos.join(', ')}.` });
    }

    db.query('UPDATE receitas SET status = ?, respondida_em = NOW() WHERE id = ?', [st, id], (err, resultado) => {
        if (err) {
            console.error('[FarmaVida->MedPont] UPDATE receitas:', err.message);
            return res.status(500).json({ mensagem: 'Erro ao actualizar receita no MedPont.' });
        }
        if (!resultado.affectedRows) {
            return res.status(404).json({ mensagem: 'Receita não encontrada no MedPont.' });
        }

        const statusItem = st === 'Dispensado' ? 'Dispensado' : st;
        db.query(
            'UPDATE receita_medicamentos SET status_farmavida = ? WHERE receita_id = ?',
            [statusItem, id],
            (e2) => {
                if (e2) console.error('[FarmaVida->MedPont] UPDATE receita_medicamentos:', e2.message);
            }
        );

        console.log(`[FarmaVida->MedPont] Receita ${id} -> ${st}${observacao ? ` (${observacao})` : ''}`);
        return res.json({
            mensagem: 'Estado sincronizado.',
            receita_id: id,
            status: st,
        });
    });
};
