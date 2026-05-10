const express = require('express');
const router = express.Router();
const consultaController = require('../controllers/consultaController');
const auth = require('../middlewares/authMiddleware');

router.get('/', auth, consultaController.listar);
router.get('/fila/triagem', auth, consultaController.filaAtendimento);
router.get('/paciente/:paciente_id', auth, consultaController.buscarPorPaciente);
router.get('/:id/sala', auth, consultaController.salaOnline);
router.get('/:id/mensagens', auth, consultaController.mensagensSala);
router.get('/:id', auth, consultaController.buscarPorId);
router.patch('/:id/encerrar', auth, consultaController.encerrar);
router.patch('/:id/no-show', auth, consultaController.marcarNoShow);
router.post('/:id/reagendar', auth, consultaController.reagendar);
router.post('/', auth, consultaController.criar);
router.put('/:id', auth, consultaController.actualizar);
router.delete('/:id', auth, consultaController.eliminar);

module.exports = router;