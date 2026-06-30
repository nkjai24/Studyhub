const express = require('express');
const router = express.Router();
const inviteController = require('../controllers/inviteController');

router.post('/request', inviteController.requestInvite);

module.exports = router;
