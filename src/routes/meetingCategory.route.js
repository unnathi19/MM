const express = require('express');

const meetingCategory= require('../controllers/meetingCategory.controller');

const router = express.Router();

router.post('/addMeetingCategory', meetingCategory.addMeetingCategory);

router.patch('/updateMeetingCategory', meetingCategory.updateMeetingCategory);
router.patch('/updateCategoryOrder', meetingCategory.updateCategoryOrder);

router.post('/getMeetingCategory', meetingCategory.getMeetingCategory);

router.delete('/deleteMeetingCategory/:id',meetingCategory.deleteMeetingCategory)

router.post('/addMeetingSection', meetingCategory.addMeetingSection);

router.post('/getMeetingSection',meetingCategory.getMeetingSection);

router.patch('/updateMeetingSection', meetingCategory.updateMeetingSection);

router.delete('/deleteMeetingSection/:id',meetingCategory.deleteMeetingSection)

router.get('/getTemplate',meetingCategory.getTemplate);

module.exports = router;    