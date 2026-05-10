require('dotenv').config();

const bool = (v, d = false) => {
    if (v == null || v === '') return d;
    return String(v).toLowerCase() === 'true';
};

const normalizarBase = (url) => String(url || '').trim().replace(/\/$/, '');

const ler = (prefixo, fallback = {}) => {
    const base = normalizarBase(process.env[`${prefixo}_API`] || fallback.base || '');
    const ativa = bool(process.env[`${prefixo}_ENABLED`], Boolean(base));
    const nome = (process.env[`${prefixo}_NOME`] || fallback.nome || prefixo).trim();
    const id = (process.env[`${prefixo}_ID`] || fallback.id || prefixo.toLowerCase()).trim();
    const heuristicaHospital = /hospital|public/i.test(`${id} ${nome}`);
    return {
        id,
        nome,
        base,
        ativa: ativa && Boolean(base),
        token: (process.env[`${prefixo}_TOKEN`] || process.env.MEDPONT_INTEGRATION_TOKEN || process.env.FARMAVIDA_CALLBACK_TOKEN || '').trim(),
        publica: bool(process.env[`${prefixo}_PUBLICA`], Boolean(fallback.publica || heuristicaHospital)),
        hospitalar: bool(process.env[`${prefixo}_HOSPITALAR`], Boolean(fallback.hospitalar || heuristicaHospital)),
    };
};

const defaults = [
    ler('FARMACIA_FARMAVIDA', { id: 'farmavida', nome: 'FarmaVida', base: process.env.FARMAVIDA_API }),
    ler('FARMACIA_MIQDADA', { id: 'miqdada', nome: 'Farmácia MIQDADA', base: 'http://localhost:5100/api' }),
    ler('FARMACIA_CRYSTAL', { id: 'crystal', nome: 'Farmácia Crystal', base: 'http://localhost:5200/api' }),
    ler('FARMACIA_BEIJAFLOR', { id: 'beijaflor', nome: 'Farmácia Beija Flor', base: 'http://localhost:5300/api' }),
    ler('FARMACIA_PREMIUM', { id: 'premium', nome: 'Farmácia Premium Beira', base: 'http://localhost:5400/api' }),
];

const farmaciasAtivas = () =>
    defaults
        .filter((f) => f.ativa)
        .map((f) => ({
            ...f,
            catalogoUrl: `${f.base}/loja/medicamentos`,
            receberReceitaUrl: `${f.base}/receitas/receber`,
            pagarReceitaUrl: `${f.base}/integracao/medpont/pagamento-receita`,
        }));

const farmaciaPorId = (id) => farmaciasAtivas().find((f) => f.id === String(id || '').trim());

module.exports = { farmaciasAtivas, farmaciaPorId };
