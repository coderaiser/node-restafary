import {Buffer} from 'node:buffer';
import {Readable} from 'node:stream';
import {normalize} from 'node:path';
import {createRequire} from 'node:module';
import {test, stub} from 'supertape';
import {tryCatch} from 'try-catch';
import {serveOnce} from 'serve-once';
import {webToWin} from 'mellow';
import {restafary} from '../server/restafary.js';

const __dirname = import.meta.dirname;
const require = createRequire(import.meta.url);

const fixture = {
    get: require(`${__dirname}/fixture/get`),
    getRaw: require(`${__dirname}/fixture/get-raw`),
};

const {request} = serveOnce(restafary, {
    root: __dirname,
});

const {stringify, parse} = JSON;

const {assign} = Object;

test('restafary: path traversal beyond root', async (t) => {
    const root = '/tmp';
    
    const {body} = await request.get('/fs..%2f..%2fetc/passwd', {
        options: {
            root,
        },
    });
    
    const expected = `Path ${normalize('/etc/passwd')} beyond root ${normalize(root)}!`;
    
    t.equal(body, expected, 'should return beyond root message');
    t.end();
});

test('restafary: path traversal', async (t) => {
    const {body} = await request.get('/fs/', {
        options: {
            root: '/',
        },
    });
    
    const [error] = tryCatch(JSON.parse, body);
    
    t.notOk(error, 'should not throw');
    t.end();
});

test('restafary: path traversal, not default root', async (t) => {
    const {body} = await request.get('/fs/fixture', {
        options: {
            root: __dirname,
        },
    });
    
    const [error] = tryCatch(JSON.parse, body);
    
    t.notOk(error, 'should not throw');
    t.end();
});

test('restafary: path traversal: "."', async (t) => {
    const {status} = await request.get('/fs/fixture');
    
    t.equal(status, 200, 'status code should be OK');
    t.end();
});

test('restafary: get: "raw": status', async (t) => {
    const {status} = await request.get('/fs/fixture/get-raw?raw');
    
    t.equal(status, 200, 'status code should be OK');
    t.end();
});

test('restafary: get: "raw": body: name', async (t) => {
    const {body} = await request.get('/fs/fixture/get-raw?raw');
    const [{name}] = JSON.parse(body).files;
    
    t.equal(name, 'hello.txt', 'should return raw data');
    t.end();
});

test('restafary: get: "raw": directory: size', async (t) => {
    const {body} = await request.get('/fs/fixture/get-raw?raw');
    const [{size}] = JSON.parse(body).files;
    
    t.equal(size, 6, 'should return raw data');
    t.end();
});

test('restafary: get: "raw": directory: raw-size', async (t) => {
    const {body} = await request.get('/fs/fixture/get-raw/hello.txt?raw-size');
    
    t.equal(body, '6', 'should return raw data');
    t.end();
});

test('restafary: get: "raw": body: mode', async (t) => {
    const {body} = await request.get('/fs/fixture/get-raw?raw');
    const expected = JSON.parse(body).mode;
    
    t.deepEqual(fixture.getRaw.mode, expected, 'should return raw data');
    t.end();
});

test('restafary: get: status', async (t) => {
    const {status} = await request.get('/fs/fixture/get');
    
    t.equal(status, 200, 'status code should be OK');
    t.end();
});

test('restafary: get: body: name', async (t) => {
    const {body} = await request.get('/fs/fixture/get', {
        type: 'json',
    });
    
    t.deepEqual(fixture.get.name, body.name, 'should return data');
    t.end();
});

test('restafary: get: body: size', async (t) => {
    const {body} = await request.get('/fs/fixture/get', {
        type: 'json',
    });
    
    t.deepEqual(fixture.get.size, body.size, 'should return data');
    t.end();
});

test('restafary: get: body: mode', async (t) => {
    const {body} = await request.get('/fs/fixture/get', {
        type: 'json',
    });
    
    t.deepEqual(fixture.get.mode, body.mode, 'should return data');
    t.end();
});

test('restafary: get: sort by name', async (t) => {
    const root = __dirname;
    const path = './';
    
    const files = [{
        name: '.readify.js',
        size: '3.46kb',
        date: '12.01.2017',
        owner: 'root',
        mode: 'rw- rw- r--',
    }, {
        name: 'readdir.js',
        size: '1.59kb',
        date: '12.01.2017',
        owner: 'root',
        mode: 'rw- rw- r--',
    }];
    
    const str = stringify({
        path,
        files,
    });
    
    const stream = Readable.from(str);
    
    assign(stream, {
        contentLength: Buffer.byteLength(str),
        type: 'directory',
    });
    
    const read = stub().returns(stream);
    
    const {request} = serveOnce(restafary, {
        root,
        read,
    });
    
    await request.get('/fs/bin?sort=name');
    
    const order = 'asc';
    const sort = 'name';
    
    t.calledWith(read, [
        webToWin('/bin', root), {
            sort,
            order,
            root,
        },
    ], 'should call readify with sort "name"');
    t.end();
});

test('restafary: get: sort by size', async (t) => {
    const root = __dirname;
    const path = '';
    const files = [];
    
    const str = stringify({
        path,
        files,
    });
    
    const stream = Readable.from(str);
    
    assign(stream, {
        type: 'directory',
        contentLength: Buffer.byteLength(str),
    });
    
    const read = stub().returns(stream);
    
    const {request} = serveOnce(restafary, {
        root,
        read,
    });
    
    await request.get('/fs/bin?sort=size');
    
    const order = 'asc';
    const sort = 'size';
    
    t.calledWith(read, [
        webToWin('/bin', root), {
            sort,
            order,
            root,
        },
    ], 'should call readify with sort "size"');
    t.end();
});

test('restafary: get: sort by order', async (t) => {
    const root = __dirname;
    const path = '';
    const files = [];
    
    const str = stringify({
        path,
        files,
    });
    
    const stream = Readable.from(str);
    
    assign(stream, {
        contentLength: Buffer.byteLength(str),
        type: 'directory',
    });
    
    const read = stub().returns(stream);
    
    const {request} = serveOnce(restafary, {
        root,
        read,
    });
    
    await request.get('/fs/bin?order=desc&sort=time');
    
    const sort = 'time';
    const order = 'desc';
    
    t.calledWith(read, [
        webToWin('/bin', root), {
            sort,
            order,
            root,
        },
    ], 'should call readify with sort and order');
    t.end();
});

test('restafary: path traversal: emoji', async (t) => {
    const url = encodeURI('/fs/fixture/🎉/');
    
    const {body} = await request.get(url, {
        type: 'json',
        options: {
            root: __dirname,
        },
    });
    
    delete body.files[0].owner;
    delete body.files[0].mode;
    delete body.files[0].date;
    delete body.files[0].time;
    
    const expected = {
        path: '/fixture/🎉/',
        files: [{
            name: 'hello.txt',
            size: '6b',
            type: 'file',
        }],
    };
    
    t.deepEqual(body, expected);
    t.end();
});

test('restafary: path traversal: zip', async (t) => {
    const {body} = await request.get('/fs/fixture/dir.zip/', {
        options: {
            root: __dirname,
        },
    });
    
    const expected = stringify({
        path: '/fixture/dir.zip/',
        files: [{
            name: 'dir',
            size: '0b',
            date: '28.08.2017',
            mode: 'rw- rw- rw-',
            type: 'directory',
            owner: 'root',
            time: '11:24:38',
        }],
    }, null, 4);
    
    t.equal(body, expected);
    t.end();
});

test('restafary: path traversal: zip: download', async (t) => {
    const {headers} = await request.get('/fs/fixture/get.zip/hello.txt?download', {
        options: {
            root: __dirname,
        },
    });
    
    const result = headers.get('Content-Disposition');
    const expected = `attachment; filename="hello.txt"; filename*=UTF-8''hello.txt`;
    
    t.equal(result, expected);
    t.end();
});

test('restafary: get: download: plain text has filename', async (t) => {
    const {headers} = await request.get('/fs/fixture/get-raw/hello.txt?download', {
        options: {
            root: __dirname,
        },
    });
    
    const result = headers.get('Content-Disposition');
    const expected = `attachment; filename="hello.txt"; filename*=UTF-8''hello.txt`;
    
    t.equal(result, expected);
    t.end();
});

test('restafary: get: download: svg keeps filename', async (t) => {
    const {headers} = await request.get('/fs/fixture/evil.svg?download', {
        options: {
            root: __dirname,
        },
    });
    
    const result = headers.get('Content-Disposition');
    const expected = `attachment; filename="evil.svg"; filename*=UTF-8''evil.svg`;
    
    t.equal(result, expected);
    t.end();
});

test('restafary: get: download: html keeps filename', async (t) => {
    const {headers} = await request.get('/fs/fixture/index.html?download', {
        options: {
            root: __dirname,
        },
    });
    
    const result = headers.get('Content-Disposition');
    const expected = `attachment; filename="index.html"; filename*=UTF-8''index.html`;
    
    t.equal(result, expected);
    t.end();
});

test('restafary: get: content type', async (t) => {
    const {headers} = await request.get('/fs/fixture/index.html');
    const contentType = headers.get('Content-Type');
    const expected = 'text/html; charset=utf-8';
    
    t.equal(contentType, expected, 'should set content type');
    t.end();
});

test('restafary: get: content type: no extension', async (t) => {
    const {headers} = await request.get('/fs/fixture/image');
    const contentType = headers.get('Content-Type');
    const expected = 'image/x-icon';
    
    t.equal(contentType, expected, 'should set content type');
    t.end();
});

test('restafary: get: content type: unknown file', async (t) => {
    const stream = Readable.from('unknown content');
    
    assign(stream, {
        type: 'unknown',
        contentLength: Buffer.byteLength('unknown content'),
    });
    
    const read = stub().returns(stream);
    
    const {request} = serveOnce(restafary, {
        root: __dirname,
        read,
    });
    
    const {headers} = await request.get('/fs/fixture/unknown');
    const result = headers.get('content-type');
    
    t.match(result, 'text/plain');
    t.end();
});

test('restafary: get: file: content length', async (t) => {
    const {headers} = await request.get('/fs/fixture/index.html');
    const contentType = headers.get('Content-Length');
    const expected = '14';
    
    t.equal(contentType, expected, 'should set content length');
    t.end();
});

test('restafary: get: dir: content length', async (t) => {
    const {headers} = await request.get('/fs/fixture/dir.zip');
    const contentType = headers.get('Content-Length');
    const expected = '232';
    
    t.equal(contentType, expected, 'should set content length');
    t.end();
});

test('restafary: zip size', async (t) => {
    const {body} = await request.get('/fs/fixture/dir.zip/dir?size', {
        options: {
            root: __dirname,
        },
    });
    
    const expected = '6b';
    
    t.equal(body, expected);
    t.end();
});

test('restafary: outer size', async (t) => {
    const {body} = await request.get('/fs/fixture/dir.zip?size', {
        options: {
            root: __dirname,
        },
    });
    
    const expected = '232b';
    
    t.equal(body, expected);
    t.end();
});

test('restafary: zip: hash', async (t) => {
    const {body} = await request.get('/fs/fixture/dir.zip/dir?hash', {
        options: {
            root: __dirname,
        },
    });
    
    const {length} = 'ce5a6d585669be2da407f6b2616128b3bc755c62';
    
    t.equal(body.length, length);
    t.end();
});

test('restafary: zip: hash: content length', async (t) => {
    const {headers} = await request.get('/fs/fixture/dir.zip/dir?hash', {
        options: {
            root: __dirname,
        },
    });
    
    const result = headers.get('content-length');
    const expected = '40';
    
    t.equal(result, expected);
    t.end();
});

test('restafary: get: nbsp', async (t) => {
    const {body} = await request.get('/fs/hello&nbsp;world', {
        options: {
            root: __dirname,
        },
    });
    
    t.match(body, '\xa0');
    t.end();
});

test('restafary: get: error: EACCESS', async (t) => {
    const error = Error('EACCESS');
    const tryToCatch = stub().resolves([error]);
    
    const {request} = serveOnce(restafary, {
        root: __dirname,
        tryToCatch,
    });
    
    const {body} = await request.get('/fs/hello', {
        options: {
            root: __dirname,
        },
    });
    
    t.equal(body, 'EACCESS');
    t.end();
});

test('restafary: get: ./fixture', async (t) => {
    const {body} = await request.get('/fs/get.json', {
        options: {
            root: './test/fixture/',
        },
    });
    
    const [error] = tryCatch(parse, body);
    
    t.notOk(error);
    t.end();
});

test('restafary: path traversal: sibling directory', async (t) => {
    const root = '/tmp/root';
    
    const {body} = await request.get('/fs..%2Froot-sibling%2Fsecret.txt', {
        options: {
            root,
        },
    });
    
    const name = normalize('/tmp/root-sibling/secret.txt');
    const expected = `Path ${name} beyond root ${normalize(root)}!`;
    
    t.equal(body, expected, 'should reject sibling path that starts with root name');
    t.end();
});

test('restafary: get: root: function', async (t) => {
    const {status} = await request.get('/fs/fixture/index.html', {
        options: {
            root: () => __dirname,
        },
    });
    
    t.equal(status, 200);
    t.end();
});

test('restafary: get: content type: detect error', async (t) => {
    let count = 0;
    
    const tryToCatch = async (fn, ...args) => {
        if (++count === 3)
            return [
                Error('type error'),
            ];
        
        return [null, await fn(...args)];
    };
    
    const {body} = await request.get('/fs/fixture/image', {
        options: {
            root: __dirname,
            tryToCatch,
        },
    });
    
    t.match(body, 'type error');
    t.end();
});

test('restafary: get: restafary.js', async (t) => {
    const {body} = await request.get('/restafary.js', {
        options: {
            root: __dirname,
        },
    });
    
    t.notMatch(body, 'Cannot GET', 'should not pass client file to next');
    t.end();
});

test('restafary: get: security: html is not sniffable', async (t) => {
    const {headers} = await request.get('/fs/fixture/index.html', {
        options: {
            root: __dirname,
        },
    });
    
    t.equal(headers.get('x-content-type-options'), 'nosniff', 'should set X-Content-Type-Options: nosniff');
    t.end();
});

test('restafary: get: security: html is forced to download', async (t) => {
    const {headers} = await request.get('/fs/fixture/index.html', {
        options: {
            root: __dirname,
        },
    });
    
    t.match(headers.get('content-disposition'), 'attachment', 'should force download of html files served from fs');
    t.end();
});

test('restafary: get: security: svg is not sniffable', async (t) => {
    const {headers} = await request.get('/fs/fixture/evil.svg', {
        options: {
            root: __dirname,
        },
    });
    
    t.equal(headers.get('x-content-type-options'), 'nosniff', 'should set X-Content-Type-Options: nosniff for svg');
    t.end();
});

test('restafary: get: security: svg is forced to download', async (t) => {
    const {headers} = await request.get('/fs/fixture/evil.svg', {
        options: {
            root: __dirname,
        },
    });
    
    t.match(headers.get('content-disposition'), 'attachment', 'should force download of svg files served from fs');
    t.end();
});

test('restafary: get: security: plain text is not forced to download', async (t) => {
    const {headers} = await request.get('/fs/fixture/get-raw/hello.txt', {
        options: {
            root: __dirname,
        },
    });
    
    t.notOk(headers.get('content-disposition'), 'should not force download of harmless text files');
    t.end();
});
