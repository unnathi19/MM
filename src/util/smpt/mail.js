
let nodemailer = require('nodemailer');

let transporter = nodemailer.createTransport({
    host: '172.28.0.56',
    port: 25,
    secure: false, 
   
});

function sendMail(mailOptions) {
    transporter.sendMail(mailOptions, function (err, info) {
        if (err) {
            console.log(err);
        }
        
    });
}

module.exports = { sendMail };
