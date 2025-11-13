const { Sequelize, Model } = require('sequelize');
const { sequelize } = require('../database/database.js');

class Template extends Model {}

Template.init({
  id: {
    type: Sequelize.INTEGER,
    autoIncrement: true,
    primaryKey: true
  },

  templateName: {
    type: Sequelize.STRING,
    allowNull: false,
   
  },
  headers: {
    type: Sequelize.JSON,
    allowNull: true
  }
}, {
  sequelize,
  tableName: 'template',
  timestamps: true
});

module.exports = Template;
