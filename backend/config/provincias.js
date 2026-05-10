const DISTRITOS_SOFALA = [
    'Beira',
    'Búzi',
    'Caia',
    'Chemba',
    'Cheringoma',
    'Chibabava',
    'Dondo',
    'Gorongosa',
    'Machanga',
    'Marínguè',
    'Marromeu',
    'Muanza',
    'Nhamatanda'
];

const distritoValido = (distrito) => {
    if (!distrito || typeof distrito !== 'string') return false;
    return DISTRITOS_SOFALA.includes(distrito.trim());
};

module.exports = { DISTRITOS_SOFALA, distritoValido };
