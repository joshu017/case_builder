// Numeric editor grammar only. No identifiers, function calls or JS evaluation.
export function arithmetic(source:string):number {
 const error=()=>new Error('Enter a number or an expression such as 6+(17/2).');
 if(source.length>1024)throw error();
 const s=source.trim().replace(/[xX×]/g,'*').replace(/÷/g,'/').replace(/−/g,'-');
 const decimal=/(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/y;
 let i=0,operations=0;
 function peek(){while(i<s.length&&/\s/.test(s[i]))i++;return s[i];}
 function finite(value:number){
  if(!Number.isFinite(value))throw Error('The result must be a finite number.');
  return value;
 }
 function factor(depth:number):number {
  if(depth>64)throw error();
  const sign=peek();
  if(sign==='-'||sign==='+'){i++;return (sign==='-'?-1:1)*factor(depth+1);}
  if(sign==='('){
   i++;const value=sum(depth+1);
   if(peek()!==')')throw error();
   i++;return value;
  }
  decimal.lastIndex=i;
  const token=decimal.exec(s);
  if(!token)throw error();
  i=decimal.lastIndex;
  return finite(Number(token[0]));
 }
 function product(depth:number){
  let value=factor(depth);
  while(peek()==='*'||peek()==='/'){
   const op=s[i++],right=factor(depth);operations++;
   if(op==='/'&&right===0)throw Error('Cannot divide by zero.');
   value=finite(op==='*'?value*right:value/right);
  }
  return value;
 }
 function sum(depth:number){
  let value=product(depth);
  while(peek()==='+'||peek()==='-'){
   const op=s[i++],right=product(depth);operations++;
   value=finite(op==='+'?value+right:value-right);
  }
  return value;
 }
 const result=sum(0);
 if(peek()!==undefined)throw error();
 // Suppress floating-point noise from arithmetic, preserving literal inputs.
 return operations?finite(Number(result.toPrecision(15))):result;
}
