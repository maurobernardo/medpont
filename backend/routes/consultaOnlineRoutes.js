const express = require('express');
const router = express.Router();
const auth = require('../middlewares/authMiddleware');
const controller = require('../controllers/consultaOnlineController');

router.post('/pedidos', auth, controller.criarPedido);
router.post('/triagem/sugerir', auth, controller.sugerirTriagem);
router.get('/pedidos/me', auth, controller.listarPedidosPaciente);
router.get('/pedidos/pendentes', auth, controller.listarPendentesMedico);
router.get('/pedidos/presenciais', auth, controller.listarPresenciais);
router.post('/pedidos/:id/iniciar', auth, controller.iniciarAtendimento);
router.get('/pedidos/:id/chat', auth, controller.listarMensagens);
router.post('/pedidos/:id/chat', auth, controller.enviarMensagem);
router.get('/pedidos/:id/anexos', auth, controller.listarAnexosPedido);
router.post('/pedidos/:id/anexos', auth, controller.uploadAnexoPedido);
router.post('/pedidos/:id/concluir', auth, controller.concluirConsulta);
router.get('/notificacoes/me', auth, controller.listarNotificacoesPaciente);

module.exports = router;
