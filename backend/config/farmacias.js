require('dotenv').config();

const envApi = (keys) => {
    for (const k of keys) {
        const v = process.env[k];
        if (v != null && String(v).trim()) return String(v).trim().replace(/\/$/, '');
    }
    return '';
};

const envToken = (keys) => {
    for (const k of keys) {
        const v = process.env[k];
        if (v != null && String(v).trim()) return String(v).trim();
    }
    return '';
};

/** Metadados fixos das farmácias parceiras (contacto, cor UI). APIs e tokens vêm do .env. */
module.exports = [
    {
        id: 'farmavida',
        nome: 'FarmaVida',
        cor: '#FF38AC',
        api: envApi(['FARMAVIDA_API', 'FARMACIA_FARMAVIDA_API']),
        token: envToken(['FARMAVIDA_TOKEN', 'FARMACIA_FARMAVIDA_TOKEN', 'MEDPONT_INTEGRATION_TOKEN']),
        endereco: 'Pontagea, Beira',
        telefone: '+258 84 000 0001',
    },
    {
        id: 'miqdada',
        nome: 'Farmácia Miqdada',
        cor: '#2563eb',
        api: envApi(['MIQDADA_API', 'FARMACIA_MIQDADA_API']),
        token: envToken(['MIQDADA_TOKEN', 'FARMACIA_MIQDADA_TOKEN', 'MEDPONT_INTEGRATION_TOKEN']),
        endereco: 'Rua Alfredo Lawley, Talhão nº 1, Bairro do Esturro, Beira',
        telefone: '+258 87 606 3201',
    },
    {
        id: 'crystal',
        nome: 'Farmácia Crystal',
        cor: '#0d9488',
        api: envApi(['CRYSTAL_API', 'FARMACIA_CRYSTAL_API']),
        token: envToken(['CRYSTAL_TOKEN', 'FARMACIA_CRYSTAL_TOKEN', 'MEDPONT_INTEGRATION_TOKEN']),
        endereco: 'Rua da Madeira, nº 502/524-A, Bairro Maquinino, Beira',
        telefone: '+258 84 308 0786',
    },
    {
        id: 'beijaflor',
        nome: 'Farmácia Beija Flor',
        cor: '#ca8a04',
        api: envApi(['BEIJAFLOR_API', 'FARMACIA_BEIJAFLOR_API']),
        token: envToken(['BEIJAFLOR_TOKEN', 'FARMACIA_BEIJAFLOR_TOKEN', 'MEDPONT_INTEGRATION_TOKEN']),
        endereco: 'Rua Correia De Brito, 1515, Beira',
        telefone: '+258 87 842 4070',
    },
    {
        id: 'premium',
        nome: 'Farmácia Premium',
        cor: '#7c3aed',
        api: envApi(['PREMIUM_API', 'FARMACIA_PREMIUM_API']),
        token: envToken(['PREMIUM_TOKEN', 'FARMACIA_PREMIUM_TOKEN', 'MEDPONT_INTEGRATION_TOKEN']),
        endereco: 'Rua Pedro Álvares Cabral, Beira',
        telefone: '+258 84 705 0957',
    },
];

module.exports.farmaciaMetaPorId = function farmaciaMetaPorId(id) {
    const sid = String(id || '').trim();
    return module.exports.find((f) => f.id === sid) || null;
};
