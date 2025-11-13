const { Sequelize, Model } = require('sequelize');
const { sequelize } = require('../database/database.js');

class MeetingSection extends Model {}

MeetingSection.init({
  id: {
    type: Sequelize.INTEGER,
    autoIncrement: true,
    primaryKey: true
  },
  categoryId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: 'meetingcategory',
      key: 'id'
    },
    onDelete: 'CASCADE'
  },
  sectionName: {
    type: Sequelize.STRING,
    allowNull: false
  },
 isEditable: {
            type: Sequelize.JSON,  
            allowNull: true
            },
}, {
  sequelize,
  tableName: 'meetingsection'
});

module.exports = MeetingSection;
