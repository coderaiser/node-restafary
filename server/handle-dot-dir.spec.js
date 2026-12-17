import {join, resolve, sep} from 'node:path';
import {test} from 'supertape';
import {handleDotFolder} from './handle-dot-dir.js';

const cwd = resolve('hello');

test('restafary: handle-dot-dir: .', (t) => {
    const result = handleDotFolder('.', cwd);
    const expected = cwd;
    
    t.equal(result, expected);
    t.end();
});

test('restafary: handle-dot-dir: ./', (t) => {
    const result = handleDotFolder('./', cwd);
    const expected = cwd;
    
    t.equal(result, expected);
    t.end();
});

test('restafary: handle-dot-dir: ./hello/', (t) => {
    const result = handleDotFolder('./hello/', cwd);
    const expected = join(cwd, 'hello') + sep;
    
    t.equal(result, expected);
    t.end();
});

test('restafary: handle-dot-dir: hello/', (t) => {
    const result = handleDotFolder('hello/', cwd);
    const expected = join(cwd, 'hello') + sep;
    
    t.equal(result, expected);
    t.end();
});

test('restafary: handle-dot-dir: absolute root', (t) => {
    const root = resolve('files');
    const result = handleDotFolder(root, cwd);

    t.equal(result, root);
    t.end();
});

test('restafary: handle-dot-dir: absolute root with forward slashes', (t) => {
    const root = resolve('files');
    const result = handleDotFolder(root.replaceAll(sep, '/'), cwd);

    t.equal(result, root);
    t.end();
});

test('restafary: handle-dot-dir: filesystem root', (t) => {
    const result = handleDotFolder('/', cwd);

    t.equal(result, '/');
    t.end();
});
