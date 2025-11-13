
const { StatusCodes } = require('http-status-codes');
const { sendMail } = require('../util/smpt/mail');
const portalUrl = require('../config/config').configurations.url;
const { sequelize,Sequelize, Op } = require('sequelize');
const MeetingCategory = require('../models/meetingCategory.model');
const MeetingSection = require('../models/meetingSection.model');
const Template = require('../models/template.model');
const Page = require('../models/page.model');


const addMeetingCategory = async (req, res) => {
  try {
    const { meetingId, categoryName, createdBy } = req.body;

    if (!meetingId || !categoryName) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: 'meetingId and categoryName are required.'
      });
    }

    const existing = await MeetingCategory.findOne({
      where: { meetingId, categoryName }
    });

    if (existing) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: 'This category is already added for the meeting.'
      });
    }

    // 1. Create the new category
    // const newCategory = await MeetingCategory.create({
    //   meetingId,
    //   categoryName,
    //   createdBy
    // });
 const maxOrderCategory = await MeetingCategory.findOne({
      where: { meetingId },
      order: [['order', 'DESC']],
      attributes: ['order']
    });

    const nextOrder = maxOrderCategory ? maxOrderCategory.order + 1 : 1;

    // 1. Create the new category with order
    const newCategory = await MeetingCategory.create({
      meetingId,
      categoryName,
      createdBy,
      order: nextOrder
    });
    // 2. Create a section with " 1" appended
    const sectionName = `${categoryName} 1`;
    const newSection = await MeetingSection.create({
      categoryId: newCategory.id,
      sectionName,
      createdBy
    });

   

    // 4. Create page with headers from template
    const pageName = 'page1';
    const templateName = 'Blank';
    const newPage = await Page.create({
      meetingId,
      categoryId: newCategory.id,
      sectionId: newSection.id,
      pageName,
      templateName,
      headers:[],
      createdBy
    });

    return res.status(StatusCodes.CREATED).send({
      status: 1,
      message: 'Category, section, and page added successfully.',
      data: {
        category: newCategory,
        section: newSection,
        page: newPage
      }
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

// const addMeetingCategory = async (req, res) => {
//   try {
//     const { meetingId, categoryName, createdBy } = req.body;

//     if (!meetingId || !categoryName) {
//       return res.status(StatusCodes.BAD_REQUEST).send({
//         status: 0,
//         message: 'meetingId and categoryName are required.'
//       });
//     }

//     // Optional: check if already exists
//     const existing = await MeetingCategory.findOne({
//       where: { meetingId, categoryName }
//     });

//     if (existing) {
//       return res.status(StatusCodes.BAD_REQUEST).send({
//         status: 0,
//         message: 'This category is already added for the meeting.'
//       });
//     }

//     const newCategory = await MeetingCategory.create({
//       meetingId,
//       categoryName,
//       createdBy
//     });

//     return res.status(StatusCodes.CREATED).send({
//       status: 1,
//       message: 'Category added to meeting successfully.',
//       data: newCategory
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
const getMeetingCategory = async (req, res) => {
  try {
    const { meetingId } = req.body;

    if (!meetingId) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: 'meetingId is required'
      });
    }

    // Step 1: Fetch all categories for the meeting
    const categories = await MeetingCategory.findAll({
      where: { meetingId },
      attributes: ['id', 'categoryName','order'],
      order: [['order', 'ASC']]
    });

    if (!categories.length) {
      return res.status(StatusCodes.OK).send({ status: 1, data: [] });
    }

    const categoryIds = categories.map(cat => cat.id);

    // Step 2: Fetch all sections for these categories
    const allSections = await MeetingSection.findAll({
      where: { categoryId: categoryIds },
      attributes: ['id', 'categoryId']
    });

    const sectionIdToCategoryId = {};
    allSections.forEach(section => {
      sectionIdToCategoryId[section.id] = section.categoryId;
    });

    const sectionIds = allSections.map(section => section.id);

    // Step 3: Fetch baseLine pages for these sections
    const baseLinePages = await Page.findAll({
      where: {
        meetingId,
        sectionId: sectionIds,
        baseLine: true
      },
      attributes: ['sectionId']
    });

    // Step 4: Find categories that have at least one baseLine page
    const categoryHasBaseline = new Set();

    baseLinePages.forEach(page => {
      const sectionId = page.sectionId;
      const categoryId = sectionIdToCategoryId[sectionId];
      if (categoryId) categoryHasBaseline.add(categoryId);
    });

    // Step 5: Enrich category data with baseLine: true/false
    const enrichedCategories = categories.map(category => ({
      ...category.toJSON(),
      baseLine: categoryHasBaseline.has(category.id)
    }));

    return res.status(StatusCodes.OK).send({
      status: 1,
      data: enrichedCategories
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

const updateCategoryOrder = async (req, res) => {
  try {
    const { meetingId, categories } = req.body;

    if (!meetingId || !Array.isArray(categories)) {
     return res.status(StatusCodes.NOT_FOUND).send({
        status: 0,
        message: "meetingId and categories array are required."
      });
    }

    for (const { id, order } of categories) {
      await MeetingCategory.update(
        { order },
        { where: { id, meetingId } }
      );
    }

    return res.status(StatusCodes.OK).send({
      status: 1,
      message: "Category order updated successfully."
    });

  } catch (error) {
    console.error(error);
    return res.status(StatusCodes.NOT_FOUND).send({
      status: 0,
      message: "Internal server error.",
      error
    });
  }
};


// const getMeetingCategory = async (req, res) => {
//   try {
//     const { meetingId } = req.body;

//     if (!meetingId ) {
//       return res.status(StatusCodes.BAD_REQUEST).send({
//         status: 0,
//         message: 'meetingId '
//       });
//     }

//     const category = await MeetingCategory.findAll({
//       where:{meetingId},attributes:['id','categoryName'],
//     });

//     return res.status(StatusCodes.CREATED).send({
//       status: 1,
//       data: category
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
const updateMeetingCategory = async (req, res) => {
  try {
    const { id, categoryName } = req.body;

    if (!id || !categoryName) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: 'id and categoryName are required.'
      });
    }

    const category = await MeetingCategory.findByPk(id);
    if (!category) {
      return res.status(StatusCodes.NOT_FOUND).send({
        status: 0,
        message: 'Category not found.'
      });
    }

    // Prevent renaming to a duplicate (optional)
    const existing = await MeetingCategory.findOne({
      where: {
        meetingId: category.meetingId,
        categoryName,
        id: { [Sequelize.Op.ne]: id } // exclude current record
      }
    });

    if (existing) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: 'Another category with this name already exists for the meeting.'
      });
    }

    category.categoryName = categoryName;

    await category.save();

    return res.status(StatusCodes.OK).send({
      status: 1,
      message: 'Category updated successfully.',
      data: category
    });

  } catch (error) {
    console.error('Error updating meeting category:', error);
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
      status: 0,
      message: 'Internal server error.',
      error
    });
  }
};
const deleteMeetingCategory = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: 'Section ID is required.'
      });
    }

    const category = await MeetingCategory.findByPk(id);

    if (!category) {
      return res.status(StatusCodes.NOT_FOUND).send({
        status: 0,
        message: 'category not found.'
      });
    }

    // if (page.baseLine === true) {
    //   return res.status(StatusCodes.FORBIDDEN).send({
    //     status: 0,
    //     message: 'Cannot delete a baseline page.'
    //   });
    // }

    await category.destroy();

    return res.status(StatusCodes.OK).send({
      status: 1,
      message: 'Category deleted successfully.'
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
const addMeetingSection = async (req, res) => {
  try {
    const { categoryId, sectionName, createdBy } = req.body;

    if (!categoryId || !sectionName) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: 'Please provide the details'
      });
    }

    // Check if section already exists
    const existing = await MeetingSection.findOne({
      where: { categoryId, sectionName }
    });

    if (existing) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: 'This section is already added for the meeting.'
      });
    }

    // Create new section
    const newSection = await MeetingSection.create({
      categoryId,
      sectionName,
      createdBy
    });

    // Fetch associated meetingId via category
    const category = await MeetingCategory.findOne({
      where: { id: categoryId },
      attributes: ['meetingId']
    });

    if (!category) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: 'Invalid categoryId provided.'
      });
    }

    

    // Create page with headers from template
    const pageName = 'page1';
    const templateName = 'Blank';
    const newPage = await Page.create({
      meetingId: category.meetingId,
      categoryId,
      sectionId: newSection.id,
      pageName,
      templateName,
      headers: [],
      createdBy
    });

    return res.status(StatusCodes.CREATED).send({
      status: 1,
      message: 'Section and page added to meeting successfully.',
      data: {
        section: newSection,
        page: newPage
      }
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

const getMeetingSection = async (req, res) => {
  try {
    const { categoryId, meetingId } = req.body;

    if (!categoryId || !meetingId) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: 'Please provide categoryId and meetingId.'
      });
    }

    // Step 1: Fetch all sections for the category
    const sections = await MeetingSection.findAll({
      where: { categoryId },
      attributes: ['id', 'categoryId', 'sectionName', 'isEditable']
    });

    if (!sections.length) {
      return res.status(StatusCodes.OK).send({
        status: 1,
        data: []
      });
    }

    const sectionIds = sections.map(section => section.id);

    // Step 2: Fetch baseLine pages for those sectionIds
    const baseLinePages = await Page.findAll({
      where: {
        meetingId,
        categoryId,
        sectionId: sectionIds,
        baseLine: true
      },
      attributes: ['sectionId']
    });

    // Step 3: Extract sectionIds that have baseline pages
    const baseLineSectionIds = new Set(baseLinePages.map(p => p.sectionId));

    // Step 4: Add baseLine flag to each section
    const enrichedSections = sections.map(section => ({
      ...section.toJSON(),
      baseLine: baseLineSectionIds.has(section.id)
    }));

    return res.status(StatusCodes.OK).send({
      status: 1,
      data: enrichedSections
    });

  } catch (error) {
    console.error('Error in getMeetingSection:', error);
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
      status: 0,
      message: 'Internal server error',
      error
    });
  }
};

const updateMeetingSection = async (req, res) => {
  try {
    const { id, sectionName,isEditable  } = req.body;

    if (!id ) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: 'Please provide the details'
      });
    }

    const section = await MeetingSection.findByPk(id);
    if (!section) {
      return res.status(StatusCodes.NOT_FOUND).send({
        status: 0,
        message: 'Section not found.'
      });
    }

    // Prevent duplicate sectionName in the same category
    const existing = await MeetingSection.findOne({
      where: {
        categoryId: section.categoryId,
        sectionName,
        id: { [Sequelize.Op.ne]: id } // Exclude current section
      }
    });

    if (existing) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: 'Another section with this name already exists in the same category.'
      });
    }

    section.sectionName = sectionName;
      if (isEditable) section.isEditable = isEditable;
    await section.save();

    return res.status(StatusCodes.OK).send({
      status: 1,
      message: 'Section updated successfully.',
      data: section
    });

  } catch (error) {
    console.error('Error updating meeting section:', error);
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
      status: 0,
      message: 'Internal server error.',
      error
    });
  }
};
const deleteMeetingSection = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(StatusCodes.BAD_REQUEST).send({
        status: 0,
        message: 'Section ID is required.'
      });
    }

    const section = await MeetingSection.findByPk(id);

    if (!section) {
      return res.status(StatusCodes.NOT_FOUND).send({
        status: 0,
        message: 'section not found.'
      });
    }

    // if (page.baseLine === true) {
    //   return res.status(StatusCodes.FORBIDDEN).send({
    //     status: 0,
    //     message: 'Cannot delete a baseline page.'
    //   });
    // }

    await section.destroy();

    return res.status(StatusCodes.OK).send({
      status: 1,
      message: 'Section deleted successfully.'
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
const getTemplate = async (req, res) => {
  try {
    const templates = await Template.findAll({
      attributes: ['templateName']
    });

    // Extract templateName into a plain array
    const templateNames = templates.map(t => t.templateName);

    return res.status(StatusCodes.OK).send({
      status: 1,
      data: templateNames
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

module.exports = {addMeetingCategory,getMeetingCategory,addMeetingSection,getMeetingSection,updateMeetingCategory,updateMeetingSection,getTemplate,deleteMeetingSection,deleteMeetingCategory,updateCategoryOrder};