import fs from 'node:fs';
import path from 'node:path';
import solc from 'solc';
const sources = Object.fromEntries(['InvoicePayments', 'DemoUSD', 'ExecutionVerifier', 'AtomicExecutionSimulator'].map(name => [`contracts/${name}.sol`, {content: fs.readFileSync(`contracts/${name}.sol`, 'utf8')} ]));
const result = JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources,settings:{optimizer:{enabled:true,runs:200},evmVersion:'cancun',outputSelection:{'*':{'*':['abi','evm.bytecode','evm.deployedBytecode']}}}}), {import:(name:string)=> {
  try{return {contents:fs.readFileSync(path.resolve('node_modules',name),'utf8')}}catch{return {error:`Missing import: ${name}`}}
}}));
const errors=result.errors?.filter((e:any)=>e.severity==='error') ?? [];
if(errors.length) throw new Error(errors.map((e:any)=>e.formattedMessage).join('\n'));
fs.mkdirSync('src/contracts',{recursive:true}); fs.mkdirSync('artifacts',{recursive:true});
for (const name of ['InvoicePayments','DemoUSD','ExecutionVerifier','AtomicExecutionSimulator']) {
  const c=result.contracts[`contracts/${name}.sol`][name];
  const artifact={contractName:name,compiler:solc.version(),abi:c.abi,bytecode:`0x${c.evm.bytecode.object}`,deployedBytecode:`0x${c.evm.deployedBytecode.object}`,...(name==='ExecutionVerifier'?{immutableReferences:c.evm.deployedBytecode.immutableReferences}:{})};
  fs.writeFileSync(`src/contracts/${name}.json`,JSON.stringify(artifact,null,2)+'\n');
  console.log(`${name}: ${c.evm.bytecode.object.length/2} bytes`);
}
