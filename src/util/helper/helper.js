function hasDuplicates(array, property) {

    const seen = new Set();

    for (const obj of array) {
        const value = obj[property];
        if (seen.has(value)) {
            return true;
        };

        seen.add(value);

    };

    return false;

};

function toCSV(data) {

    return data.forEach(entry => {

        const csvLine = Object.values(entry).map(value => {
            if (typeof value === 'string' && value.includes(',')) {
              return `"${value}"`;
            }
            return value;
        }).join(',') + '\n';
      
       return csvLine;
       
    });

};

module.exports = { hasDuplicates, toCSV };
