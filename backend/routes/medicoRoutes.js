const express = require('express');
const router = express.Router();
const medicoController = require('../controllers/medicoController');
const auth = require('../middlewares/authMiddleware');

router.get('/', auth, medicoController.listar);
router.get('/:id', auth, medicoController.buscarPorId);
router.post('/', auth, medicoController.criar);
router.put('/:id', auth, medicoController.actualizar);
router.delete('/:id', auth, medicoController.eliminar);

module.exports = router;