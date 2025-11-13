// meetinginstance.js
const { Sequelize, Model } = require('sequelize');
const { sequelize } = require('../database/database.js');

class MeetingInstance extends Model {}

MeetingInstance.init({
    id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
    meetingId: {
        type: Sequelize.INTEGER,
        references: {
            model: 'meetingmanager',
            key: 'id'
        },
        onDelete: 'CASCADE'
    },
    occurrenceDate: { type: Sequelize.DATE, allowNull: false },
    startTime: { type: Sequelize.DATE, allowNull: false },
    endTime: { type: Sequelize.DATE, allowNull: false },
    isCancelled: { type: Sequelize.BOOLEAN, defaultValue: false },
    remarks: {
  type: Sequelize.STRING,
  allowNull: true,
},

    overrideData: { type: Sequelize.JSON } // only if this occurrence is edited (e.g., new title, time)
}, {
    sequelize,
    tableName: 'meetinginstance'
});

module.exports = MeetingInstance;
