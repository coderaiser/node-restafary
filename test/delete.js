import {cwd} from 'node:process';
import {
    join,
    relative,
    resolve,
    sep,
} from 'node:path';
import {
    mkdtempSync,
    writeFileSync,
    existsSync,
} from 'node:fs';
import {tmpdir} from 'node:os';
import {
    mkdir,
    mkdtemp,
    readFile,
    rename,
    rm,
    writeFile,
} from 'node:fs/promises';
import {test, stub} from 'supertape';
import {tryToCatch} from 'try-to-catch';
import {serveOnce} from 'serve-once';
import {restafary} from '../server/restafary.js';

const {request} = serveOnce(restafary);

test('restafary: delete: no fs', async (t) => {
    const options = {
        root: '/tmp',
    };
    
    const {body} = await request('delete', '/123', {
        options,
    });
    
    t.match(body, 'Cannot DELETE /123', 'should return error message');
    t.end();
});

test('restafary: delete: path: ENOENT', async (t) => {
    const root = `/${Math.random()}`;
    
    const options = {
        root,
    };
    
    const {body} = await request.delete('/fs', {
        options,
    });
    
    const expected = `ENOENT: no such file or directory`;
    
    t.match(body, RegExp(expected), 'should return error message');
    t.end();
});

test('restafary: delete: files: parse error', async (t) => {
    const root = `/${Math.random()}`;
    const body = '{a: b}';
    
    const options = {
        root,
    };
    
    const res = await request.delete('/fs?files', {
        options,
        body,
    });
    
    const expected = 'xpected';
    
    t.match(res.body, expected, 'should return error message');
    t.end();
});

test('restafary: delete: files', async (t) => {
    const root = mkdtempSync(join(tmpdir(), 'restafary-'));
    
    writeFileSync(join(root, 'a'), 'a');
    writeFileSync(join(root, 'b'), 'b');
    
    await request.delete('/fs?files', {
        options: {
            root,
        },
        body: JSON.stringify(['a']),
    });
    
    t.notOk(existsSync(join(root, 'a')), 'should remove listed file');
    t.end();
});

test('restafary: delete: files: keep others', async (t) => {
    const root = mkdtempSync(join(tmpdir(), 'restafary-'));
    
    writeFileSync(join(root, 'a'), 'a');
    writeFileSync(join(root, 'b'), 'b');
    
    await request.delete('/fs?files', {
        options: {
            root,
        },
        body: JSON.stringify(['a']),
    });
    
    t.ok(existsSync(join(root, 'b')), 'should keep not listed file');
    t.end();
});

test('restafary: delete: files: should reject traversal outside root', async (t) => {
    const root = mkdtempSync(join(tmpdir(), 'restafary-'));
    const outside = join(tmpdir(), `restafary-outside-${Math.random()}.txt`);
    
    writeFileSync(outside, 'secret');
    
    await request.delete('/fs?files', {
        options: {
            root,
        },
        body: JSON.stringify([`../${outside.slice(tmpdir().length + 1)}`]),
    });
    
    t.ok(existsSync(outside), 'should not remove file outside root');
    t.end();
});

test('restafary: delete: files: should reject absolute path', async (t) => {
    const root = mkdtempSync(join(tmpdir(), 'restafary-'));
    const outside = join(tmpdir(), `restafary-outside-abs-${Math.random()}.txt`);
    
    writeFileSync(outside, 'secret');
    
    await request.delete('/fs?files', {
        options: {
            root,
        },
        body: JSON.stringify([outside]),
    });
    
    t.ok(existsSync(outside), 'should not remove file outside root');
    t.end();
});

async function withFiles(run) {
    const dir = await mkdtemp(resolve('.restafary-delete-'));
    const root = join(dir, 'root');
    
    const options = {
        root: relative(cwd(), root),
    };
    
    await mkdir(join(root, 'folder'), {
        recursive: true,
    });
    await writeFile(join(root, 'a'), 'first');
    await writeFile(join(root, 'b'), 'second');
    await writeFile(join(root, 'folder', 'nested'), 'third');
    await writeFile(join(dir, 'outside'), 'outside root');
    
    const [error] = await tryToCatch(run, {
        dir,
        root,
        options,
    });
    
    await rm(dir, {
        recursive: true,
        force: true,
    });
    
    if (error)
        throw error;
}

test('restafary: delete: hook: single item', async (t) => {
    await withFiles(async ({dir, root, options}) => {
        const source = join(root, 'a');
        const destination = join(dir, 'a');
        const remove = stub((path) => rename(path, destination));
        
        const {status} = await request.delete('/fs/a', {
            options: {
                ...options,
                remove,
            },
        });
        
        const result = {
            status,
            calls: remove.args,
            sourceExists: existsSync(source),
            content: await readFile(destination, 'utf8'),
        };
        
        const expected = {
            status: 200,
            calls: [
                [source],
            ],
            sourceExists: false,
            content: 'first',
        };
        
        t.deepEqual(result, expected);
    });
    
    t.end();
});

test('restafary: delete: hook: files', async (t) => {
    await withFiles(async ({dir, root, options}) => {
        const names = [
            'a',
            'folder',
        ];
        const remove = stub(async (path, names) => {
            for (const name of names)
                await rename(join(path, name), join(dir, name));
        });
        
        const {status} = await request.delete('/fs?files', {
            options: {
                ...options,
                remove,
            },
            body: JSON.stringify(names),
        });
        
        const result = {
            status,
            calls: remove.args,
            fileExists: existsSync(join(root, 'a')),
            folderExists: existsSync(join(root, 'folder')),
            unselectedExists: existsSync(join(root, 'b')),
            content: await readFile(join(dir, 'folder', 'nested'), 'utf8'),
        };
        
        const expected = {
            status: 200,
            calls: [
                [root + sep, names],
            ],
            fileExists: false,
            folderExists: false,
            unselectedExists: true,
            content: 'third',
        };
        
        t.deepEqual(result, expected);
    });
    
    t.end();
});

test('restafary: delete: hook: rejects invalid files before calling hook', async (t) => {
    await withFiles(async ({dir, root, options}) => {
        const remove = stub();
        const bodies = [
            '{',
            JSON.stringify({
                name: 'a',
            }),
            JSON.stringify(['a', 'folder/nested']),
            JSON.stringify(['a', 'folder\\nested']),
            JSON.stringify(['a', '..']),
            JSON.stringify(['a', join(dir, 'outside')]),
        ];
        
        const statuses = [];
        
        for (const body of bodies) {
            const {status} = await request.delete('/fs?files', {
                options: {
                    ...options,
                    remove,
                },
                body,
            });
            
            statuses.push(status);
        }
        
        const result = {
            statuses,
            calls: remove.args,
            sourceExists: existsSync(join(root, 'a')),
        };
        
        const expected = {
            statuses: [
                404,
                404,
                404,
                404,
                404,
                404,
            ],
            calls: [],
            sourceExists: true,
        };
        
        t.deepEqual(result, expected);
    });
    
    t.end();
});

test('restafary: delete: hook: rejects paths beyond root', async (t) => {
    await withFiles(async ({options}) => {
        const remove = stub();
        const {status, body} = await request.delete('/fs/..%2fother', {
            options: {
                ...options,
                remove,
            },
        });
        
        const result = {
            status,
            beyondRoot: body.includes('beyond root'),
            calls: remove.args,
        };
        
        const expected = {
            status: 404,
            beyondRoot: true,
            calls: [],
        };
        
        t.deepEqual(result, expected);
    });
    
    t.end();
});

test('restafary: delete: hook: returns errors and keeps source', async (t) => {
    await withFiles(async ({root, options}) => {
        const message = 'could not move file';
        const remove = stub().rejects(Error(message));
        
        const {status, body} = await request.delete('/fs/a', {
            options: {
                ...options,
                remove,
            },
        });
        
        const result = {
            status,
            body,
            sourceExists: existsSync(join(root, 'a')),
        };
        
        const expected = {
            status: 404,
            body: message,
            sourceExists: true,
        };
        
        t.deepEqual(result, expected);
    });
    
    t.end();
});
