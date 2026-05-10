const { findBestMatch } = require('string-similarity');

function normalizar(texto) {
    return String(texto || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function encontrarMedicamento(nomeMedico, listaMedicamentos) {
    const lista = Array.isArray(listaMedicamentos) ? listaMedicamentos : [];
    if (!lista.length) return null;
    const nomeNorm = normalizar(nomeMedico);
    if (!nomeNorm) return null;
    const nomes = lista.map((m) => normalizar(m.nome));
    if (!nomes.some((n) => n.length > 0)) return null;
    try {
        const resultado = findBestMatch(nomeNorm, nomes);
        if (resultado.bestMatch.rating >= 0.75) {
            return lista[resultado.bestMatchIndex];
        }
    } catch {
        return null;
    }
    const parcial = lista.find((m) => {
        const nn = normalizar(m.nome);
        if (!nn || !nomeNorm) return false;
        return nn.includes(nomeNorm) || nomeNorm.includes(nn);
    });
    return parcial || null;
}

module.exports = { encontrarMedicamento, normalizar };
