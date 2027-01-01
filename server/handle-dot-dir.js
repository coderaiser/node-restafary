import {
    isAbsolute,
    join,
    normalize,
} from 'node:path';

export const handleDotFolder = (root, cwd) => {
    if (root.startsWith('./')) {
        root = root.replace('./', '');
        return join(cwd, root);
    }
    
    if (root === '.')
        return cwd;
    
    if (root === '/')
        return root;
    
    if (isAbsolute(root))
        return normalize(root);
    
    return join(cwd, root);
};
