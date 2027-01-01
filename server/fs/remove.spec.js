import {test} from 'supertape';
import {_isSafeName} from './remove.js';

test('restafary: remove: rejects non-string file name', (t) => {
    const result = _isSafeName(null);
    
    t.notOk(result);
    t.end();
});

test('restafary: remove: rejects empty file name', (t) => {
    const result = _isSafeName('');
    
    t.notOk(result);
    t.end();
});

test('restafary: remove: rejects "." as file name', (t) => {
    const result = _isSafeName('.');
    
    t.notOk(result);
    t.end();
});

test('restafary: remove: rejects ".." as file name', (t) => {
    const result = _isSafeName('..');
    
    t.notOk(result);
    t.end();
});
