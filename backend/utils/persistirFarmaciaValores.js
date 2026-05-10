const db = require('../config/db');

/**
 * Grava valor total (receitas) e valores por linha (receita_medicamentos)
 * a partir da resposta JSON de POST FarmaVida /receitas/receber.
 */
function persistirValoresFarmacia(receitaId, respostaFv) {
    return new Promise((resolve) => {
        if (receitaId == null) return resolve();
        // Aceita ambos os formatos:
        // - { data: { valor_total_mzn, moeda, itens } }  (forma antiga)
        // - { valor_total_mzn, moeda, itens }           (forma atual vinda das farmácias)
        const d = respostaFv?.data || respostaFv;
        if (!d) return resolve();

        const runLineUpdates = () => {
            const linhas = Array.isArray(d.itens) ? d.itens : [];
            if (!linhas.length) return resolve();
            db.query(
                'SELECT id FROM receita_medicamentos WHERE receita_id = ? ORDER BY id ASC',
                [receitaId],
                (e2, rmeds) => {
                    if (e2 || !rmeds?.length) return resolve();
                    let left = rmeds.length;
                    const tick = () => {
                        left -= 1;
                        if (left <= 0) resolve();
                    };
                    rmeds.forEach((row, idx) => {
                        const it = linhas[idx];
                        if (!it) {
                            tick();
                            return;
                        }
                        const pu = Number(it.preco_unitario_mzn);
                        const sub = Number(it.subtotal_mzn);
                        const rawQv = it.quantidade_valorada;
                        const qv =
                            rawQv != null && rawQv !== '' && Number.isFinite(Number(rawQv))
                                ? Number(rawQv)
                                : null;
                        db.query(
                            `UPDATE receita_medicamentos SET preco_unitario_estimado = ?, subtotal_estimado = ?, quantidade_valorada = ?
                             WHERE id = ?`,
                            [
                                Number.isFinite(pu) ? pu : null,
                                Number.isFinite(sub) ? sub : null,
                                qv,
                                row.id,
                            ],
                            () => tick()
                        );
                    });
                }
            );
        };

        const total = Number(d.valor_total_mzn);
        if (Number.isFinite(total)) {
            db.query(
                'UPDATE receitas SET valor_estimado_farmacia = ?, moeda_estimativa = ? WHERE id = ?',
                [total, d.moeda || 'MZN', receitaId],
                (e) => {
                    if (e) console.error('[FarmaVida] persistir total farmácia', e.message);
                    runLineUpdates();
                }
            );
        } else {
            runLineUpdates();
        }
    });
}

module.exports = { persistirValoresFarmacia };
