# Restafary [![License][LicenseIMGURL]][LicenseURL] [![NPM version][NPMIMGURL]][NPMURL] [![Build Status][BuildStatusIMGURL]][BuildStatusURL]

[NPMIMGURL]: https://img.shields.io/npm/v/restafary.svg?style=flat
[BuildStatusURL]: https://github.com/coderaiser/node-restafary/actions?query=workflow%3A%22Node+CI%22 "Build Status"
[BuildStatusIMGURL]: https://github.com/coderaiser/node-restafary/workflows/Node%20CI/badge.svg
[LicenseIMGURL]: https://img.shields.io/badge/license-MIT-317BF9.svg?style=flat
[NPMURL]: https://npmjs.org/package/restafary "npm"
[LicenseURL]: https://tldrlegal.com/license/mit-license "MIT License"

**REST** for **CRUD** file operations.

## What is it?

**RE**presentational **S**tate **T**ransfer is an abstraction of the architecture of the World Wide Web.

**C**reate **R**ead **U**pdate **D**elete is 4 basic functions of persistent storage.

## Install

`npm i restafary --save`

## REST

|Name         |Method   |Query          |Body               |Description                    |
|:------------|:--------|:--------------|:------------------|:------------------------------|
|`fs`         |`GET`    |               |                   |get file or dir content        |
|             |         |`sort`         |                   |sort dir content by `name`,    |
|             |         |               |                   |`size` or `date`               |
|             |         |`order`        |                   |order of sorting, can be:      |
|             |         |               |                   |`asc` or `desc`                |
|             |         |`raw`          |                   |get file or raw dir content    |
|             |         |`size`         |                   |get file or dir size           |
|             |         |`raw-size`     |                   |get raw size                   |
|             |         |`hash`         |                   |get file hash                  |
|             |         |`download`     |                   |content disposition attachment |
|             |`PUT`    |               |file content       |create/write file              |
|             |         |`unzip`        |file content       |unzip and create/write file    |
|             |         |`dir`          |                   |create dir                     |
|             |`PATCH`  |               |diff               |patch file                     |
|             |`DELETE` |               |                   |delete file                    |
|             |         |`files`        |Array of names     |delete files                   |

## How to use?

```js
import http from 'node:http';
import {restafary} from 'restafary';
import express from 'express';

const app = express();
const server = http.createServer(app);

const port = 1337;
const ip = '0.0.0.0';

app.use(restafary({
    prefix: '/fs', // default
    root: '/', // default, can be string or function
}));

app.use(express.static(__dirname));
server.listen(port, ip);
```

### Custom deletion

Pass a `remove` function to `restafary` to replace the default deletion
operation. The middleware runs its usual validation before calling the function.
For a single item, the function receives the resolved filesystem path as
`remove(path)`. For `DELETE ?files`, it receives the resolved directory and
the validated array of names as `remove(path, names)`.

The middleware waits for the function to finish. A thrown error or rejected
promise uses the normal DELETE error response. Omit the option for the default
deletion behavior.

The package exports `supportsRemoveHook` so callers can check that the
installed version supports the option.

## License

MIT
