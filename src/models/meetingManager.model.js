const { Sequelize, Model } = require('sequelize');
const { sequelize } = require('../database/database.js');

class MeetingManager extends Model { }

MeetingManager.init(
    {
        id: {
            type: Sequelize.INTEGER,
            autoIncrement: true,
            allowNull: false,
            primaryKey: true
        },
        title: {
            type: Sequelize.STRING,
            allowNull: false
        },
        attendees: {
            type: Sequelize.TEXT, // Store as array of emails
            allowNull: true
        },
        optionalAttendees: {
            type: Sequelize.TEXT, // Store as array of emails
            allowNull: true
        },
        startTime: {
            type: Sequelize.DATE,
            allowNull: false
        },
        endTime: {
            type: Sequelize.DATE,
            allowNull: false
        },
        isRecurring: {
            type: Sequelize.BOOLEAN,
            defaultValue: false
        },
        recurrencePattern: {
            type: Sequelize.JSON,  // new field for recurrence
            allowNull: true
        },
        isEditable: {
            type: Sequelize.JSON,
            allowNull: true
        },
        location: {
            type: Sequelize.STRING,
            allowNull: true
        },
        category: {
            type: Sequelize.JSON,
            allowNull: true
        },
        description: {
            type: Sequelize.TEXT,
            allowNull: true
        },
        MOM: {
            type: Sequelize.TEXT,
            allowNull: true
        },
        MOMWidth: {
            type: Sequelize.TEXT,
            allowNull: true
        },
        sourceProject: {
            type: Sequelize.STRING,
            allowNull: true
        },
        isCancelled: { type: Sequelize.BOOLEAN, defaultValue: false },
        remarks: {
            type: Sequelize.STRING,
            allowNull: true,
        },

        createdBy: {
            type: Sequelize.STRING,
            allowNull: true
        },
    },
    {
        sequelize,
        tableName: 'meetingmanager'
    }
);

module.exports = MeetingManager;
