const express = require('express');
const router = express.Router();
router.post('/chat', (req, res) => {
  res.json({ success: true, message: 'AI routes active (Phase 7)' });
});
module.exports = router;
