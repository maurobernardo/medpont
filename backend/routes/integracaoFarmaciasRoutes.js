const express = require('express');
const router = express.Router();
const auth = require('../middlewares/authMiddleware');
const integracaoFarmaciasController = require('../controllers/integracaoFarmaciasController');

// Catálogo agregado (5 farmácias) para prescrição com referência por farmácia+id.
router.get('/medicamentos-catalogo', auth, integracaoFarmaciasController.catalogoMedicamentos);

module.exports = router;

