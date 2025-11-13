const { Sequelize, Model } = require('sequelize');
const { sequelize } = require('../database/database.js');

class Role extends Model {}

Role.init({
  id: {
    type: Sequelize.INTEGER,
    autoIncrement: true,
    allowNull: false,
    primaryKey: true
  },
  role: {
    type: Sequelize.STRING,
    allowNull: false
  },
  accessPrevilage: {
    type: Sequelize.JSON,
    allowNull: true
  },
}, {
  sequelize,
  tableName: 'role'
});

module.exports = Role;
