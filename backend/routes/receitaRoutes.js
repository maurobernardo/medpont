const express = require('express');
const router = express.Router();
const receitaController = require('../controllers/receitaController');
const auth = require('../middlewares/authMiddleware');

router.get('/', auth, receitaController.listar);
router.get('/debug/ultima', auth, receitaController.debugUltima);
router.get('/paciente/:paciente_id', auth, receitaController.buscarPorPaciente);
router.get('/:id/opcoes-farmacias', auth, receitaController.opcoesFarmaciasReceita);
router.post('/:id/pagar-farmavida', auth, receitaController.pagarFarmavidaReceita);
router.get('/:id/recibo-pdf', auth, receitaController.reciboPagamentoPdf);
router.get('/:id', auth, receitaController.buscarPorId);
router.post('/', auth, receitaController.criar);
router.put('/:id/status', auth, receitaController.actualizarStatus);
router.post('/reenviar-pendentes', auth, receitaController.reenviarPendentes);

module.exports = router;