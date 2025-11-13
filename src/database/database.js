const Sequelize = require('sequelize');

const { configurations } = require("../config/config.js")

const database =   configurations.Database.databaseName;

const username =   configurations.Database.username;

const password = configurations.Database.password;

const dialect = configurations.Database.dialect;

const host =configurations.Database.host;


const sequelize = new Sequelize(database, username, password, {
    dialect: dialect,
    host: host,
    logging: false,
});
sequelize
  .sync()
  .then(() => console.log("connected to the Mysql"))
  .catch((error) => {
    console.log(error);
  });
module.exports = { sequelize };

