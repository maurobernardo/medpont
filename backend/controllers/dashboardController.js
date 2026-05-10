const db = require('../config/db');

exports.indicadoresTempoReal = (req, res) => {
    const sql = `
        SELECT
            (SELECT COUNT(*) FROM pacientes) AS total_pacientes,
            (SELECT COUNT(*) FROM consultas WHERE DATE(data_consulta) = CURDATE()) AS consultas_do_dia,
            (SELECT COUNT(*) FROM receitas WHERE DATE(enviada_em) = CURDATE()) AS receitas_emitidas,
            (SELECT COUNT(*) FROM pedido_consultas_online WHERE estado IN ('Pendente', 'Em atendimento')) AS pedidos_pendentes,
            (SELECT COUNT(*) FROM pedido_consultas_online WHERE estado IN ('Pendente', 'Em atendimento') AND nivel_urgencia IN ('Alta', 'Critica')) AS pedidos_urgentes
    `;
    db.query(sql, (err, rows) => {
        if (err) return res.status(500).json({ mensagem: 'Erro ao carregar indicadores.' });
        res.json(rows[0]);
    });
};
