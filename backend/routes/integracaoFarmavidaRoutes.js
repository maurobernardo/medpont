const express = require('express');
const router = express.Router();
const auth = require('../middlewares/authMiddleware');
const integracaoFarmavidaController = require('../controllers/integracaoFarmavidaController');

// Sem JWT: farmácia chama de servidor a servidor (opcional: header X-Integration-Token).
router.post('/dispensacao', integracaoFarmavidaController.confirmarDispensacao);

// Catálogo FarmaVida para o médico prescrever com medicamento_id.
router.get('/medicamentos-catalogo', auth, integracaoFarmavidaController.catalogoMedicamentos);

module.exports = router;
