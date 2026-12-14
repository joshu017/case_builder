import test from 'node:test';
import assert from 'node:assert/strict';
import {arithmetic} from '../src/arithmetic';

test('numeric editor evaluates decimals, signs, precedence and multiplication symbols',()=>{
 for(const [expression,value] of Object.entries({'45-17.5':27.5,'5x12':60,'6+(17/2)':14.5,' 2 X (3 + .5) ':7,'-3*-2 + 4 × 2':14,'12/3/2':2,'4−1−2':1,'2e-3÷.5':.004,'0.1+0.2':.3,'1.2345678901234567':1.2345678901234567}))assert.equal(arithmetic(expression),value,expression);
});
test('numeric editor rejects partial, nonnumeric and unsafe expressions',()=>{
 for(const expression of ['','(3+4','4)','1 2','1.2.3','1/0','0/0','1e999','5x','2**3','2(3)','Math.PI','1;alert(1)','('.repeat(80)+'1'+')'.repeat(80)])assert.throws(()=>arithmetic(expression),expression);
});
