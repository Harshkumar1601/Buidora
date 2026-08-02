const express = require('express');
const router = express.Router();
router.get('/', (req, res) => {
  res.json({ success: true, message: 'Material routes active (Phase 4)' });
});
module.exports = router;
