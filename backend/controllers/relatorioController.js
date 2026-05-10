const db = require('../config/db');

exports.pacientesAtendidosPorPeriodo = (req, res) => {
    const { inicio, fim } = req.query;
    if (!inicio || !fim) {
        return res.status(400).json({ mensagem: 'Parâmetros inicio e fim são obrigatórios.' });
    }

    db.query(
        `SELECT DATE(c.data_consulta) AS data, COUNT(DISTINCT c.paciente_id) AS total_pacientes
         FROM consultas c
         WHERE DATE(c.data_consulta) BETWEEN ? AND ?
         GROUP BY DATE(c.data_consulta)
         ORDER BY DATE(c.data_consulta) ASC`,
        [inicio, fim],
        (err, rows) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao gerar relatório de pacientes.' });
            res.json(rows);
        }
    );
};

exports.medicamentosMaisPrescritos = (req, res) => {
    const { inicio, fim } = req.query;
    if (!inicio || !fim) {
        return res.status(400).json({ mensagem: 'Parâmetros inicio e fim são obrigatórios.' });
    }

    db.query(
        `SELECT medicamento, COUNT(*) AS total
         FROM receitas
         WHERE DATE(enviada_em) BETWEEN ? AND ?
         GROUP BY medicamento
         ORDER BY total DESC
         LIMIT 20`,
        [inicio, fim],
        (err, rows) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao gerar relatório de medicamentos.' });
            res.json(rows);
        }
    );
};
