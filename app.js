const express = require('express');
const morgan = require('morgan');
const cors = require('cors');
const http = require('http');
const path = require('path');
const socketIO = require('socket.io');
require('dotenv').config();
const { sequelize } = require('./src/database/database');
const mainRouter = require("./src/routes/indexRoute");
const { configurations } = require("./src/config/config");
const { folderExist } = require("./src/util/createFolder");
folderExist();
const app = express();

const server = http.createServer(app);

const io = socketIO(server, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST']
    }
});

module.exports = { server, io };

app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ limit: '100mb', extended: true }));
 
app.use(cors({ origin: "*", exposedHeaders: ['X-Original-Name'] }));

morgan.token('body', (req) => JSON.stringify(req.body));

app.use('/api/v1', mainRouter);
app.use('/uploadDocuments/shipment', express.static(path.join(__dirname, 'uploadDocuments', 'shipment')));
app.use('/uploadDocuments/repairAttachment', express.static(path.join(__dirname, 'uploadDocuments', 'repairAttachment')));
app.use('/uploadDocuments/travel', express.static(path.join(__dirname, 'uploadDocuments', 'travel')));
app.use(express.static(path.join(__dirname, 'uploadDocuments', 'techManual')));
app.use(express.static(path.join(__dirname, 'uploadDocuments', 'calibrationEntries')));
app.use(express.static(path.join(__dirname, 'uploadDocuments', 'mteAttachments')));
app.use(express.static(path.join(__dirname, 'uploadDocuments', 'repairAttachment')));
app.use(express.static(path.join(__dirname, 'uploadDocuments', 'travel')));
app.use(express.static(path.join(__dirname, 'uploadDocuments', 'letters')));

app.get('/download-letter-template', (req, res) => {
    const filePath = path.join(__dirname, 'src', 'letterDocs', 'Letters_template.docx');
    res.download(filePath, 'Letters_template.docx', (err) => {
      if (err) {
        console.error('Error downloading file:', err);
        return res.status(500).send('Error downloading file.');
      }
    });
  });

app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Headers', 'Origin,X-Requested-With,Content-Type,Accept,Authorization');
    if (req.method === 'OPTIONS') {
        res.header('Access-Control-Allow-Methods', 'PUT, POST, GET, DELETE');
        return res.status(400).json({
            status: 400,
            accepted: 'PUT, POST, GET, DELETE',
        });
    }
    return next();
});

const serverStart = async () => {
    try {
        await sequelize.authenticate();
        await sequelize.sync();
        server.listen(configurations.port.port || 5000, () =>
            console.log(`Server is running on http://localhost:${configurations.port.port}`)        );
    } catch (error) {
        console.error('Failed to connect database:: Error:', error);
    }
};

serverStart();
