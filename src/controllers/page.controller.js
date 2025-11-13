const fs = require('fs');
const path = require('path');
const { StatusCodes } = require('http-status-codes');
const { sendMail } = require('../util/smpt/mail');
const portalUrl = require('../config/config').configurations.url;
const { Sequelize, Op } = require('sequelize');
const MeetingCategory = require('../models/meetingCategory.model');
const MeetingSection = require('../models/meetingSection.model');
const Template = require('../models/template.model');
const Page = require('../models/page.model');
const PageHistory = require('../models/pageHistory.model');

const saveFileFromBase64 = (base64Data, fileName) => {
  try {
    // Handle base64 with or without prefix
    const matches = base64Data.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    const cleanBase64 = matches ? matches[2] : base64Data;

    const buffer = Buffer.from(cleanBase64, 'base64');
    const timestamp = Date.now();
    const uniqueFileName = `${timestamp}_${fileName}`;
    const filePath = path.join("./uploadDocuments/page", uniqueFileName);
    const normalizedFilePath = path.normalize(filePath);

    fs.writeFileSync(normalizedFilePath, buffer);
    return normalizedFilePath;
  } catch (error) {
    console.error(`Error saving file ${fileName}:`, error);
    throw error;
  }
};


const processAttachments = async (attachments) => {
  return Promise.all(attachments.map(async (attachment) => {
    try {
      // Normalize file path
      const filePath = path.normalize(attachment.path);

      // Read file data from the file system
      const fileData = fs.readFileSync(filePath);
console.log("fileData",fileData.toString('base64') );

      // Clean original file name (remove timestamp if present)
      const originalFileName = attachment.fileName.includes('_')
        ? attachment.fileName.split('_').slice(1).join('_')
        : attachment.fileName;

      return {
        fileName: originalFileName,
        base64: fileData.toString('base64') // ✅ No MIME type
      };
    } catch (err) {
      console.error(`Error processing file:`, attachment, err);
      return {
        fileName: attachment.fileName,
        base64: null
      };
    }
  }));
};
// const processAttachments = async (attachments) => {
//   return Promise.all(attachments.map(async ({ fileName, path: filePath }) => {
//     try {
//       const fileData = fs.readFileSync(filePath);

//       // Remove the timestamp from filename if present
//       const originalFileName = fileName.includes('_')
//         ? fileName.split('_').slice(1).join('_')
//         : fileName;

//       return {
//         fileName: originalFileName,
//         base64: fileData.toString('base64')
//       };
//     } catch (err) {
//       console.error(`Error processing file: ${filePath}`, err);
//       return {
//         fileName,
//         base64: null
//       };
//     }
//   }));
// };

const addPage = async (req, res) => {
  try {
    const { meetingId, categoryId, sectionId, templateName, pageName } = req.body;

    if (!meetingId || !categoryId || !sectionId || !templateName || !pageName) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: 'Please provide all required details'
      });
    }

    // Fetch the headers from the template
    const template = await Template.findOne({
      where: { templateName },
      attributes: ['headers']
    });

    if (!template) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: 'Template not found.'
      });
    }

    // Create the new page and store headers from template
    const page = await Page.create({
      meetingId,
      categoryId,
      sectionId,
      templateName,
      pageName,
      headers: template.headers // directly saving JSON
    });

    return res.status(StatusCodes.CREATED).send({
      status: 1,
      message: 'Page added successfully.',
      data: page
    });

  } catch (error) {
    console.error(error);
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
      status: 0,
      message: 'Internal server error.',
      error
    });
  }
};
const getAllPage = async (req, res) => {
  try {
    const { meetingId, categoryId, sectionId, userName } = req.body;

    if (!meetingId) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: "Please provide the details",
      });
    }

    // Fetch all pages for given meeting/category/section
    const pages = await Page.findAll({
      where: { meetingId, categoryId, sectionId },
      attributes: ["id", "pageName", "baseLine"],
    });
let lastOpenedPageId = null;
    let lastOpenedSectionId = null;

    if (userName) {
      const pageHistory = await PageHistory.findOne({
        where: { userName, sectionId },
        attributes: ["lastOpenedPageId", "sectionId"],
        order: [["openedAt", "DESC"]],
      });

      if (pageHistory) {
        lastOpenedPageId = pageHistory.lastOpenedPageId;
        lastOpenedSectionId = pageHistory.sectionId;
      }
    }

    return res.status(StatusCodes.OK).send({
      status: 1,
      data: {
        pages,
        lastOpenedPageId,
        lastOpenedSectionId,
      },
    });
  } catch (error) {
    console.error(error);
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
      status: 0,
      message: "Internal server error.",
      error: error.message,
    });
  }
};

// const getAllPage = async (req, res) => {
//   try {
//   const { meetingId, categoryId, sectionId ,userName} = req.body

//     if (!meetingId ) {
//       return res.status(StatusCodes.BAD_REQUEST).send({
//         status: 0,
//         message: 'Please provide the details'
//       });
//     }

//     const page = await Page.findAll({where:{ meetingId, categoryId, sectionId},attributes:['id','pageName','baseLine']
//     });
// const pageHistory = await PageHistory.findAll({
//       where: { userName },
//       attributes: ['lastOpenedPageId'],
//       });
// const lastOpenedPageIds = pageHistory.map(history => history.lastOpenedPageId);

//     return res.status(StatusCodes.CREATED).send({
//       status: 1,
//       data: page
//     });

//   } catch (error) {
//     console.error(error);
//     return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
//       status: 0,
//       message: 'Internal server error.',
//       error
//     });
//   }
// };

const getPage = async (req, res) => {
  try {
    const { id } = req.body;

    if (!id) {
      return res.status(400).send({ status: 0, message: 'Page ID is required.' });
    }

    const page = await Page.findOne({ where: { id } });

    if (!page) {
      return res.status(404).send({ status: 0, message: 'Page not found.' });
    }

    const attachments = page.attachments;

    if (Array.isArray(attachments) && attachments.length > 0) {
      const processedAttachments = await Promise.all(
        attachments.map(async (attachment) => {
          try {
            const filePath = path.resolve(attachment.path); // convert to absolute path
            const fileData = fs.readFileSync(filePath); // read buffer

            // Remove timestamp prefix from filename
            const originalFileName = attachment.fileName.includes('_')
              ? attachment.fileName.split('_').slice(1).join('_')
              : attachment.fileName;

            return {
              fileName: originalFileName,
              base64: fileData.toString('base64') // ✅ No prefix here
            };
          } catch (err) {
            console.error(`Error processing file: ${attachment.path}`, err);
            return { fileName: attachment.fileName, base64: null };
          }
        })
      );

      page.dataValues.attachments = processedAttachments;
    }

    return res.status(200).send({ status: 1, data: page });

  } catch (error) {
    console.error('getPage error:', error);
    return res.status(500).send({ status: 0, message: 'Internal server error.', error });
  }
};

// const getPage = async (req, res) => {
//   try {
//   const {id} = req.body

//     if (!id ) {
//       return res.status(StatusCodes.BAD_REQUEST).send({
//         status: 0,
//         message: 'Please provide the details'
//       });
//     }

//     const page = await Page.findAll({where:{ id}    });

//     return res.status(StatusCodes.CREATED).send({
//       status: 1,
//       data: page
//     });

//   } catch (error) {
//     console.error(error);
//     return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
//       status: 0,
//       message: 'Internal server error.',
//       error
//     });
//   }
// };
const updatePage = async (req, res) => {
  try {
    const { id, data, headers, pageName, baseLine, attachments } = req.body;

    if (!id) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: 'Page ID is required.'
      });
    }

    const page = await Page.findByPk(id);
    if (!page) {
      return res.status(StatusCodes.NOT_FOUND).send({
        status: 0,
        message: 'Page not found.'
      });
    }

    const updateFields = {};

    // ✅ Save attachments to disk and store paths
    const savedAttachmentPaths = [];
    if (Array.isArray(attachments)) {
      for (const attachment of attachments) {
        const { base64, fileName } = attachment;
        if (base64 && fileName) {
          try {
            const path = saveFileFromBase64(base64, fileName);
            savedAttachmentPaths.push({ fileName, path });
          } catch (error) {
            console.error(`Failed to save file ${fileName}:`, error);
          }
        }
      }

      updateFields.attachments = savedAttachmentPaths;
    }

    if (data) updateFields.data = data;
    if (headers) updateFields.headers = headers;
    if (pageName) updateFields.pageName = pageName;
    if (typeof baseLine === 'boolean') updateFields.baseLine = baseLine;

    await page.update(updateFields);

    return res.status(StatusCodes.OK).send({
      status: 1,
      message: 'Page updated successfully.',
      data: page
    });

  } catch (error) {
    console.error('Error updating page:', error);
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
      status: 0,
      message: 'Internal server error.',
      error
    });
  }
};
// const updatePage = async (req, res) => {
//   try {
//     const { id, data, headers,pageName,baseLine,attachments } = req.body;

//     if (!id) {
//       return res.status(StatusCodes.BAD_REQUEST).send({
//         status: 0,
//         message: 'Page ID is required.'
//       });
//     }

//     const page = await Page.findByPk(id);
//     if (!page) {
//       return res.status(StatusCodes.NOT_FOUND).send({
//         status: 0,
//         message: 'Page not found.'
//       });
//     }

//     const updateFields = {};
//     if (data) updateFields.data = data;
//     if (headers) updateFields.headers = headers;
//     if (pageName) updateFields.pageName = pageName;
//     if (baseLine) updateFields.baseLine = baseLine;
//     await page.update(updateFields);

//     return res.status(StatusCodes.OK).send({
//       status: 1,
//       message: 'Page updated successfully.',
//       data: page
//     });

//   } catch (error) {
//     console.error(error);
//     return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
//       status: 0,
//       message: 'Internal server error.',
//       error
//     });
//   }
// };

const copyPage = async (req, res) => {
  try {
    const { id, copyData } = req.body;

    if (!id) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: 'Page ID is required.'
      });
    }

    const original = await Page.findByPk(id);
    if (!original) {
      return res.status(StatusCodes.NOT_FOUND).send({
        status: 0,
        message: 'Original page not found.'
      });
    }

    // Auto-generate page name like "2025-08 (Copy)"
    const newPageName = `${original.pageName} (Copy ${Date.now()})`;

    const newPage = await Page.create({
      meetingId: original.meetingId,
      categoryId: original.categoryId,
      sectionId: original.sectionId,
      templateName: original.templateName,
      pageName: newPageName,
      headers: original.headers,
      data: copyData ? original.data : [],
      baseLine: false
    });

    return res.status(StatusCodes.CREATED).send({
      status: 1,
      message: 'Page copied successfully.',
      data: newPage
    });

  } catch (error) {
    console.error(error);
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
      status: 0,
      message: 'Internal server error.',
      error
    });
  }
};
const deletePage = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: 'Page ID is required.'
      });
    }

    const page = await Page.findByPk(id);

    if (!page) {
      return res.status(StatusCodes.NOT_FOUND).send({
        status: 0,
        message: 'Page not found.'
      });
    }

    if (page.baseLine === true) {
      return res.status(StatusCodes.FORBIDDEN).send({
        status: 0,
        message: 'Cannot delete a baseline page.'
      });
    }

    await page.destroy();

    return res.status(StatusCodes.OK).send({
      status: 1,
      message: 'Page deleted successfully.'
    });

  } catch (error) {
    console.error(error);
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
      status: 0,
      message: 'Internal server error.',
      error
    });
  }
};
const saveLastOpenedPage = async (req, res) => {
  try {
    const { userName, pageId,sectionId } = req.body;

    if (!userName || !pageId) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: "userName and pageId are required",
      });
    }

    // save or update (if only one record per user is required)
    await PageHistory.upsert({
      userName,
      lastOpenedPageId: pageId,
      sectionId,
      openedAt: new Date(),
    });

    return res.status(StatusCodes.OK).send({
      status: 1,
      message: "Last opened page saved successfully",
    });
  } catch (error) {
    console.error("Error saving last opened page:", error);
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
      status: 0,
      message: "Something went wrong",
      error: error.message,
    });
  }
};

module.exports = {addPage,getAllPage,getPage,updatePage,copyPage,deletePage,saveLastOpenedPage}