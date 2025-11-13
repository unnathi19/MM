const express = require('express');

const meetingManager = require('../controllers/meetingManager.controller');

const router = express.Router();

router.post('/getAllEvents', meetingManager.getAllEvents);

router.get('/getEvent/:id', meetingManager.getEvent);

router.post('/addEvent', meetingManager.addEvent);

router.put('/cancelOccurrence/:id', meetingManager.cancelOccurrence);

// For cancelling a specific occurrence in a recurring meeting
router.put('/cancelOccurrence/:id/:meetingInstanceId', meetingManager.cancelOccurrence);

router.post('/getAvailableAttendees', meetingManager.getAvailableAttendees);

router.get('/getCategories', meetingManager.getCategories);

router.post('/addCategory', meetingManager.addCategory);

router.patch("/updateCategory",meetingManager.updateCategory)

router.delete('/deleteCategory/:id', meetingManager.deleteCategory);

router.patch('/updateMeeting/:id', meetingManager.updateMeeting);

router.patch('/updateAllMeetings/:id', meetingManager.updateAllMeetings);

router.put('/updateMom/:id', meetingManager.updateMom);

module.exports = router;    