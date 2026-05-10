const receitaController = require('../controllers/receitaController');

const iniciarSincronizacaoAutomatica = () => {
    const ativo = String(process.env.FARMAVIDA_ENABLED || '').toLowerCase() === 'true';
    if (!ativo) {
        console.log('Sincronizacao FarmaVida desativada (FARMAVIDA_ENABLED != true).');
        return;
    }

    const intervaloMs = Number(process.env.FARMAVIDA_SYNC_MS || 60000);

    setInterval(async () => {
        try {
            await receitaController.reenviarPendentesInterno();
        } catch (err) {
            console.error('Erro na sincronizacao automatica FarmaVida:', err.message);
        }
    }, intervaloMs);
};

module.exports = { iniciarSincronizacaoAutomatica };
