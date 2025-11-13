const { Sequelize, Model } = require('sequelize');
const { sequelize } = require('../database/database.js');

class Page extends Model { }

Page.init({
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
  categoryId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: 'meetingcategory',
      key: 'id'
    },
    onDelete: 'CASCADE'
  },
  sectionId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: 'meetingsection',
      key: 'id'
    },
    onDelete: 'CASCADE'
  },
  templateName: {
    type: Sequelize.STRING,
    allowNull: false
  },
  pageName: {
    type: Sequelize.STRING, // Format: YYYY-MM
    allowNull: false
  },
  data: {
    type: Sequelize.JSON,
    allowNull: true
  },
  headers: {
    type: Sequelize.JSON,
    allowNull: false
  },
  baseLine: {
    type: Sequelize.BOOLEAN,
    defaultValue: 0,
    allowNull: true
  },
  attachments: {
    type: Sequelize.JSON,
    allowNull: true
  },
  updatedAt: {
    type: Sequelize.DATE,
    defaultValue: Sequelize.NOW
  }
}, {
  sequelize,
  tableName: 'page',
});

module.exports = Page;
