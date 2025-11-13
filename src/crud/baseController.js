const { raw } = require('express');
const { PAGE, PAGE_SIZE } = require('../constants/pagination');

let createOne = (Model, payload) => {

    return new Promise(async (resolve, reject) => {
        try {
            let model = new Model(payload);
            let data = await model.save();
            resolve(data);
        } catch (error) {
            /* console.log("error:::", error); */
            reject(error);
        }
    });

};

// let createMany = (Model, payload) => {

//     return new Promise(async (resolve, reject) => {
//         try {
//             let data = await Model.bulkCreate(payload)
//             resolve(data);
//         } catch (error) {
//             reject(error);
//         }
//     });

// };


const createMany = async (Model, payload) => {
    try {
    //   if (!Array.isArray(payload) || payload.length === 0) {
    //     throw new Error('Payload must be a non-empty array.');
    //   }
  
      const data = await Model.bulkCreate(payload, {
        validate: true,      // Run validations for each record
        returning: true      // Especially useful for PostgreSQL
      });
      return data;
    } catch (error) {
      console.error('❌ Error in createMany:', error);
      throw error;
    }
  };
  
let findOne = async (Model, payload) => {

    return new Promise(async (resolve, reject) => {
        try {
            let findOne = await Model.findOne({ where: payload });
            resolve(findOne);
        } catch (error) {
            reject(error);
        }
    });

};

let findMany = async (Model, payload) => {

    return new Promise(async (resolve, reject) => {

        try {

            let findMany = await Model.findAll({ where: payload, attributes: { exclude: ['password']} });
            resolve(findMany);

        } catch (error) {

            reject(error);
            
        }
    });

};

let updateOne = async (Model, payload, condition) => {

    return new Promise(async (resolve, reject) => {

        try {

            let updateOne = await Model.update(payload, { where: condition, returning: true});

            /* console.log("updateOne:::", updateOne); */
            updateOne = await findOne(Model, condition);

            resolve(updateOne);

        } catch (error) {

            reject(error);

        }

    });

};

let deleteOne = (Model, condition) => {

    return new Promise(async (resolve, reject) => {

        try {

            let deleteOne = await Model.destroy({
                where: condition
            });

            resolve(deleteOne);

        } catch (error) {

            reject(error);

        }
        
    });

};

let findManyUser = async (Model, payload) => {

    return new Promise(async (resolve, reject) => {

        let pageNumber = Number(payload.pageNumber);

        delete payload.pageNumber;

        try {

            let totalRecords = await Model.count({});

            let findMany = await Model.findAll({

                where: payload, attributes: { exclude: ['password'] },
                
                order: [['id', 'ASC']],

                offset: (pageNumber - 1) * PAGE_SIZE, limit: PAGE_SIZE,
            });

            resolve({ data: findMany, total: totalRecords, pageSize: PAGE_SIZE, pageNumber: pageNumber});

        } catch (error) {

            reject(error);

        }
    });

};
// let findManyGlobalLineReplaceableUnit = async (Model, payload) => {
//     return new Promise(async (resolve, reject) => {
//         // Extract pageNumber and pageSize (from the request body or query)
//         const pageNumber = Number(payload.pageNumber);
//         const pageSize = Number(payload.pageSize); // This is the `count` from req.body

//         // Remove pagination-related parameters from the payload to prevent them from being included in the query
//         delete payload.pageNumber;
//         delete payload.pageSize;

//         try {
//             if (pageNumber && pageSize) {
//                 // Count total records matching the query
//                 let totalRecords = await Model.count({ where: payload });

//                 // Fetch the records with pagination
//                 let findMany = await Model.findAll({
//                     raw: true,
//                     where: payload,
//                     order: [['partNumber', 'ASC']],
//                     offset: (pageNumber - 1) * pageSize,
//                     limit: pageSize,
//                 });

//                 resolve({ data: findMany, total: totalRecords, pageSize, pageNumber });
//             } else {
//                 // No pagination, return all records
//                 let findMany = await Model.findAll({
//                     where: payload,
//                     order: [['partNumber', 'ASC']],
//                 });

//                 resolve({ data: findMany });
//             }
//         } catch (error) {
//             reject(error);
//         }
//     });
// };

let findManyGlobalLineReplaceableUnit = async (Model, payload) => {
    return new Promise(async (resolve, reject) => {
        const pageNumber = payload.pageNumber ? Number(payload.pageNumber) : 1;
        const pageSize = payload.pageSize ? Number(payload.pageSize) : 10;

        // Remove pagination parameters
        delete payload.pageNumber;
        delete payload.pageSize;

        try {
            if (pageNumber > 0 && pageSize > 0) {
                const offset = (pageNumber - 1) * pageSize;

                // Count total records
                const totalRecords = await Model.count({ where: payload });

                // Fetch paginated data
                const findMany = await Model.findAll({
                    raw: true,
                    where: payload,
                    order: [['partNumber', 'ASC']],
                    offset,
                    limit: pageSize,
                });

                resolve({
                    data: findMany,
                    total: totalRecords,
                    pageSize,
                    pageNumber,
                });
            } else {
                // No pagination
                const findMany = await Model.findAll({
                    raw: true,
                    where: payload,
                    order: [['partNumber', 'ASC']],
                });

                resolve({ data: findMany });
            }
        } catch (error) {
            console.error('Error:', error);
            reject(error);
        }
    });
};

let findManyProject = async (Model, payload) => {

    return new Promise(async (resolve, reject) => {

        if (payload.pageNumber) {

            let pageNumber = Number(payload.pageNumber);
    
            delete payload.pageNumber;
    
            try {
    
                let totalRecords = await Model.count({});
    
                let findMany = await Model.findAll({
    
                    where: payload,
                    
                    order: [
                        ['projectName', 'ASC'],
                    ],
    
                    offset: (pageNumber - 1) * PAGE_SIZE, limit: PAGE_SIZE,
                });
    
                resolve({ data: findMany, total: totalRecords, pageSize: PAGE_SIZE, pageNumber: pageNumber});
    
            } catch (error) {
    
                reject(error);
    
            }

        } else {

            try {

                let findMany = await Model.findAll({
    
                    where: payload,
                    
                    order: [
                        ['projectName', 'ASC'],
                    ],

                });
    
                resolve({ data: findMany });
    
            } catch (error) {
    
                reject(error);
    
            }
        }
    });

};
let findManyStationList = async (Model, payload) => {
    return new Promise(async (resolve, reject) => {
        const pageNumber = Number(payload.pageNumber || payload.page || 1);
        const pageSize = Number(payload.pageSize || 20);

        // Remove pagination keys if needed
        delete payload.page;
        delete payload.pageNumber;
        delete payload.pageSize;

        try {
            if (pageNumber && pageSize) {
                const totalRecords = await Model.count({ where: payload });

                const findMany = await Model.findAll({
                    raw: true,
                    where: payload,
                    order: [['projectName', 'ASC']],
                    offset: (pageNumber - 1) * pageSize,
                    limit: pageSize,
                });

                resolve({
                    data: findMany,
                    total: totalRecords,
                    pageSize,
                    pageNumber
                });
            } else {
                const findMany = await Model.findAll({
                    where: payload,
                    order: [['projectName', 'ASC']],
                });

                resolve({ data: findMany });
            }
        } catch (error) {
            reject(error);
        }
    });
};

let findManyLRUItems = async (Model, payload,anotherMODEL) => {

    return new Promise(async (resolve, reject) => {

        if(payload.pageNumber) {

            let pageNumber = Number(payload.pageNumber);
    
            delete payload.pageNumber;
    
            try {
    
                let totalRecords = await Model.count({where: payload});
    
                let findMany = await Model.findAll({
    
                    where: payload,
                    
                    order: [
                        ['projectName', 'ASC'],
                    ],
    
                    offset: (pageNumber - 1) * PAGE_SIZE, limit: PAGE_SIZE,
                });

                let allData = await anotherMODEL.findAll({raw:true})
    
                resolve({ data: findMany, LRU:allData, total: totalRecords, pageSize: PAGE_SIZE, pageNumber: pageNumber});
    
            } catch (error) {
    
                reject(error);
    
            }
        } else {
    
            delete payload.pageNumber;
    
            try {
    
                let findMany = await Model.findAll({
    
                    where: payload,
                    
                    order: [
                        ['projectName', 'ASC'],
                    ],
                });
                let allData = await anotherMODEL.findAll({raw:true})
                resolve({ data: findMany,LRU:allData});
    
            } catch (error) {
    
                reject(error);
    
            }
        }
    });

};

module.exports = { createOne, createMany, deleteOne, findOne, findMany, updateOne, findManyUser, findManyGlobalLineReplaceableUnit, findManyProject, findManyStationList, findManyLRUItems };