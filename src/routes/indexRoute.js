const express = require('express');

const router = express.Router();

const meetingManager = require('./meetingManager.route')
const meetingCategory = require('./meetingCategory.route')
const page = require('./page.route')

router.use('/meetingManager',meetingManager);
router.use('/meetingCategory',meetingCategory);
router.use('/page',page);

module.exports = router;