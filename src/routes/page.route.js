const express = require('express');

const page= require('../controllers/page.controller');

const router = express.Router();

router.post('/addPage',page.addPage);

router.post('/getAllPage',page.getAllPage);

router.post('/getPage',page.getPage);

router.patch('/updatePage',page.updatePage);

router.post('/copyPage',page.copyPage);

router.delete('/deletePage/:id',page.deletePage);

router.post('/saveLastOpenedPage', page.saveLastOpenedPage);

module.exports = router;    