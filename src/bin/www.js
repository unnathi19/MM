// bin/www or main server file

const http = require('http');
const socketIO = require('socket.io');
const app = require('../../app'); // Your Express app

const server = http.createServer(app);

const io = socketIO(server, {
  cors: {
    origin: '*', // Allow CORS as needed
    methods: ['GET', 'POST']
  }
});

// Export io so that it can be used in other files
module.exports = { server, io };

// Start the server
// server.listen(3000, () => {
//   console.log('Server running on port 3000');
// });
