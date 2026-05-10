const axios = require('axios');
const db = require('../config/db');
const { farmaciasAtivas } = require('../config/farmaciasParceiras');

const normalizar = (s) => String(s || '').trim();

const dbQuery = (sql, params = []) =>
    new Promise((resolve, reject) => {
        db.query(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
    });

const farmaciaHospitalarInternaId = () => String(process.env.FARMACIA_HOSPITALAR_INTERNA_ID || 'medpont_hospital').trim();
const farmaciaHospitalarInternaNome = () =>
    String(process.env.FARMACIA_HOSPITALAR_INTERNA_NOME || 'Farmácia Hospitalar (interna)').trim();
const taxaModeradora = () => Number.parseFloat(String(process.env.FARMACIA_PUBLICA_TAXA_MODERADORA || '5'));

exports.catalogoMedicamentos = async (req, res) => {
    try {
        const ativas = farmaciasAtivas();

        let internos = [];
        try {
            const rows = await dbQuery(
                `SELECT id, nome, quantidade, preco_referencia, forma_farmaceutica, dosagem
                 FROM farmacia_hospitalar_medicamentos
                 WHERE ativo = 1 AND quantidade > 0`,
                []
            );
            const fid = farmaciaHospitalarInternaId();
            const fnome = farmaciaHospitalarInternaNome();
            internos = (Array.isArray(rows) ? rows : []).map((m) => {
                const ref = m.preco_referencia != null && m.preco_referencia !== '' ? Number(m.preco_referencia) : taxaModeradora();
                const preco = Number.isFinite(ref) ? ref : taxaModeradora();
                const extras = [m.forma_farmaceutica, m.dosagem].filter(Boolean).join(' ');
                return {
                    farmacia_id: fid,
                    farmacia_nome: fnome,
                    id: m.id,
                    nome: extras ? `${normalizar(m.nome)} (${extras})` : normalizar(m.nome),
                    preco,
                    quantidade: m.quantidade ?? 0,
                    disponivel: true,
                    unidades_por_embalagem: 1,
                    farmacia_hospitalar_interna: true,
                };
            });
        } catch {
            internos = [];
        }

        if (!ativas.length && !internos.length) return res.json([]);

        const respostas = ativas.length
            ? await Promise.all(
            ativas.map(async (f) => {
                try {
                    const r = await axios.get(f.catalogoUrl, { timeout: 15000 });
                    const lista = Array.isArray(r.data) ? r.data : [];
                    return lista.map((m) => ({
                        farmacia_id: f.id,
                        farmacia_nome: f.nome,
                        id: m?.id,
                        nome: normalizar(m?.nome),
                        preco: m?.preco ?? null,
                        quantidade: m?.quantidade ?? null,
                        disponivel: m?.disponivel ?? null,
                        unidades_por_embalagem: m?.unidades_por_embalagem ?? null,
                    }));
                } catch {
                    return [];
                }
            })
            )
            : [];

        const flat = [...internos, ...respostas.flat()].filter((x) => x?.nome);
        // Ordenação default para UI: nome ASC, e dentro do nome por preço ASC.
        flat.sort((a, b) => {
            const an = String(a.nome || '').localeCompare(String(b.nome || ''), 'pt', { sensitivity: 'base' });
            if (an !== 0) return an;
            const ap = Number(a.preco);
            const bp = Number(b.preco);
            if (!Number.isFinite(ap) && !Number.isFinite(bp)) return 0;
            if (!Number.isFinite(ap)) return 1;
            if (!Number.isFinite(bp)) return -1;
            return ap - bp;
        });

        return res.json(flat);
    } catch (e) {
        return res.status(500).json({ mensagem: 'Erro ao carregar catálogo das farmácias.' });
    }
};

