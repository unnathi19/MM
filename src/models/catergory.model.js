const { Sequelize, Model } = require('sequelize');
const { sequelize } = require('../database/database.js');

class Category extends Model { }

Category.init(
    {
        id: {
            type: Sequelize.INTEGER,
            autoIncrement: true,
            allowNull: false,
            primaryKey: true
        },
        userId: {
            type: Sequelize.STRING,
            allowNull: false
        },
        label: {
            type: Sequelize.STRING, 
            allowNull: true
        },
        value: {
            type: Sequelize.STRING, 
            allowNull: true
        },
        color: {
            type: Sequelize.STRING, 
            allowNull: true
        },
        sourceProject: {
            type: Sequelize.STRING, 
            allowNull: true
        },
    },
    {
        sequelize,
        tableName: 'category'
    }
);

module.exports = Category;
