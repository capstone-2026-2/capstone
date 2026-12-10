// Dependency-free syntax transpilation when TypeScript is available. Does not resolve imports or check types.
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
let count = 0; let failures = 0;
function walk(dir) {
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})) {
    const name=path.join(dir,entry.name);
    if(entry.isDirectory() && !['node_modules','.next','dist','out'].includes(entry.name)) walk(name);
    else if(entry.isFile() && /\.(ts|tsx)$/.test(name) && !name.endsWith('.d.ts')) {
      count++;
      const result=ts.transpileModule(fs.readFileSync(name,'utf8'),{fileName:name,reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ES2023,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX,isolatedModules:true}});
      for(const d of result.diagnostics??[]) if(d.category===ts.DiagnosticCategory.Error) {failures++;console.error(name,ts.flattenDiagnosticMessageText(d.messageText,'\n'));}
    }
  }
}
for(const dir of ['apps','packages','tests']) walk(dir);
console.log(`${count} TypeScript/TSX files; ${failures} transpilation errors (syntax only).`);
process.exitCode=failures?1:0;
