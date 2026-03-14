const express = require('express');
const { getReportsByFileId } = require('../controllers/reportController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);
router.get('/:fileId', getReportsByFileId);

module.exports = router;