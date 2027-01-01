import check from 'checkup';
import {remove as flopRemove} from 'flop';
import {pullout} from 'pullout';

const isString = (a) => typeof a === 'string';

const isSafeName = (name) => {
    if (!isString(name) || !name)
        return false;
    
    if (name === '.' || name === '..')
        return false;
    
    return !/[/\\\0]/.test(name);
};

export const _isSafeName = isSafeName;

export const remove = async (query, name, readStream, {remove: removeFiles = flopRemove} = {}) => {
    check
        .type('name', name, 'string')
        .type('readStream', readStream, 'object')
        .check({
            query,
        });
    
    if (query !== 'files')
        return await removeFiles(name);
    
    const files = await getBody(readStream);
    
    if (!Array.isArray(files) || !files.every(isSafeName))
        throw Error('"files" should contain only file names without path separators');
    
    await removeFiles(name, files);
};

async function getBody(readStream) {
    const data = await pullout(readStream, 'string');
    
    return JSON.parse(data);
}
