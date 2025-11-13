const fs = require("fs");

const folderExist = () => {
    const folderNames = [
        "uploadDocuments",
        "uploadDocuments/page",

    ];

    folderNames.forEach((folderName) => {
        const folderPath = `./${folderName}`;

        if (!fs.existsSync(folderPath)) {
            fs.mkdirSync(folderPath, { recursive: true }); // Use recursive: true to create nested folders
        }
    });
};

module.exports = { folderExist };
