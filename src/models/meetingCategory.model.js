const { Sequelize, Model } = require('sequelize');
const { sequelize } = require('../database/database.js');

class MeetingCategory extends Model {}

MeetingCategory.init({
  id: {
    type: Sequelize.INTEGER,
    autoIncrement: true,
    primaryKey: true
  },
  meetingId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: 'meetingmanager',
      key: 'id'
    },
    onDelete: 'CASCADE'
  },
  categoryName: {
    type: Sequelize.STRING,
    allowNull: false,
   
  },
   order: {
    type: Sequelize.INTEGER,
    allowNull: true,
   
  },
  createdBy: {
    type: Sequelize.STRING,
    allowNull: true
  }
}, {
  sequelize,
  tableName: 'meetingcategory',
  timestamps: true
});

module.exports = MeetingCategory;
