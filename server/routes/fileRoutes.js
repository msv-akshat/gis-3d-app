const express = require('express');
const { uploadFile, getFiles, getFileById, getFileProgress, downloadFile, deleteFile, updateFilePlacement } = require('../controllers/fileController');
const { protect } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

const router = express.Router();

router.use(protect);
router.post('/upload', upload.single('file'), uploadFile);
router.get('/', getFiles);
router.get('/:id/progress', getFileProgress);
router.get('/:id/download', downloadFile);
router.put('/:id/placement', updateFilePlacement);
router.delete('/:id', deleteFile);
router.get('/:id', getFileById);

module.exports = router;