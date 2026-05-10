const express = require('express');
const router = express.Router();
const auth = require('../middlewares/authMiddleware');
const controller = require('../controllers/ehrController');

router.get('/pacientes/:pacienteId/episodios', auth, controller.listarEpisodiosPaciente);
router.post('/pacientes/:pacienteId/episodios', auth, controller.criarEpisodioPaciente);

router.get('/episodios/:episodioId/evolucoes', auth, controller.listarEvolucoes);
router.post('/episodios/:episodioId/evolucoes', auth, controller.criarEvolucao);

router.get('/episodios/:episodioId/sinais-vitais', auth, controller.listarSinaisVitais);
router.post('/episodios/:episodioId/sinais-vitais', auth, controller.registarSinaisVitais);

router.get('/episodios/:episodioId/anexos', auth, controller.listarAnexos);
router.post('/episodios/:episodioId/anexos', auth, controller.criarAnexo);

router.get('/episodios/:episodioId/exames', auth, controller.listarExamesPedidos);
router.post('/episodios/:episodioId/exames', auth, controller.criarExamePedido);
router.get('/exames/:pedidoId/resultados', auth, controller.listarExameResultados);
router.post('/exames/:pedidoId/resultados', auth, controller.registarExameResultado);

module.exports = router;

