import {join} from 'node:path';
import process from 'node:process';
import {tmpdir} from 'node:os';
import {
    mkdirSync,
    mkdtempSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import {test} from 'supertape';
import {tryToCatch} from 'try-to-catch';
import {_canonicalize, isBeyondRoot} from './is-beyond-root.js';

const createTree = () => {
    const dir = mkdtempSync(join(tmpdir(), 'restafary-root-'));
    const root = join(dir, 'served');
    const outside = join(dir, 'outside');
    
    mkdirSync(root);
    mkdirSync(outside);
    writeFileSync(join(outside, 'secret.txt'), 'secret');
    writeFileSync(join(root, 'inside.txt'), 'inside');
    symlinkSync('../outside/secret.txt', join(root, 'escape.txt'));
    symlinkSync(outside, join(root, 'escape-dir'));
    symlinkSync(join(outside, 'new.txt'), join(root, 'dangling.txt'));
    symlinkSync('inside.txt', join(root, 'alias.txt'));
    symlinkSync(root, join(dir, 'root-link'));
    
    return {
        root,
        rootLink: join(dir, 'root-link'),
        remove: () => rmSync(dir, {
            recursive: true,
        }),
    };
};

test('restafary: canonicalize: missing filesystem root', async (t) => {
    const realpath = async () => {
        const error = Error('missing root');
        
        error.code = 'ENOENT';
        throw error;
    };
    
    const result = await _canonicalize('/', {
        realpath,
    });
    
    t.equal(result, '/');
    t.end();
});

test('restafary: isBeyondRoot: invalid path error', async (t) => {
    const [error] = await tryToCatch(isBeyondRoot, '\0', process.cwd());
    
    t.ok(error);
    t.end();
});

test('restafary: isBeyondRoot: symlink to file beyond root', async (t) => {
    const tree = createTree();
    const result = await isBeyondRoot(join(tree.root, 'escape.txt'), tree.root);
    
    tree.remove();
    
    t.ok(result);
    t.end();
});

test('restafary: isBeyondRoot: file in symlinked directory beyond root', async (t) => {
    const tree = createTree();
    const result = await isBeyondRoot(join(tree.root, 'escape-dir/secret.txt'), tree.root);
    
    tree.remove();
    
    t.ok(result);
    t.end();
});

test('restafary: isBeyondRoot: dangling symlink beyond root', async (t) => {
    const tree = createTree();
    const result = await isBeyondRoot(join(tree.root, 'dangling.txt'), tree.root);
    
    tree.remove();
    
    t.ok(result);
    t.end();
});

test('restafary: isBeyondRoot: symlink inside root', async (t) => {
    const tree = createTree();
    const result = await isBeyondRoot(join(tree.root, 'alias.txt'), tree.root);
    
    tree.remove();
    
    t.notOk(result);
    t.end();
});

test('restafary: isBeyondRoot: new file', async (t) => {
    const tree = createTree();
    const result = await isBeyondRoot(join(tree.root, 'new.txt'), tree.root);
    
    tree.remove();
    
    t.notOk(result);
    t.end();
});

test('restafary: isBeyondRoot: path inside file', async (t) => {
    const tree = createTree();
    const result = await isBeyondRoot(join(tree.root, 'inside.txt/hello'), tree.root);
    
    tree.remove();
    
    t.notOk(result);
    t.end();
});

test('restafary: isBeyondRoot: root is a symlink', async (t) => {
    const tree = createTree();
    const result = await isBeyondRoot(join(tree.rootLink, 'inside.txt'), tree.rootLink);
    
    tree.remove();
    
    t.notOk(result);
    t.end();
});
