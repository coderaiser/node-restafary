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

const canonicalize = async (name) => {
    const [error, real] = await tryToCatch(realpath, name);
    
    if (!error)
        return real;
    
    if (!MISSING.includes(error.code))
        throw error;
    
    const parent = dirname(name);
    
    if (parent === name)
        return name;
    
    const realParent = await canonicalize(parent);
    const [linkError, target] = await tryToCatch(readlink, name);
    
    if (!linkError)
        return await canonicalize(resolve(realParent, target));
    
    return join(realParent, basename(name));
};

export const isBeyondRoot = async (name, root) => {
    const realName = await canonicalize(name);
    const realRoot = await canonicalize(resolve(root));
    const rootWithSep = realRoot.endsWith(sep) ? realRoot : realRoot + sep;
    
    return realName !== realRoot && !realName.startsWith(rootWithSep);
};
