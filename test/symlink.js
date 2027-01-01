import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import {test} from 'supertape';
import {serveOnce} from 'serve-once';
import {restafary} from '../server/restafary.js';

const {request} = serveOnce(restafary);

const createTree = () => {
    const dir = mkdtempSync(join(tmpdir(), 'restafary-symlink-'));
    const root = join(dir, 'served');
    const secret = join(dir, 'secret.txt');
    
    mkdirSync(root);
    writeFileSync(secret, 'secret');
    symlinkSync(secret, join(root, 'escape.txt'));
    
    return {
        root,
        secret,
        remove: () => rmSync(dir, {
            recursive: true,
        }),
    };
};

test('restafary: symlink beyond root: get', async (t) => {
    const {
        root,
        secret,
        remove,
    } = createTree();
    
    const {status} = await request.get('/fs/escape.txt', {
        options: {
            root,
        },
    });
    
    const exists = existsSync(secret);
    
    remove();
    
    const result = [status, exists];
    const expected = [404, true];
    
    t.deepEqual(result, expected);
    t.end();
});

test('restafary: symlink beyond root: put', async (t) => {
    const {
        root,
        secret,
        remove,
    } = createTree();
    
    const {status} = await request.put('/fs/escape.txt', {
        options: {
            root,
        },
    });
    
    const exists = existsSync(secret);
    
    remove();
    
    const result = [status, exists];
    const expected = [404, true];
    
    t.deepEqual(result, expected);
    t.end();
});

test('restafary: symlink beyond root: delete', async (t) => {
    const {
        root,
        secret,
        remove,
    } = createTree();
    
    const {status} = await request.delete('/fs/escape.txt', {
        options: {
            root,
        },
    });
    
    const exists = existsSync(secret);
    
    remove();
    
    const result = [status, exists];
    const expected = [404, true];
    
    t.deepEqual(result, expected);
    t.end();
});
