const express = require('express');
const router = express.Router();
const pacienteController = require('../controllers/pacienteController');
const auth = require('../middlewares/authMiddleware');

// Rotas públicas (sem token)
router.post('/cadastro', pacienteController.cadastro);
router.post('/login', pacienteController.loginPaciente);

// Rotas protegidas
router.get('/', auth, pacienteController.listar);
router.get('/pesquisar', auth, pacienteController.buscarPorNome);
router.get('/minhas-consultas', auth, pacienteController.minhasConsultas);
router.get('/minhas-receitas', auth, pacienteController.minhasReceitas);
router.get('/:id/alergias', auth, pacienteController.listarAlergiasEstruturadas);
router.post('/:id/alergias', auth, pacienteController.adicionarAlergiaEstruturada);
router.delete('/:id/alergias/:alergiaId', auth, pacienteController.removerAlergiaEstruturada);
router.get('/:id/medicacao-ativa', auth, pacienteController.listarMedicacaoAtiva);
router.post('/:id/medicacao-ativa', auth, pacienteController.adicionarMedicacaoAtiva);
router.delete('/:id/medicacao-ativa/:medId', auth, pacienteController.removerMedicacaoAtiva);
router.get('/:id', auth, pacienteController.buscarPorId);
router.post('/', auth, pacienteController.criar);
router.put('/:id', auth, pacienteController.actualizar);
router.delete('/:id', auth, pacienteController.eliminar);

module.exports = router;