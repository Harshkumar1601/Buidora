const express = require('express');
const router = express.Router();
router.get('/', (req, res) => {
  res.json({ success: true, message: 'Notification routes active (Phase 6)' });
});
module.exports = router;
