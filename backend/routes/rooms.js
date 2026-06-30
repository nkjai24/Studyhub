const express = require('express');
const router = express.Router();
const roomController = require('../controllers/roomController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.post('/', roomController.createRoom);
router.get('/', roomController.getRooms);
router.post('/:id/join', roomController.joinRoom);

module.exports = router;
