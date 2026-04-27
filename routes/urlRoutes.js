const express = require('express');
const router = express.Router();
const {
  shortenUrl,
  getUserLinks,
  getAnalytics,
  getDashboardStats,
  deleteUrl,
  generateQR
} = require('../controllers/urlController');
const auth = require('../middleware/auth');

router.post('/shorten', auth, shortenUrl);
router.get('/user-links', auth, getUserLinks);
router.get('/stats', auth, getDashboardStats);
router.get('/analytics/:id', auth, getAnalytics);
router.get('/qr/:id', auth, generateQR);
router.delete('/:id', auth, deleteUrl);

module.exports = router;
