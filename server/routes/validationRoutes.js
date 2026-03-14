const express = require('express');
const { runValidation, getValidationByFileId } = require('../controllers/validationController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);
router.post('/run', runValidation);
router.get('/:fileId', getValidationByFileId);

module.exports = router;