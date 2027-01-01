import process from 'node:process';
import {Readable} from 'node:stream';
import {
    basename,
    extname,
    join,
    normalize,
    sep,
} from 'node:path';
import {webToWin} from 'mellow';
import * as ponse from 'ponse';
import currify from 'currify';
import {tryToCatch as _tryToCatch} from 'try-to-catch';
import {pipe} from 'pipe-io';
import {contentType} from 'mime-types';
import {fileTypeStream} from 'file-type';
import {checkPath} from './check-path.js';
import {handleDotFolder} from './handle-dot-dir.js';
import {isBeyondRoot} from './is-beyond-root.js';
import {get} from './fs/get.js';
import {put} from './fs/put.js';
import {patch} from './fs/patch.js';
import {remove} from './fs/remove.js';

const __dirname = import.meta.dirname;
const isUndefined = (a) => typeof a === 'undefined';
const isFn = (a) => typeof a === 'function';
const WIN = process.platform === 'win32';
const CWD = process.cwd();

const DOWNLOAD_ONLY_MIME_TYPES = new Set([
    'text/html',
    'application/xhtml+xml',
    'image/svg+xml',
    'text/xml',
    'application/xml',
    'text/javascript',
    'application/javascript',
    'application/ecmascript',
    'text/ecmascript',
]);

const isDownloadOnly = (mimeType) => {
    const [type] = String(mimeType).split(';');
    
    return DOWNLOAD_ONLY_MIME_TYPES.has(
        type
            .trim()
            .toLowerCase(),
    );
};

const Fs = {
    get,
    put,
    patch,
    remove,
};

const isDev = process.env.NODE_ENV === 'development';

export const supportsRemoveHook = true;

export const restafary = currify(async (options, request, response, next) => {
    const req = request;
    const res = response;
    const isFile = /^\/restafary\.js(\.map)?$/.test(req.url);
    
    const {
        prefix = '/fs',
        root = '/',
        tryToCatch = _tryToCatch,
        read,
        remove,
    } = options;
    
    const params = {
        root,
        request,
        response,
        tryToCatch,
        read,
        remove,
    };
    
    let name = ponse.getPathName(req);
    const is = !name.indexOf(prefix);
    
    if (isFile)
        return sendFile(req, res);
    
    if (!is)
        return next();
    
    name = name.replace(prefix, '') || '/';
    params.name = name;
    
    await onFS(params, (error, options, data) => {
        params.gzip = !error;
        
        if (options.name)
            params.name = options.name;
        
        if (!isUndefined(options.gzip))
            params.gzip = options.gzip;
        
        if (error)
            return ponse.sendError(error, params);
        
        if (!data)
            data = getMsg(name, req);
        
        ponse.send(data, params);
    });
});

function sendFile(request, response) {
    const dist = !isDev ? 'dist' : 'dist-dev';
    
    request.url = join(__dirname, '..', dist, request.url);
    
    const gzip = true;
    const name = request.url;
    
    ponse.sendFile({
        name,
        gzip,
        request,
        response,
    });
}

function getMsg(name, req) {
    let msg;
    const query = ponse.getQuery(req);
    const method = req.method.toLowerCase();
    
    name = basename(name);
    
    if (method !== 'put')
        msg = method;
    else if (query === 'dir')
        msg = 'make dir';
    else
        msg = 'save';
    
    msg = format(msg, name);
    
    return msg;
}

async function onFS(params, callback) {
    const {tryToCatch, read, remove} = params;
    const pathError = 'Could not write file/create directory in root on windows!';
    const p = params;
    const {name} = p;
    const query = ponse.getQuery(p.request);
    
    const optionsDefaults = {
        gzip: false,
        name: '.txt',
    };
    
    let root;
    
    if (isFn(params.root))
        root = params.root();
    else
        ({root} = params);
    
    root = handleDotFolder(root, CWD);
    const pathOS = webToWin(name, root);
    const pathWeb = join(root, name);
    
    const rootOS = normalize(root);
    const rootWithSep = rootOS.endsWith(sep) ? rootOS : rootOS + sep;
    const beyondRoot = pathWeb !== rootOS && !pathWeb.startsWith(rootWithSep);
    
    const {method} = p.request;
    
    if (method === 'PUT' && !checkPath({name, root, win: WIN}))
        return callback(pathError, optionsDefaults);
    
    const beyondError = Error('Path ' + pathWeb + ' beyond root ' + root + '!');
    
    if (beyondRoot)
        return callback(beyondError, optionsDefaults);
    
    const [linkError, beyondLink] = await tryToCatch(isBeyondRoot, pathOS, root);
    
    if (linkError)
        return callback(linkError, optionsDefaults);
    
    if (beyondLink)
        return callback(beyondError, optionsDefaults);
    
    switch(method) {
    case 'OPTIONS':
        p.response.setHeader('Access-Control-Allow-Origin', '*');
        p.response.setHeader('Access-Control-Allow-Methods', 'POST, GET, PUT, DELETE, OPTIONS');
        return callback(null, optionsDefaults);
    
    case 'PUT':
        return Fs.put(query, pathOS, p.request, (error) => {
            callback(error, optionsDefaults);
        });
    
    case 'PATCH':
        return Fs.patch(pathOS, p.request, (error) => {
            callback(error, optionsDefaults);
        });
    
    case 'DELETE': {
        const [error] = await tryToCatch(Fs.remove, query, pathOS, p.request, {
            remove,
        });
        
        callback(error, optionsDefaults);
        return;
    }
    
    case 'HEAD':
    case 'GET': {
        const [error, stream] = await tryToCatch(Fs.get, {
            query,
            path: pathOS,
            root,
            read,
        });
        
        if (error)
            return ponse.sendError(error, params);
        
        const {type, contentLength} = stream;
        
        const [streamError, fileStream, contentType] = await getContentType({
            type,
            pathWeb,
            stream,
            tryToCatch,
        });
        
        if (streamError)
            return ponse.sendError(streamError, params);
        
        ponse.setHeader(p);
        p.response.setHeader('Content-Type', contentType);
        p.response.setHeader('Content-Length', contentLength);
        p.response.setHeader('X-Content-Type-Options', 'nosniff');
        
        if (isDownloadOnly(contentType) && !p.response.hasHeader('Content-Disposition'))
            p.response.setHeader('Content-Disposition', 'attachment');
        
        if (method === 'HEAD')
            return p.response.end();
        
        await pipe([
            fileStream,
            p.response,
        ]);
    }
    }
}

function format(msg, name) {
    const status = 'ok';
    
    if (name)
        name = `("${name}")`;
    
    return `${msg}: ${status}${name}`;
}

async function getContentType({type, pathWeb, stream, tryToCatch}) {
    if (!type)
        return [null, stream, 'text/plain'];
    
    if (type === 'directory')
        return [null, stream, 'application/json'];
    
    const ext = extname(pathWeb);
    
    if (ext && type === 'file')
        return [null, stream, contentType(ext)];
    
    const [error, webStream] = await tryToCatch(fileTypeStream, Readable.toWeb(stream));
    
    if (error)
        return [error];
    
    const {fileType} = webStream;
    const typeStream = Readable.fromWeb(webStream);
    
    if (!fileType)
        return [null, typeStream, 'text/plain'];
    
    const {mime} = fileType;
    
    return [null, typeStream, mime];
}
