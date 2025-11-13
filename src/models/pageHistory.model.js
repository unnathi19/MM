const { Sequelize, Model } = require("sequelize");
const { sequelize } = require("../database/database.js");

class PageHistory extends Model {}

PageHistory.init(
  {
    id: {
      type: Sequelize.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    userName: {
      type: Sequelize.STRING,
      allowNull: false, // comes from your auth system
    },
    lastOpenedPageId: {
      type: Sequelize.INTEGER,
      allowNull: false,
      references: { model: "page", key: "id" },
      onDelete: "CASCADE",
    },
    sectionId: {
      type: Sequelize.INTEGER,
      allowNull: false,
      references: { model: "meetingsection", key: "id" },
      onDelete: "CASCADE",
    },
    openedAt: {
      type: Sequelize.DATE,
      defaultValue: Sequelize.NOW,
    },
  },
  {
    sequelize,
    tableName: "pagehistory",
  }
);

module.exports = PageHistory;
