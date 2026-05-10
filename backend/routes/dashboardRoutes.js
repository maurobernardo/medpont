const express = require('express');
const router = express.Router();
const auth = require('../middlewares/authMiddleware');
const controller = require('../controllers/dashboardController');

router.get('/indicadores', auth, controller.indicadoresTempoReal);

module.exports = router;
