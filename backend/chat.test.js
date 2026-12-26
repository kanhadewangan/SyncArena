import {expect,test} from 'vitest';
import {validateMessage} from '../public/chat.js';

test('preserves spaces inside a message and trims outer whitespace',()=>{
    expect(validateMessage('  hello  from café 👋  ')).toEqual({message:'hello  from café 👋'});
});
test('enforces the length limit and rejects invalid messages',()=>{
    expect(validateMessage('a'.repeat(200)).message).toHaveLength(200);
    for(const value of [null,{},23,'','   ','\u200b','\n','x\ny','a'.repeat(201)]){
        expect(validateMessage(value).error).toBeTruthy();
    }
});
