const express = require('express');
const router = express.Router();
const auth = require('../middlewares/authMiddleware');
const controller = require('../controllers/farmaciaHospitalarController');

router.get('/movimentos', auth, controller.listarMovimentos);
router.get('/medicamentos', auth, controller.listar);
router.post('/medicamentos', auth, controller.criar);
router.put('/medicamentos/:id', auth, controller.actualizar);
router.delete('/medicamentos/:id', auth, controller.eliminar);

module.exports = router;

