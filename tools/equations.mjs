// Build local, self-contained formulae. The website never executes TeX.
import {entries} from '../site/experiments.js';
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const out=new URL('../site/assets/equations/',import.meta.url);
const cwd=mkdtempSync(join(tmpdir(),'lab-equations-'));
function run(tool,args){
  try{return execFileSync(tool,args,{cwd,encoding:'utf8',windowsHide:true,timeout:45000,stdio:'pipe'})}
  catch(error){
    console.error(error.stdout?.slice(-1100),error.stderr?.slice(-800));
    throw new Error(tool+' failed, '+(error.code??error.status));
  }
}
try{
  const preamble='\\documentclass[10pt]{article}\n\\usepackage{amsmath}\n\\pagestyle{empty}\n'+
    '\\newcommand{\\ket}[1]{\\lvert #1\\rangle}\n\\begin{document}\n';
  const pages=entries.map(({equation})=>'\\['+equation+'\\]').join('\n\\newpage\n');
  writeFileSync(join(cwd,'journal.tex'),preamble+pages+'\n\\end{document}\n');
  const miktex=run('latex',['--version']).includes('MiKTeX');
  run('latex',[...(miktex?['--disable-installer']:[]),'-no-shell-escape','-interaction=nonstopmode','-halt-on-error','journal.tex']);
  run('dvisvgm',['--no-fonts','--exact-bbox','--precision=4','--page=1-','--output=eq-%p.svg','journal.dvi']);
  mkdirSync(out,{recursive:true});
  for(const [i,{id,equation}] of entries.entries()){
    const raw=readFileSync(join(cwd,'eq-'+(i+1)+'.svg'),'utf8');
    const hash=createHash('sha256').update(equation).digest('hex');
    const [,box]=raw.match(/viewBox=['"]([^'"]+)['"]/);
    const [x,y,w,h]=box.split(/\s+/).map(Number);
    const size=n=>Math.round((n+2)*2);
    const svg=raw.slice(raw.indexOf('<svg')).replace(/<svg[^>]*>/,
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '+
      'width="'+size(w)+'" height="'+size(h)+'" fill="#d9f5ff" viewBox="'+[x-1,y-1,w+2,h+2].join(' ')+'">\n'+
      '<!-- TeX SHA256 '+hash+' -->').replace(/#000(?:000)?(?=['"])/g,'#d9f5ff');
    writeFileSync(new URL(id+'.svg',out),svg);
    console.log(id,size(w),size(h));
  }
}finally{
  // Only the unique scratch directory allocated by mkdtemp above.
  rmSync(cwd,{recursive:true,force:true});
}
