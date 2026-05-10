const express = require('express');
const router = express.Router();
const auth = require('../middlewares/authMiddleware');
const controller = require('../controllers/relatorioController');

router.get('/pacientes-atendidos', auth, controller.pacientesAtendidosPorPeriodo);
router.get('/medicamentos-prescritos', auth, controller.medicamentosMaisPrescritos);

module.exports = router;
