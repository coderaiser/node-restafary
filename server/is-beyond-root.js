import {
    basename,
    dirname,
    join,
    resolve,
    sep,
} from 'node:path';
import {readlink, realpath} from 'node:fs/promises';
import {tryToCatch} from 'try-to-catch';

const MISSING = [
    'ENOENT',
    'ENOTDIR',
];

const canonicalize = async (name, fileSystem = {
    readlink,
    realpath,
}) => {
    const [error, real] = await tryToCatch(fileSystem.realpath, name);
    
    if (!error)
        return real;
    
    if (!MISSING.includes(error.code))
        throw error;
    
    const parent = dirname(name);
    
    if (parent === name)
        return name;
    
    const realParent = await canonicalize(parent, fileSystem);
    const [linkError, target] = await tryToCatch(fileSystem.readlink, name);
    
    if (!linkError)
        return await canonicalize(resolve(realParent, target), fileSystem);
    
    return join(realParent, basename(name));
};

export const _canonicalize = canonicalize;

export const isBeyondRoot = async (name, root) => {
    const realName = await canonicalize(name);
    const realRoot = await canonicalize(resolve(root));
    const rootWithSep = realRoot.endsWith(sep) ? realRoot : realRoot + sep;
    
    return realName !== realRoot && !realName.startsWith(rootWithSep);
};
