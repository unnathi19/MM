
const MeetingManager = require('../models/meetingManager.model');
const cron = require('node-cron');
const { StatusCodes } = require('http-status-codes');
const { sendMail } = require('../util/smpt/mail');
const portalUrl = require('../config/config').configurations.url;
const { Sequelize, Op } = require('sequelize');
const Category = require('../models/catergory.model');
const MeetingInstance = require('../models/meetingInstance.mode');

function safeJsonParse(data, fallback = {}) {
  try {
    if (data === null || data === 'null') return fallback;
    const parsed = typeof data === 'string' ? JSON.parse(data) : data;
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
}

const getAllEvents = async (req, res) => {
  try {
    const { email, sourceProject } = req.body;

    if (!email || !sourceProject) {
      return res.status(StatusCodes.OK).send({
        status: 0,
        message: 'email and sourceProject are required.',
      });
    }

  
    // const userEmail = user.email;

    const meetings = await MeetingManager.findAll({
      where: {
        sourceProject,
        attendees: {
          [Op.like]: `%\"${email}\"%`,
        },
      },
      attributes: [
        'id',
        'title',
        'startTime',
        'endTime',
        'category',
        'attendees',
        'isRecurring',
        'createdBy',
        'description',
        'isCancelled',
        'MOM',
      ],
      raw: true,
    });

    const finalEvents = [];

    for (const meeting of meetings) {
      const attendees = safeJsonParse(meeting.attendees, []);
      const category = safeJsonParse(meeting.category, {});
      const recurrencePattern = safeJsonParse(meeting.recurrencePattern, null);
      const isRecurring = Boolean(meeting.isRecurring);

      // Determine hasMOM
      let hasMOM = false;
      try {
        const momArray = JSON.parse(meeting.MOM || '[]');
        hasMOM = Array.isArray(momArray) && momArray.length > 0;
      } catch (e) {
        hasMOM = false;
      }

      // Destructure to remove MOM
      const { MOM, ...meetingWithoutMOM } = meeting;

      if (!isRecurring) {
        finalEvents.push({
          ...meetingWithoutMOM,
          isRecurring,
          attendees,
          category,
          recurrencePattern,
          isOccurrence: false,
          hasMOM
        });
        continue;
      }

      const instances = await MeetingInstance.findAll({
        where: { meetingId: meeting.id },
        raw: true,
      });

      for (const instance of instances) {
        const overrideData = safeJsonParse(instance.overrideData, {});
        const startTime = overrideData.startTime
          ? new Date(overrideData.startTime)
          : new Date(instance.startTime);
        const endTime = overrideData.endTime
          ? new Date(overrideData.endTime)
          : new Date(instance.endTime);

        finalEvents.push({
          ...meetingWithoutMOM,
          isRecurring,
          attendees,
          category,
          recurrencePattern,
          isOccurrence: true,
          occurrenceDate: new Date(instance.occurrenceDate),
          startTime,
          endTime,
          meetingInstanceId: instance.id,
          isRecurrenceCancelled: instance.isCancelled,
          hasMOM,
          ...overrideData,
        });
      }
    }

    return res.status(StatusCodes.OK).send({
      status: 1,
      data: finalEvents,
    });

  } catch (error) {
    console.error('getAllEvents error:', error);
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
      status: 0,
      message: 'Internal server error.',
      error: error.message,
    });
  }
};

const getEvent = async (req, res) => {
  try {
    const { id } = req.params;
    const { meetingInstanceId, sourceProject } = req.query;

    if (!id || !sourceProject) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: 'Event ID and sourceProject are required',
      });
    }

    const event = await MeetingManager.findOne({
      where: {
        id: Number(id),
        sourceProject,
      },
    });

    if (!event) {
      return res.status(StatusCodes.NOT_FOUND).send({
        status: 0,
        message: 'Event not found',
      });
    }

    const eventObj = event.toJSON();

    // Parse fields
    eventObj.attendees = safeJsonParse(eventObj.attendees, []);
        eventObj.optionalAttendees = safeJsonParse(eventObj.optionalAttendees, []);

    eventObj.isEditable = safeJsonParse(eventObj.isEditable, []);
    eventObj.MOM = safeJsonParse(eventObj.MOM, []);
     eventObj.MOMWidth = safeJsonParse(eventObj.MOMWidth, []);
    eventObj.category = safeJsonParse(eventObj.category, {});
    eventObj.recurrencePattern = safeJsonParse(eventObj.recurrencePattern, null);

    // Convert base startTime and endTime to Date objects
    eventObj.startTime = new Date(eventObj.startTime);
    eventObj.endTime = new Date(eventObj.endTime);

    // If instance is specified, override with instance data
    if (meetingInstanceId) {
      const instance = await MeetingInstance.findOne({
        where: { id: Number(meetingInstanceId) },
      });

      if (!instance) {
        return res.status(StatusCodes.NOT_FOUND).send({
          status: 0,
          message: 'Meeting instance not found',
        });
      }

      const overrideData = safeJsonParse(instance.overrideData, {});
      const occurrenceDate = new Date(instance.occurrenceDate);

      const occurrenceStart = overrideData.startTime
        ? new Date(overrideData.startTime)
        : new Date(instance.startTime || occurrenceDate);

      const occurrenceEnd = overrideData.endTime
        ? new Date(overrideData.endTime)
        : new Date(instance.endTime || (occurrenceStart.getTime() + (eventObj.endTime - eventObj.startTime)));

      return res.status(StatusCodes.OK).send({
        status: 1,
        data: {
          ...eventObj,
          recurrencePattern: eventObj.recurrencePattern,
          isOccurrence: true,
          occurrenceDate,
          startTime: occurrenceStart,
          endTime: occurrenceEnd,
          meetingInstanceId: instance.id,
          startDate:event.startTime,
          ...overrideData,
          
        },
      });
    }

    // Return base event with startTime and endTime as Date
    return res.status(StatusCodes.OK).send({
      status: 1,
      data: {
        ...eventObj,
        startTime: eventObj.startTime,
        endTime: eventObj.endTime,
      },
    });

  } catch (error) {
    console.error('getEvent error:', error);
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
      status: 0,
      message: 'Internal server error.',
      error: error.message,
    });
  }
};


const addEvent = async (req, res) => {
    try {
        let { body } = req;

        const {
            title,
            attendees,
            startDate,
            startTime,
            endTime,
            isEditable,
            isRecurring,
            recurrencePattern,
            location,
            category,
            description,
            createdBy,
            sourceProject,
            optionalAttendees
        } = body;

        if (!title || !startTime || !endTime) {
            return res.status(StatusCodes.OK).send({
                status: 0,
                message: 'Please provide title, startTime, and endTime.'
            });
        }

        // Ensure attendees is a list of email strings
        const normalizedAttendees = Array.isArray(attendees)
            ? attendees.map(item => typeof item === 'string' ? item : item.email)
            : [];
const normalizedOptionalAttendees = Array.isArray(optionalAttendees)
            ? optionalAttendees.map(item => typeof item === 'string' ? item : item.email)
            : [];
        const startDateTime = new Date(`${startDate}T${startTime}:00`);
        const endDateTime = new Date(`${startDate}T${endTime}:00`);

        let recurrenceObj = typeof recurrencePattern === 'string'
            ? JSON.parse(recurrencePattern)
            : recurrencePattern;

        let recurrenceData = null;

        if (isRecurring && recurrenceObj) {
            const { frequency, interval, daysOfWeek, endDate } = recurrenceObj;
            recurrenceData = {
                frequency,
                interval,
                daysOfWeek,
                endDate: new Date(endDate)
            };
        }

        const newEvent = await MeetingManager.create({
            title,
            attendees: JSON.stringify(normalizedAttendees),
            startTime: startDateTime,
            endTime: endDateTime,
            isEditable,
            isRecurring,
            recurrencePattern: recurrenceData ? JSON.stringify(recurrenceData) : null,
            location,
            category: JSON.stringify(category),
            description,
            sourceProject,
            createdBy,
            optionalAttendees :JSON.stringify(normalizedOptionalAttendees)
        });

        if (isRecurring && recurrenceData) {
            const instances = generateRecurringInstances(startDateTime, endDateTime, recurrenceData);
            const instanceData = instances.map(instance => ({
                meetingId: newEvent.id,
                occurrenceDate: instance.occurrenceDate,
                startTime: instance.startTime,
                endTime: instance.endTime
            }));
            await MeetingInstance.bulkCreate(instanceData);
        } else {
            await MeetingInstance.create({
                meetingId: newEvent.id,
                occurrenceDate: startDateTime,
                startTime: startDateTime,
                endTime: endDateTime
            });
        }

        // ===================== Send Emails =====================
        const mailFrom = sourceProject === 'rmc'
            ? 'rmcportal@accord-soft.com'
            : 'tpsportal@accord-soft.com';

        const projectLabel = sourceProject === 'rmc' ? 'RMC Portal' : 'TPS Portal';

        const mailSubject = `📅 New Meeting Scheduled via ${projectLabel}`;

   const emailBodyHTML = `
  <div style="background-color: #f9f9f9; padding: 30px; font-family: Arial, sans-serif;">
    <div style="max-width: 600px; margin: auto; background: #ffffff; border-radius: 8px; padding: 30px; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
      <h2 style="color: #2d8f5a; text-align: center; margin-bottom: 20px;">📅 New Meeting Invitation</h2>
      
      <p style="font-size: 16px; color: #333;">
        Hello,
        <br><br>
        You have been invited to a meeting via <strong>${projectLabel}</strong>. Below are the meeting details:
      </p>

      <table style="width: 100%; margin: 20px 0; font-size: 15px; color: #444;">
        <tr>
          <td style="padding: 8px 0;"><strong>📌 Title:</strong></td>
          <td>${title}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0;"><strong>📅 Date:</strong></td>
          <td>${startDate}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0;"><strong>🕒 Time:</strong></td>
          <td>${startTime} – ${endTime}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0;"><strong>🗂 Category:</strong></td>
          <td>${category?.label || 'N/A'}</td>
        </tr>
      </table>

      <div style="margin-top: 20px;">
        <strong>Description:</strong>
        <div style="background-color: #f4f4f4; padding: 15px; border-radius: 5px; margin-top: 10px; color: #333;">
          ${description || 'No description provided.'}
        </div>
      </div>

      <p style="text-align: center; margin-top: 30px;">
        <a href="${projectLabel === 'RMC Portal' ? 'https://rmcportal-accord-soft.com/' : 'https://tps.portal-accord-soft.com/'}"
           style="background-color: #2d8f5a; color: white; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-size: 16px;">
          Open ${projectLabel}
        </a>
      </p>

      <p style="text-align: center; font-size: 13px; color: #999; margin-top: 40px;">
        This is an automated message from ${projectLabel}. Please do not reply to this email.
      </p>
    </div>
  </div>
`;
// Combine mandatory + optional attendees
const allRecipients = [...normalizedAttendees, ...normalizedOptionalAttendees];

for (const email of allRecipients) {
    const mailOptions = {
        from: mailFrom,
        to: email,
        subject: mailSubject,
        html: emailBodyHTML
    };

    try {
        await sendMail(mailOptions);
        console.log(`Email sent to ${email}`);
    } catch (mailError) {
        console.error(`Failed to send email to ${email}:`, mailError);
    }
}

        return res.status(StatusCodes.OK).send({
            status: 1,
            message: 'Event created successfully.',
            data: newEvent
        });

    } catch (error) {
        console.log(error);
        return res.status(StatusCodes.OK).send({
            status: 0,
            message: 'Internal server error.',
            error
        });
    }
};


const generateRecurringInstances = (startDateTime, endDateTime, pattern) => {
  const { frequency, interval = 1, daysOfWeek = [], endDate } = pattern;
  let current = new Date(startDateTime);
  const end = new Date(endDate);
  end.setHours(23, 59, 59, 999);

  const instances = [];

  const dayNameToNumber = {
    'Sunday': 0,
    'Monday': 1,
    'Tuesday': 2,
    'Wednesday': 3,
    'Thursday': 4,
    'Friday': 5,
    'Saturday': 6
  };

  const allowedDays = Array.isArray(daysOfWeek) && daysOfWeek.length
    ? daysOfWeek.map(day => dayNameToNumber[day])
    : null;

  if (frequency === 'daily') {
    while (current <= end) {
      if (!allowedDays || allowedDays.includes(current.getDay())) {
        instances.push({
          occurrenceDate: new Date(current),
          startTime: new Date(current),
          endTime: new Date(current.getTime() + (endDateTime - startDateTime))
        });
      }
      current.setDate(current.getDate() + interval);
    }
  } else if (frequency === 'weekly') {
    while (current <= end) {
      const weekStart = new Date(current);
      for (let day = 0; day < 7; day++) {
        const checkDay = new Date(weekStart);
        checkDay.setDate(weekStart.getDate() + day);
        if (checkDay > end) break;

        if (!allowedDays || allowedDays.includes(checkDay.getDay())) {
          if (checkDay >= startDateTime) {
            instances.push({
              occurrenceDate: new Date(checkDay),
              startTime: new Date(
                checkDay.getFullYear(),
                checkDay.getMonth(),
                checkDay.getDate(),
                startDateTime.getHours(),
                startDateTime.getMinutes()
              ),
              endTime: new Date(
                checkDay.getFullYear(),
                checkDay.getMonth(),
                checkDay.getDate(),
                endDateTime.getHours(),
                endDateTime.getMinutes()
              )
            });
          }
        }
      }
      current.setDate(current.getDate() + 7 * interval);
    }
    } else if (frequency === 'monthly') {
  const startDay = startDateTime.getDay(); // Day of week (0–6)
  const startWeek = Math.floor((startDateTime.getDate() - 1) / 7); // Which week it is (0 = first week)

  while (current <= end) {
    const next = new Date(current.getFullYear(), current.getMonth(), 1); // Start of month

    let weekdayCount = 0;
    for (let day = 1; day <= 31; day++) {
      const date = new Date(next.getFullYear(), next.getMonth(), day);
      if (date.getMonth() !== next.getMonth()) break; // Exit on overflow
      if (date.getDay() === startDay) {
        if (weekdayCount === startWeek) {
          instances.push({
            occurrenceDate: new Date(date),
            startTime: new Date(
              date.getFullYear(),
              date.getMonth(),
              date.getDate(),
              startDateTime.getHours(),
              startDateTime.getMinutes()
            ),
            endTime: new Date(
              date.getFullYear(),
              date.getMonth(),
              date.getDate(),
              endDateTime.getHours(),
              endDateTime.getMinutes()
            )
          });
          break;
        }
        weekdayCount++;
      }
    }

    current.setMonth(current.getMonth() + interval);
  }

} else if (frequency === 'yearly') {
  const startDay = startDateTime.getDay();
  const startWeek = Math.floor((startDateTime.getDate() - 1) / 7);
  const month = startDateTime.getMonth();

  while (current <= end) {
    const firstDayOfMonth = new Date(current.getFullYear(), month, 1);

    let weekdayCount = 0;
    for (let day = 1; day <= 31; day++) {
      const date = new Date(current.getFullYear(), month, day);
      if (date.getMonth() !== month) break;
      if (date.getDay() === startDay) {
        if (weekdayCount === startWeek) {
          instances.push({
            occurrenceDate: new Date(date),
            startTime: new Date(
              date.getFullYear(),
              date.getMonth(),
              date.getDate(),
              startDateTime.getHours(),
              startDateTime.getMinutes()
            ),
            endTime: new Date(
              date.getFullYear(),
              date.getMonth(),
              date.getDate(),
              endDateTime.getHours(),
              endDateTime.getMinutes()
            )
          });
          break;
        }
        weekdayCount++;
      }
    }

    current.setFullYear(current.getFullYear() + interval);
  }
}

  return instances;
};
const cancelOccurrence = async (req, res) => {
  try {
    const { id, meetingInstanceId } = req.params;
    // const { remarks, isRecurring } = req.body;
    const { remarks, isRecurring, isDelete } = req.body;


    if (!id) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: 'Meeting ID is required.',
      });
    }

    const meeting = await MeetingManager.findOne({ where: { id } });
    if (!meeting) {
      return res.status(StatusCodes.OK).send({
        status: 0,
        message: 'Meeting not found.',
      });
    }

    const parsedAttendees = JSON.parse(meeting.attendees || '[]');
    const parsedOptionalAttendees = JSON.parse(meeting.optionalAttendees || '[]');
    const allRecipients = [...new Set([...parsedAttendees, ...parsedOptionalAttendees])];

    const fromEmail = meeting.sourceProject === 'tps'
      ? 'tpsportal@accord-soft.com'
      : 'rmcportal@accord-soft.com';

    const sendCancellationMail = async (instanceDate, instanceStart, instanceEnd) => {
      const formattedDate = new Date(instanceDate).toLocaleDateString();
      const formattedStart = new Date(instanceStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const formattedEnd = new Date(instanceEnd).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      const mailOptions = {
        from: fromEmail,
        to: parsedAttendees,
        subject: `Meeting Cancelled: ${meeting.title}`,
        html: `
          <div style="font-family: Arial, sans-serif; background: #f9f9f9; padding: 20px;">
            <div style="max-width: 600px; margin: auto; background: #ffffff; padding: 20px; border-radius: 8px;">
              <h2 style="color: #d9534f;">📅 Meeting Cancelled</h2>
              <p><strong>Title:</strong> ${meeting.title}</p>
              <p><strong>Date:</strong> ${formattedDate}</p>
              <p><strong>Time:</strong> ${formattedStart} - ${formattedEnd}</p>
              <p><strong>Location:</strong> ${meeting.location || 'N/A'}</p>
              ${remarks ? `<p><strong>Remarks:</strong> ${remarks}</p>` : ''}
              <p style="color: #888; font-size: 14px;">This meeting was cancelled via ${meeting.sourceProject.toUpperCase()} Portal.</p>
            </div>
          </div>
        `
      };

      try {
        await sendMail(mailOptions);
        console.log(`Cancellation email sent to: ${parsedAttendees.join(', ')}`);
      } catch (mailErr) {
        console.error(`Failed to send cancellation email:`, mailErr);
      }
    };

  const sendCancellationMailForMultiple = async (instances) => {
  const sortedInstances = instances.sort((a, b) => new Date(a.occurrenceDate) - new Date(b.occurrenceDate));
  const first = sortedInstances[0];
  const firstDate = new Date(first.occurrenceDate).toLocaleDateString();

  const mailOptions = {
    from: fromEmail,
    to: allRecipients,
    subject: `Meeting Cancelled: ${meeting.title}`,
    html: `
      <div style="font-family: Arial, sans-serif; background: #f9f9f9; padding: 20px;">
        <div style="max-width: 600px; margin: auto; background: #ffffff; padding: 20px; border-radius: 8px;">
          <h2 style="color: #d9534f;">📅 Meeting Cancelled</h2>
          <p><strong>Title:</strong> ${meeting.title}</p>
          <p>Meeting on <strong>${firstDate}</strong> and all following occurrences have been cancelled.</p>
          <p><strong>Location:</strong> ${meeting.location || 'N/A'}</p>
          ${remarks ? `<p><strong>Remarks:</strong> ${remarks}</p>` : ''}
          <p style="color: #888; font-size: 14px;">These meetings were cancelled via ${meeting.sourceProject.toUpperCase()} Portal.</p>
        </div>
      </div>
    `
  };

  try {
    await sendMail(mailOptions);
    console.log(`Cancellation summary email sent to: ${parsedAttendees.join(', ')}`);
  } catch (mailErr) {
    console.error(`Failed to send cancellation summary email:`, mailErr);
  }
};


    // Cancel single occurrence
    if (meetingInstanceId) {
      const instance = await MeetingInstance.findOne({ where: { id: meetingInstanceId, meetingId: id } });

      if (!instance) {
        return res.status(StatusCodes.OK).send({
          status: 0,
          message: 'Meeting occurrence not found.',
        });
      }

      if (instance.isCancelled) {
        return res.status(StatusCodes.OK).send({
          status: 0,
          message: 'This meeting occurrence is already cancelled.',
        });
      }

if (isDelete === true) {
  await instance.destroy();
  return res.status(StatusCodes.OK).send({
    status: 1,
    message: 'Occurrence deleted successfully.',
  });
} else {
  instance.isCancelled = true;
  if (remarks) instance.remarks = remarks;
  await instance.save();

  await sendCancellationMail(instance.occurrenceDate, instance.startTime, instance.endTime);

  return res.status(StatusCodes.OK).send({
    status: 1,
    message: 'Occurrence cancelled successfully.',
  });
}
    }
    // Cancel all recurring occurrences
    if (isRecurring === 'true' || isRecurring === true) {
      const instances = await MeetingInstance.findAll({ where: { meetingId: id } });

      if (instances.length === 0) {
        return res.status(StatusCodes.OK).send({
          status: 0,
          message: 'No meeting occurrences found for this meeting.',
        });
      }

      const activeInstances = instances.filter(inst => !inst.isCancelled);
      if (activeInstances.length === 0) {
        return res.status(StatusCodes.OK).send({
          status: 0,
          message: 'All occurrences are already cancelled.',
        });
      }

    
if (isDelete === true) {
  await MeetingInstance.destroy({ where: { meetingId: id } });
  return res.status(StatusCodes.OK).send({
    status: 1,
    message: 'All recurring occurrences deleted successfully.',
  });
} else {
  await Promise.all(
    activeInstances.map(async (instance) => {
      instance.isCancelled = true;
      if (remarks) instance.remarks = remarks;
      await instance.save();
    })
  );

  await sendCancellationMailForMultiple(activeInstances);

  return res.status(StatusCodes.OK).send({
    status: 1,
    message: 'All recurring occurrences cancelled successfully.',
  });
}
    }

    // Cancel non-recurring (single) meeting
    if (meeting.isCancelled) {
      return res.status(StatusCodes.OK).send({
        status: 0,
        message: 'Meeting is already cancelled.',
      });
    }

if (isDelete === true) {
  await meeting.destroy();
  return res.status(StatusCodes.OK).send({
    status: 1,
    message: 'Meeting deleted successfully.',
  });
} else {
  meeting.isCancelled = true;
  if (remarks) meeting.remarks = remarks;
  await meeting.save();

  await sendCancellationMail(meeting.startTime, meeting.startTime, meeting.endTime);

  return res.status(StatusCodes.OK).send({
    status: 1,
    message: 'Meeting cancelled successfully.',
  });
}

  } catch (error) {
    console.error('Cancel error:', error);
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
      status: 0,
      message: 'Internal server error.',
      error: error.message,
    });
  }
};


const convertISTtoUTC = (dateString) => {
    const istDate = new Date(dateString); // This parses as UTC by default
    // IST is UTC+5:30, so subtract 5.5 hours (in ms)
    return new Date(istDate.getTime() - 5.5 * 60 * 60 * 1000);
};

const getAvailableAttendees = async (req, res) => {
    try {
        const { attendees, startTime, endTime,sourceProject } = req.body;

        if (!attendees || !startTime || !endTime) {
            return res.status(StatusCodes.OK).send({
                status: 0,
                message: "Please provide attendees, startTime, and endTime."
            });
        }

        // Convert IST input to UTC
        const start = convertISTtoUTC(startTime);
        const end = convertISTtoUTC(endTime);

        // console.log("Converted Time Range (UTC):", start.toISOString(), "to", end.toISOString());

        // Find overlapping meetings
        const overlappingMeetings = await MeetingManager.findAll({
            where: {
               sourceProject,
                [Op.or]: [
                    { startTime: { [Op.between]: [start, end] } },
                    { endTime: { [Op.between]: [start, end] } },
                    {
                        [Op.and]: [
                            { startTime: { [Op.lte]: start } },
                            { endTime: { [Op.gte]: end } }
                        ]
                    }
                ]
            }
        });

        // Check unavailable attendees
        const unavailableSet = new Set();
        for (const meeting of overlappingMeetings) {
            try {
                const attendeeList = JSON.parse(meeting.attendees || "[]");
                attendeeList.forEach(email => {
                    if (attendees.includes(email)) {
                        unavailableSet.add(email);
                    }
                });
            } catch (err) {
                console.error("Invalid JSON in meeting.attendees:", meeting.attendees);
            }
        }

        const result = attendees.map(email => ({
            email,
            available: !unavailableSet.has(email)
        }));

            return res.status(StatusCodes.OK).send({
            status: 1,
            data: result
        });

    } catch (error) {
        console.error("Error in getAvailableAttendees:", error);
            return res.status(StatusCodes.OK).send({
            status: 0,
            message: "Internal server error",
            error
        });
    }
};


const DEFAULT_CATEGORIES = [
  {
    label: "Blue",
    value: "blue",
    color: "#E6F4FF"
  },
  {
    label: "Green",
    value: "green",
    color: "#E6F4EA"
  },
  {
    label: "Orange",
    value: "orange",
    color: "#FFEADB"
  },
  {
    label: "Purple",
    value: "purple",
    color: "#F3E8FD"
  },
  {
    label: "Red",
    value: "red",
    color: "#FDE7E9"
  },
  {
    label: "Yellow",
    value: "yellow",
    color: "#FFF8D8"
  }
];

const getCategories = async (req, res) => {
  try {
    const { userId, sourceProject } = req.query;

    if (!userId) {
      return res.status(StatusCodes.OK).send({
        status: 0,
        message: "userId is required"
      });
    }

    // Fetch user categories
    const userCategories = await Category.findAll({
      where: { userId, sourceProject }
    });

    // Return fetched categories (can be empty if none found)
    return res.status(StatusCodes.OK).send({
      status: 1,
      message: "Fetched categories successfully",
      data: userCategories.map(cat => ({
        id: cat.id,
        label: cat.label,
        value: cat.value,
        color: cat.color
      }))
    });

  } catch (error) {
    console.log(error);
    return res.status(StatusCodes.OK).send({
      status: 0,
      message: "Internal server error",
      error
    });
  }
};


const addCategory = async (req, res) => {
  try {
    const { userId, label, value, color,sourceProject } = req.body;

    if (!userId || !label || !value || !color) {
            return res.status(StatusCodes.OK).send({
        status: 0,
        message: 'userId, label, value, and color are required'
      });
    }

    // Check if category with the same value already exists for this user
    const exists = await Category.findOne({
      where: {
        userId,
        value
      }
    });

    if (exists) {
            return res.status(StatusCodes.OK).send({
        status: 0,
        message: 'Category with this value already exists for the user.'
      });
    }

    // Create new category row
    const newCategory = await Category.create({
      userId,
      label,
      value,
      color,
      sourceProject
    });

            return res.status(StatusCodes.OK).send({
      status: 1,
      message: 'Category added successfully.',
      data: newCategory
    });

  } catch (error) {
    console.error(error);
            return res.status(StatusCodes.OK).send({
      status: 0,
      message: 'Internal server error',
      error: error.message
    });
  }
};

const updateCategory = async (req, res) => {
  const { id, label, value, color } = req.body;

  if (!id) {
    return res.status(StatusCodes.BAD_REQUEST).send({
      status: 0,
      message: "Category ID is required"
    });
  }

  try {
    const category = await Category.findByPk(id);

    if (!category) {
      return res.status(StatusCodes.NOT_FOUND).send({
        status: 0,
        message: "Category not found"
      });
    }

    // Update only if new values are provided
    category.label = label ?? category.label;
    category.value = value ?? category.value;
    category.color = color ?? category.color;

    await category.save();

    return res.status(StatusCodes.OK).send({
      status: 1,
      message: "Category updated successfully",
      data: category
    });

  } catch (error) {
    console.error(error);
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
      status: 0,
      message: "Internal server error",
      error: error.message
    });
  }
};

const deleteCategory = async (req, res) => {
  const { id } = req.params;

  if (!id) {
    return res.status(StatusCodes.BAD_REQUEST).send({
      status: 0,
      message: "Category ID is required"
    });
  }

  try {
    const category = await Category.findByPk(id);

    if (!category) {
      return res.status(StatusCodes.NOT_FOUND).send({
        status: 0,
        message: "Category not found"
      });
    }

    await category.destroy();

    return res.status(StatusCodes.OK).send({
      status: 1,
      message: "Category deleted successfully"
    });

  } catch (error) {
    console.error(error);
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
      status: 0,
      message: "Internal server error",
      error: error.message
    });
  }
};
// Utility: get difference between two arrays
const getNewEmails = (oldArr, newArr) => {
  const oldSet = new Set(oldArr);
  return newArr.filter(email => !oldSet.has(email));
};

const updateMeeting = async (req, res) => {
  const { id } = req.params;
  const {
    title,
    attendees,
    optionalAttendees,
    startDate,
    startTime,
    endTime,
    description,
    isEditable,
    meetingInstanceId
  } = req.body;

  if (!id) {
    return res.status(StatusCodes.BAD_REQUEST).send({
      status: 0,
      message: 'Event ID is required.',
    });
  }

  try {
    // Format date + time to Date object
    const parseDateTime = (date, time) => {
      const dt = new Date(`${date}T${time}:00`);
      return isNaN(dt.getTime()) ? null : dt;
    };

    const startDateTime = parseDateTime(startDate, startTime);
    const endDateTime = parseDateTime(startDate, endTime);

    if (!startDateTime || !endDateTime) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: 'Invalid startDate, startTime, or endTime format.',
      });
    }

    // Function to send update mail
    const sendUpdateMail = async ({
      title,
      recipients,
      startDateTime,
      endDateTime,
      description,
      sourceProject,
      location,
      isInstance
    }) => {
      if (!recipients || recipients.length === 0) return;

      const formattedDate = new Date(startDateTime).toLocaleDateString();
      const formattedStart = new Date(startDateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const formattedEnd = new Date(endDateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      const fromEmail = sourceProject === 'tps'
        ? 'tpsportal@accord-soft.com'
        : 'rmcportal@accord-soft.com';

     const html = `
  <div style="background-color: #f9f9f9; padding: 30px; font-family: Arial, sans-serif;">
    <div style="max-width: 600px; margin: auto; background: #ffffff; border-radius: 8px; padding: 30px; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
      <h2 style="color: #2d8f5a; text-align: center; margin-bottom: 20px;">📅 Meeting Updated</h2>
      <p style="font-size: 16px; color: #333;">
        Hello,
        <br><br>
        Below are the updated meeting details:
      </p>
      <table style="width: 100%; margin: 20px 0; font-size: 15px; color: #444; border-collapse: collapse;">
        <tr>
          <td style="padding: 8px 0; width: 120px;"><strong>📌 Title:</strong></td>
          <td>${title}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0;"><strong>📅 Date:</strong></td>
          <td>${formattedDate}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0;"><strong>⏰ Time:</strong></td>
          <td>${formattedStart} - ${formattedEnd}</td>
        </tr>
        ${description ? `
        <tr>
          <td style="padding: 8px 0; vertical-align: top;"><strong>📝 Description:</strong></td>
          <td>${description}</td>
        </tr>` : ''}
      </table>
      <p style="color: #888; font-size: 14px; margin-top: 20px;">
        This meeting was updated via <strong>${sourceProject?.toUpperCase() || 'PORTAL'}</strong>.
      </p>
    </div>
  </div>
`;


      try {
        await sendMail({
          from: fromEmail,
          to: recipients,
          subject: `Meeting Updated: ${title}`,
          html,
        });
      } catch (mailErr) {
        console.error('Error sending update email:', mailErr);
      }
    };

    // Case 1: Update a specific MeetingInstance
    if (meetingInstanceId) {
      const instance = await MeetingInstance.findByPk(meetingInstanceId);
      if (!instance) {
        return res.status(StatusCodes.NOT_FOUND).send({
          status: 0,
          message: 'Meeting instance not found.',
        });
      }

      const baseEvent = await MeetingManager.findByPk(id);
      if (!baseEvent) {
        return res.status(StatusCodes.NOT_FOUND).send({
          status: 0,
          message: 'Base event not found.',
        });
      }

      // Previous attendees from base + overrides
      const oldAttendees = JSON.parse(baseEvent.attendees || '[]');
      const oldOptional = JSON.parse(baseEvent.optionalAttendees || '[]');
      const overrideData = instance.overrideData || {};

      const prevAttendees = overrideData.attendees || oldAttendees;
      const prevOptional = overrideData.optionalAttendees || oldOptional;

      // Build new override
      const newOverrideData = {
        ...overrideData,
        ...(title && { title }),
        ...(description && { description }),
        ...(attendees && Array.isArray(attendees) && { attendees }),
        ...(optionalAttendees && Array.isArray(optionalAttendees) && { optionalAttendees }),
      };

      // Update instance
      instance.occurrenceDate = startDateTime;
      instance.startTime = startDateTime;
      instance.endTime = endDateTime;
      instance.overrideData = newOverrideData;
      await instance.save();

      // Find recipients
      let recipients = [];
      let onlyAttendeesChanged = false;

      if (attendees !== undefined || optionalAttendees !== undefined) {
        const newAttendees = newOverrideData.attendees || prevAttendees;
        const newOptional = newOverrideData.optionalAttendees || prevOptional;

        const newEmails = [
          ...getNewEmails(prevAttendees, newAttendees),
          ...getNewEmails(prevOptional, newOptional)
        ];

        const otherFieldsChanged = (
          (title && title !== (overrideData.title || baseEvent.title)) ||
          (description && description !== (overrideData.description || baseEvent.description)) ||
          (startDateTime.getTime() !== new Date(instance.startTime).getTime()) ||
          (endDateTime.getTime() !== new Date(instance.endTime).getTime())
        );

        if (!otherFieldsChanged && newEmails.length > 0) {
          recipients = newEmails;
          onlyAttendeesChanged = true;
        }
      }

      if (!onlyAttendeesChanged) {
        recipients = [
          ...new Set([...(newOverrideData.attendees || prevAttendees), ...(newOverrideData.optionalAttendees || prevOptional)])
        ];
      }

      if (isEditable !== undefined) {
        if (Array.isArray(isEditable)) {
          baseEvent.isEditable = isEditable;
          await baseEvent.save();
        } else {
          return res.status(StatusCodes.BAD_REQUEST).send({
            status: 0,
            message: 'isEditable must be an array of { email, canEdit } objects.',
          });
        }
      }

      await sendUpdateMail({
        title: newOverrideData.title || baseEvent.title,
        recipients,
        startDateTime,
        endDateTime,
        description: newOverrideData.description || baseEvent.description,
        sourceProject: baseEvent.sourceProject,
        location: baseEvent.location,
        isInstance: true,
      });

      return res.status(StatusCodes.OK).send({
        status: 1,
        message: 'Meeting instance updated successfully.',
        data: instance,
      });
    }

    // Case 2: Update base recurring event (MeetingManager)
    const event = await MeetingManager.findByPk(id);
    if (!event) {
      return res.status(StatusCodes.NOT_FOUND).send({
        status: 0,
        message: 'Event not found.',
      });
    }

    const oldAttendees = JSON.parse(event.attendees || '[]');
    const oldOptional = JSON.parse(event.optionalAttendees || '[]');

    if (title !== undefined) event.title = title;

    if (attendees !== undefined) {
      if (Array.isArray(attendees)) {
        event.attendees = JSON.stringify(attendees);
      } else {
        return res.status(StatusCodes.BAD_REQUEST).send({
          status: 0,
          message: 'Attendees must be an array of emails.',
        });
      }
    }
    if (optionalAttendees !== undefined) {
      if (Array.isArray(optionalAttendees)) {
        event.optionalAttendees = JSON.stringify(optionalAttendees);
      } else {
        return res.status(StatusCodes.BAD_REQUEST).send({
          status: 0,
          message: 'optionalAttendees must be an array of emails.',
        });
      }
    }
    if (isEditable !== undefined) {
      if (Array.isArray(isEditable)) {
        event.isEditable = isEditable;
      } else {
        return res.status(StatusCodes.BAD_REQUEST).send({
          status: 0,
          message: 'isEditable must be an array of { email, canEdit } objects.',
        });
      }
    }

    event.startTime = startDateTime;
    event.endTime = endDateTime;

    if (description !== undefined) event.description = description;

    await event.save();

    // Find recipients
    const newAttendees = attendees !== undefined ? attendees : oldAttendees;
    const newOptional = optionalAttendees !== undefined ? optionalAttendees : oldOptional;

    let recipients = [];
    let onlyAttendeesChanged = false;

    if (attendees !== undefined || optionalAttendees !== undefined) {
      const newEmails = [
        ...getNewEmails(oldAttendees, newAttendees),
        ...getNewEmails(oldOptional, newOptional)
      ];

      const otherFieldsChanged = (
        (title !== undefined && title !== event.title) ||
        (description !== undefined && description !== event.description) ||
        (startDateTime.getTime() !== new Date(event.startTime).getTime()) ||
        (endDateTime.getTime() !== new Date(event.endTime).getTime())
      );

      if (!otherFieldsChanged && newEmails.length > 0) {
        recipients = newEmails;
        onlyAttendeesChanged = true;
      }
    }

    if (!onlyAttendeesChanged) {
      recipients = [...new Set([...newAttendees, ...newOptional])];
    }

    await sendUpdateMail({
      title: event.title,
      recipients,
      startDateTime,
      endDateTime,
      description: event.description,
      sourceProject: event.sourceProject,
      location: event.location,
      isInstance: false,
    });

    return res.status(StatusCodes.OK).send({
      status: 1,
      message: 'Event updated successfully.',
      data: event,
    });

  } catch (error) {
    console.error('Update meeting error:', error);
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
      status: 0,
      message: 'An error occurred while updating the event.',
      error: error.message,
    });
  }
};


// const updateMeeting = async (req, res) => {
//   const { id } = req.params;
//   const {
//     title,
//     attendees,
//     optionalAttendees,
//     startDate,
//     startTime,
//     endTime,
//     description,
//     isEditable,
//     meetingInstanceId
//   } = req.body;

//   if (!id) {
//     return res.status(StatusCodes.BAD_REQUEST).send({
//       status: 0,
//       message: 'Event ID is required.',
//     });
//   }

//   try {
//     // Format date + time to Date object
//     const parseDateTime = (date, time) => {
//       const dt = new Date(`${date}T${time}:00`);
//       return isNaN(dt.getTime()) ? null : dt;
//     };

//     const startDateTime = parseDateTime(startDate, startTime);
//     const endDateTime = parseDateTime(startDate, endTime);

//     if (!startDateTime || !endDateTime) {
//       return res.status(StatusCodes.BAD_REQUEST).send({
//         status: 0,
//         message: 'Invalid startDate, startTime, or endTime format.',
//       });
//     }

//     // Function to send update mail
//     const sendUpdateMail = async ({ title, attendees, startDateTime, endDateTime, description, sourceProject, location, isInstance }) => {
//       const formattedDate = new Date(startDateTime).toLocaleDateString();
//       const formattedStart = new Date(startDateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
//       const formattedEnd = new Date(endDateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

//       const fromEmail = sourceProject === 'tps'
//         ? 'tpsportal@accord-soft.com'
//         : 'rmcportal@accord-soft.com';

//       const html = `
//         <div style="font-family: Arial, sans-serif; background: #f9f9f9; padding: 20px;">
//           <div style="max-width: 600px; margin: auto; background: #ffffff; padding: 20px; border-radius: 8px;">
//             <h2 style="color: #0275d8;">📅 Meeting Updated</h2>
//             <p><strong>Title:</strong> ${title}</p>
//             <p><strong>Date:</strong> ${formattedDate}</p>
//             <p><strong>Time:</strong> ${formattedStart} - ${formattedEnd}</p>
//             ${description ? `<p><strong>Description:</strong> ${description}</p>` : ''}
//             <p style="color: #888; font-size: 14px;">This meeting was updated via ${sourceProject?.toUpperCase() || 'Portal'}.</p>
//           </div>
//         </div>
//       `;

//       try {
//         await sendMail({
//           from: fromEmail,
//           to: attendees,
//           subject: `Meeting Updated: ${title}`,
//           html,
//         });
//       } catch (mailErr) {
//         console.error('Error sending update email:', mailErr);
//       }
//     };

//     // Case 1: Update a specific MeetingInstance
//     if (meetingInstanceId) {
//       const instance = await MeetingInstance.findByPk(meetingInstanceId);
//       if (!instance) {
//         return res.status(StatusCodes.NOT_FOUND).send({
//           status: 0,
//           message: 'Meeting instance not found.',
//         });
//       }

//       instance.occurrenceDate = startDateTime;
//       instance.startTime = startDateTime;
//       instance.endTime = endDateTime;

//       const overrideData = {
//         ...(instance.overrideData || {}),
//         ...(title && { title }),
//         ...(description && { description }),
//         ...(attendees && Array.isArray(attendees) && { attendees }),
//         ...(optionalAttendees && Array.isArray(optionalAttendees) && { optionalAttendees }),

//       };

//       instance.overrideData = overrideData;
//       await instance.save();

//       const baseEvent = await MeetingManager.findByPk(id);
//       if (!baseEvent) {
//         return res.status(StatusCodes.NOT_FOUND).send({
//           status: 0,
//           message: 'Base event not found.',
//         });
//       }

//       if (isEditable !== undefined) {
//         if (Array.isArray(isEditable)) {
//           baseEvent.isEditable = isEditable;
//           await baseEvent.save();
//         } else {
//           return res.status(StatusCodes.BAD_REQUEST).send({
//             status: 0,
//             message: 'isEditable must be an array of { email, canEdit } objects.',
//           });
//         }
//       }

//       await sendUpdateMail({
//         title: overrideData.title || baseEvent.title,
//         attendees: overrideData.attendees || JSON.parse(baseEvent.attendees || '[]'),
//         optionalAttendees: overrideData.optionalAttendees || JSON.parse(baseEvent.optionalAttendees || '[]'),
//         startDateTime,
//         endDateTime,
//         description: overrideData.description || baseEvent.description,
//         sourceProject: baseEvent.sourceProject,
//         location: baseEvent.location,
//         isInstance: true,
//       });

//       return res.status(StatusCodes.OK).send({
//         status: 1,
//         message: 'Meeting instance updated successfully.',
//         data: instance,
//       });
//     }

//     // Case 2: Update base recurring event (MeetingManager)
//     const event = await MeetingManager.findByPk(id);
//     if (!event) {
//       return res.status(StatusCodes.NOT_FOUND).send({
//         status: 0,
//         message: 'Event not found.',
//       });
//     }

//     if (title !== undefined) event.title = title;

//     if (attendees !== undefined) {
//       if (Array.isArray(attendees)) {
//         event.attendees = JSON.stringify(attendees);
//       } else {
//         return res.status(StatusCodes.BAD_REQUEST).send({
//           status: 0,
//           message: 'Attendees must be an array of emails.',
//         });
//       }
//     }
// if (optionalAttendees !== undefined) {
//       if (Array.isArray(optionalAttendees)) {
//         event.optionalAttendees = JSON.stringify(optionalAttendees);
//       } else {
//         return res.status(StatusCodes.BAD_REQUEST).send({
//           status: 0,
//           message: 'optionalAttendees must be an array of emails.',
//         });
//       }
//     }
//     if (isEditable !== undefined) {
//       if (Array.isArray(isEditable)) {
//         event.isEditable = isEditable;
//       } else {
//         return res.status(StatusCodes.BAD_REQUEST).send({
//           status: 0,
//           message: 'isEditable must be an array of { email, canEdit } objects.',
//         });
//       }
//     }

//     event.startTime = startDateTime;
//     event.endTime = endDateTime;

//     if (description !== undefined) event.description = description;

//     await event.save();

//     await sendUpdateMail({
//       title: event.title,
//       attendees: JSON.parse(event.attendees || '[]'),
//       optionalAttendees:JSON.parse(event.optionalAttendees||'[]'),
//       startDateTime,
//       endDateTime,
//       description: event.description,
//       sourceProject: event.sourceProject,
//       location: event.location,
//       isInstance: false,
//     });

//     return res.status(StatusCodes.OK).send({
//       status: 1,
//       message: 'Event updated successfully.',
//       data: event,
//     });

//   } catch (error) {
//     console.error('Update meeting error:', error);
//     return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
//       status: 0,
//       message: 'An error occurred while updating the event.',
//       error: error.message,
//     });
//   }
// };
// const updateAllMeetings = async (req, res) => {
//   const { id } = req.params;
//   const {
//     title,
//     attendees,
//     optionalAttendees,
//     startDate,
//     startTime,
//     endTime,
//     description,
//     isEditable,
//     recurrencePattern 
//   } = req.body;

//   if (!id) {
//     return res.status(StatusCodes.BAD_REQUEST).send({
//       status: 0,
//       message: 'Event ID is required.',
//     });
//   }

//   try {
//     const baseEvent = await MeetingManager.findByPk(id);
//     if (!baseEvent) {
//       return res.status(StatusCodes.NOT_FOUND).send({
//         status: 0,
//         message: 'Recurring event not found.',
//       });
//     }

//     const startDateTime = new Date(`${startDate}T${startTime}:00`);
//     const endDateTime = new Date(`${startDate}T${endTime}:00`);

//     const recurrenceObj = typeof recurrencePattern === 'string'
//       ? JSON.parse(recurrencePattern)
//       : recurrencePattern;

//     // Update base event fields
//     baseEvent.set({
//       ...(title !== undefined && { title }),
//       ...(description !== undefined && { description }),
//       ...(attendees !== undefined && { attendees: JSON.stringify(attendees) }),
//             ...(optionalAttendees !== undefined && { optionalAttendees: JSON.stringify(optionalAttendees) }),

//       ...(isEditable !== undefined && { isEditable: JSON.stringify(isEditable) }),
//       startTime: startDateTime,
//       endTime: endDateTime,
//       ...(recurrenceObj && {
//         recurrencePattern: JSON.stringify({
//           frequency: recurrenceObj.frequency,
//           interval: recurrenceObj.interval,
//           daysOfWeek: recurrenceObj.daysOfWeek || [],
//           endDate: new Date(recurrenceObj.endDate)
//         })
//       })
//     });

//     await baseEvent.save();

//     // Delete old instances
//     await MeetingInstance.destroy({ where: { meetingId: id } });

//     // Generate new instances
//     const newInstances = generateRecurringInstances(startDateTime, endDateTime, recurrenceObj);

//     const instanceData = newInstances.map(inst => ({
//       meetingId: id,
//       occurrenceDate: inst.occurrenceDate,
//       startTime: inst.startTime,
//       endTime: inst.endTime
//     }));

//     await MeetingInstance.bulkCreate(instanceData);

//     // Format date/time strings for email
//     const formattedStart = startDateTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
//     const formattedEnd = endDateTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
//     const formattedDate = startDateTime.toLocaleDateString();

//     const fromEmail = baseEvent.sourceProject === 'tps'
//       ? 'tpsportal@accord-soft.com'
//       : 'rmcportal@accord-soft.com';

//     const html = `
//       <div style="font-family: Arial, sans-serif; background: #f9f9f9; padding: 20px;">
//         <div style="max-width: 600px; margin: auto; background: #fff; padding: 20px; border-radius: 8px;">
//           <h2 style="color: #0275d8;">📅Meeting Updated</h2>
//           <p><strong>Title:</strong> ${title || baseEvent.title}</p>
//           <p><strong>First occurrence:</strong> ${formattedDate} | ${formattedStart} - ${formattedEnd}</p>
//           <p><strong>Recurrence pattern:</strong> ${recurrenceObj.frequency} every ${recurrenceObj.interval} interval(s)</p>
//           <p><strong>Location:</strong> ${baseEvent.location || 'N/A'}</p>
//           ${description ? `<p><strong>Description:</strong> ${description}</p>` : ''}
//           <p style="color: #888; font-size: 14px;">This meeting series was updated via ${baseEvent.sourceProject?.toUpperCase() || 'Portal'}.</p>
//         </div>
//       </div>
//     `;

//     await sendMail({
//       from: fromEmail,
//       to: attendees,
//       subject: `Recurring Meeting Series Updated: ${title || baseEvent.title}`,
//       html,
//     });

//     return res.status(StatusCodes.OK).send({
//       status: 1,
//       message: 'Recurring series updated with new recurrence pattern.',
//       data: baseEvent
//     });

//   } catch (error) {
//     console.error('Update series error:', error);
//     return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
//       status: 0,
//       message: 'An error occurred while updating the recurring series.',
//       error: error.message || error,
//     });
//   }
// };

const updateAllMeetings = async (req, res) => {
  const { id } = req.params;
  const {
    title,
    attendees,
    optionalAttendees,
    startDate,
    startTime,
    endTime,
    description,
    isEditable,
    recurrencePattern
  } = req.body;

  if (!id) {
    return res.status(StatusCodes.BAD_REQUEST).send({
      status: 0,
      message: 'Event ID is required.',
    });
  }

  try {
    const baseEvent = await MeetingManager.findByPk(id);
    if (!baseEvent) {
      return res.status(StatusCodes.NOT_FOUND).send({
        status: 0,
        message: 'Recurring event not found.',
      });
    }

    const startDateTime = new Date(`${startDate}T${startTime}:00`);
    const endDateTime = new Date(`${startDate}T${endTime}:00`);

    const recurrenceObj = typeof recurrencePattern === 'string'
      ? JSON.parse(recurrencePattern)
      : recurrencePattern;

    // Old attendees before update
    const oldAttendees = JSON.parse(baseEvent.attendees || '[]');
    const oldOptional = JSON.parse(baseEvent.optionalAttendees || '[]');

    // Update base event fields
    baseEvent.set({
      ...(title !== undefined && { title }),
      ...(description !== undefined && { description }),
      ...(attendees !== undefined && { attendees: JSON.stringify(attendees) }),
      ...(optionalAttendees !== undefined && { optionalAttendees: JSON.stringify(optionalAttendees) }),
      ...(isEditable !== undefined && { isEditable: JSON.stringify(isEditable) }),
      startTime: startDateTime,
      endTime: endDateTime,
      ...(recurrenceObj && {
        recurrencePattern: JSON.stringify({
          frequency: recurrenceObj.frequency,
          interval: recurrenceObj.interval,
          daysOfWeek: recurrenceObj.daysOfWeek || [],
          endDate: new Date(recurrenceObj.endDate)
        })
      })
    });

    await baseEvent.save();

    // Delete old instances
    await MeetingInstance.destroy({ where: { meetingId: id } });

    // Generate new instances
    const newInstances = generateRecurringInstances(startDateTime, endDateTime, recurrenceObj);

    const instanceData = newInstances.map(inst => ({
      meetingId: id,
      occurrenceDate: inst.occurrenceDate,
      startTime: inst.startTime,
      endTime: inst.endTime
    }));

    await MeetingInstance.bulkCreate(instanceData);

    // New values
    const newAttendees = attendees !== undefined ? attendees : oldAttendees;
    const newOptional = optionalAttendees !== undefined ? optionalAttendees : oldOptional;

    // Determine recipients
    let recipients = [];
    let onlyAttendeesChanged = false;

    if (attendees !== undefined || optionalAttendees !== undefined) {
      const newEmails = [
        ...getNewEmails(oldAttendees, newAttendees),
        ...getNewEmails(oldOptional, newOptional)
      ];

      const otherFieldsChanged = (
        (title !== undefined && title !== baseEvent.title) ||
        (description !== undefined && description !== baseEvent.description) ||
        (startDateTime.getTime() !== new Date(baseEvent.startTime).getTime()) ||
        (endDateTime.getTime() !== new Date(baseEvent.endTime).getTime()) ||
        (recurrenceObj !== undefined) // recurrence change counts as full update
      );

      if (!otherFieldsChanged && newEmails.length > 0) {
        recipients = newEmails;
        onlyAttendeesChanged = true;
      }
    }

    if (!onlyAttendeesChanged) {
      recipients = [...new Set([...newAttendees, ...newOptional])];
    }

    // Format date/time strings for email
    const formattedStart = startDateTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const formattedEnd = endDateTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const formattedDate = startDateTime.toLocaleDateString();

    const fromEmail = baseEvent.sourceProject === 'tps'
      ? 'tpsportal@accord-soft.com'
      : 'rmcportal@accord-soft.com';

    // const html = `
    //   <div style="font-family: Arial, sans-serif; background: #f9f9f9; padding: 20px;">
    //     <div style="max-width: 600px; margin: auto; background: #fff; padding: 20px; border-radius: 8px;">
    //       <h2 style="color: #0275d8;">📅 Meeting Updated</h2>
    //       <p><strong>Title:</strong> ${title || baseEvent.title}</p>
    //       <p><strong>First occurrence:</strong> ${formattedDate} | ${formattedStart} - ${formattedEnd}</p>
    //       <p><strong>Recurrence pattern:</strong> ${recurrenceObj.frequency} every ${recurrenceObj.interval} interval(s)</p>
    //       <p><strong>Location:</strong> ${baseEvent.location || 'N/A'}</p>
    //       ${description ? `<p><strong>Description:</strong> ${description}</p>` : ''}
    //       <p style="color: #888; font-size: 14px;">This meeting series was updated via ${baseEvent.sourceProject?.toUpperCase() || 'Portal'}.</p>
    //     </div>
    //   </div>
    // `;
const html = `
  <div style="font-family: Arial, sans-serif; background: #f9f9f9; padding: 20px;">
    <div style="max-width: 600px; margin: auto; background: #fff; padding: 25px; border-radius: 8px; box-shadow: 0 2px 6px rgba(0,0,0,0.05);">
      <h2 style="color: #2d8f5a; text-align: center; margin-bottom: 20px;">📅 Meeting Updated</h2>
      
      <p style="margin: 8px 0; font-size: 15px; color: #333;">
        <strong>📌 Title:</strong> ${title || baseEvent.title}
      </p>
      
      <p style="margin: 8px 0; font-size: 15px; color: #333;">
        <strong>📅 First occurrence:</strong> ${formattedDate} | ${formattedStart} - ${formattedEnd}
      </p>
      
      <p style="margin: 8px 0; font-size: 15px; color: #333;">
        <strong>🔁 Recurrence pattern:</strong> ${recurrenceObj.frequency} every ${recurrenceObj.interval} interval(s)
      </p>
      
      <p style="margin: 8px 0; font-size: 15px; color: #333;">
        <strong>📍 Location:</strong> ${baseEvent.location || 'N/A'}
      </p>
      
      ${description ? `
        <p style="margin: 8px 0; font-size: 15px; color: #333;">
          <strong>📝 Description:</strong> ${description}
        </p>
      ` : ''}
      
      <p style="margin-top: 20px; font-size: 13px; color: #888;">
        This meeting series was updated via <strong>${baseEvent.sourceProject?.toUpperCase() || 'PORTAL'}</strong>.
      </p>
    </div>
  </div>
`;

    if (recipients.length > 0) {
      await sendMail({
        from: fromEmail,
        to: recipients,
        subject: `Recurring Meeting Series Updated: ${title || baseEvent.title}`,
        html,
      });
    }

    return res.status(StatusCodes.OK).send({
      status: 1,
      message: 'Recurring series updated with new recurrence pattern.',
      data: baseEvent
    });

  } catch (error) {
    console.error('Update series error:', error);
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
      status: 0,
      message: 'An error occurred while updating the recurring series.',
      error: error.message || error,
    });
  }
};

const updateMom = async (req, res) => {
  try {
    const { id } = req.params;
    const { MOM ,MOMWidth} = req.body;  

    if (!id || !Array.isArray(MOM)) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: 'Meeting ID and MOM (as array) are required.',
      });
    }

    const meeting = await MeetingManager.findOne({ where: { id } });

    if (!meeting) {
      return res.status(StatusCodes.NOT_FOUND).send({
        status: 0,
        message: 'Meeting not found.',
      });
    }

    meeting.MOM = JSON.stringify(MOM); 
     meeting.MOMWidth = JSON.stringify(MOMWidth); 
    await meeting.save();

    return res.status(StatusCodes.OK).send({
      status: 1,
      message: 'MOM updated successfully.',
    });

  } catch (error) {
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
      status: 0,
      message: 'Internal server error.',
      error: error.message,
    });
  }
};
const portalUrls = {
  rmc: "https://rmcportal-accord-soft.com/",
  tps: "https://tps.portal-accord-soft.com/"
};

cron.schedule("* * * * *", async () => {
  const now = new Date();
  const twoMinutesAgo = new Date(now.getTime() - 1 * 60 * 1000); // last 2 minutes

  const pastMeetings = await MeetingManager.findAll({
    where: {
      endTime: { [Op.lte]: now, [Op.gt]: twoMinutesAgo },
      MOM: { [Op.or]: [null, '', '[]'] }
    }
  });

  for (const meeting of pastMeetings) {
    if (!portalUrls[meeting.sourceProject]) {
      console.error(`❌ Unknown sourceProject for meeting ID ${meeting.id}:`, meeting.sourceProject);
      continue; // skip if no matching URL
    }

    console.log(`📧 Sending MOM reminder to ${meeting.createdBy} for meeting: ${meeting.title}`);
    await sendReminderToOrganizer(meeting);
  }
});

const sendReminderToOrganizer = async (meeting, instance = null) => {
  const { createdBy, title, startTime, sourceProject } = meeting;

  const formattedDate = instance?.occurrenceDate
    ? new Date(instance.occurrenceDate).toLocaleString()
    : new Date(startTime).toLocaleString();

  const mailFrom = sourceProject === 'rmc'
    ? 'rmcportal@accord-soft.com'
    : 'tpsportal@accord-soft.com';

  const portalUrl = portalUrls[sourceProject]; // no default

  const subject = `🔔 Reminder: Please upload MOM for "${title}"`;
  const html = `
    <p>Dear User,</p>
    <p>This is a reminder to upload the <b>Minutes of Meeting (MOM)</b> for the meeting. The details are as follows:</p>
    <b>Meeting Title:</b> ${title}<br>
    <p><b>Date:</b> ${formattedDate}</p>
    <p>
      <a href="${portalUrl}" 
         style="background-color: #4CAF50; 
                color: white; 
                padding: 12px 24px; 
                text-decoration: none; 
                border-radius: 5px; 
                font-size: 16px; 
                display: inline-block;">
        Login Now!
      </a>
    </p>`;

  const mailOptions = {
    from: mailFrom,
    to: createdBy,
    subject,
    html,
  };

  try {
    await sendMail(mailOptions);
    console.log(`✅ Reminder sent to ${createdBy} via ${portalUrl}`);
  } catch (err) {
    console.error(`❌ Failed to send reminder for meeting ID ${meeting.id}:`, err.message);
  }
};

// cron.schedule("* * * * *", async () => {
//   const now = new Date();
//   const twoMinutesAgo = new Date(now.getTime() - 1 * 60 * 1000);

//   // Find meetings that ended in the last 2 minutes and have no MOM
//   const pastMeetings = await MeetingManager.findAll({
//     where: {
//       endTime: { [Op.lte]: now, [Op.gt]: twoMinutesAgo },
//       MOM: { [Op.or]: [null, '', '[]'] }
//     }
//   });

//   for (const meeting of pastMeetings) {
//     console.log(`📧 Sending MOM reminder to ${meeting.createdBy} for meeting: ${meeting.title}`);
//     await sendReminderToOrganizer(meeting);
//   }
// });

// const sendReminderToOrganizer = async (meeting, instance = null) => {
//   const { createdBy, title, startTime } = meeting;

//   const formattedDate = instance?.occurrenceDate
//     ? new Date(instance.occurrenceDate).toLocaleString()
//     : new Date(startTime).toLocaleString();

//   const subject = `🔔 Reminder: Please upload MOM for "${title}"`;
//   const html = `
//     <p>Dear User,</p>
//     <p>This is a reminder to upload the <b>Minutes of Meeting (MOM)</b> for the meeting. The details are as follows:</p>
//     <b>Meeting Title:</b> ${title}<br>
//     <p><b>Date:</b> ${formattedDate}</p>
// <p>
//     <a href="${portalUrl}" 
//        style="background-color: #4CAF50; 
//               color: white; 
//               padding: 12px 24px; 
//               text-decoration: none; 
//               border-radius: 5px; 
//               font-size: 16px; 
//               display: inline-block;">
//       Login Now!
//     </a>
//   </p>  `;

//   const mailOptions = {
//     from: 'rmcportal@accord-soft.com', // ✅ must set a valid "from"
//     to: createdBy,
//     subject,
//     html,
//   };

//   try {
//     await sendMail(mailOptions);
//   } catch (err) {
//     console.error(`❌ Failed to send reminder to ${createdBy}:`, err.message);
//   }
// };

module.exports = { getAllEvents,addEvent,getEvent,getAvailableAttendees,getCategories,addCategory,updateCategory,deleteCategory,cancelOccurrence,updateMeeting,updateAllMeetings,updateMom}