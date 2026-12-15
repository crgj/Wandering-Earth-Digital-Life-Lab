// Generate the same bare 'three' module for the site and its local add-ons.
// Keep every public name mentioned by the JS sources, including namespace
// property reads and named imports. Extra matches in comments are harmless.
import {readdir,readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import * as three from 'three';

const root=fileURLToPath(new URL('../',import.meta.url));
const site=new URL('../site/',import.meta.url);
const settings={
  absWorkingDir:root,bundle:true,format:'esm',target:'es2020',minify:true,legalComments:'inline',
  banner:{js:'/*! Three.js r'+three.REVISION+' | MIT | see three-LICENSE.txt | npm run build:engine */'}
};
const addons=[
  ['loaders/GLTFLoader','GLTFLoader'],
  ['objects/Reflector','Reflector'],
  ['renderers/CSS3DRenderer','CSS3DRenderer,CSS3DObject'],
  ['utils/SkeletonUtils','clone']
];
// Leave 'three' external so add-ons use the same class identities as the application.
for(const [module,symbols] of addons){
  const contents="export {"+symbols+"} from 'three/addons/"+module+".js';";
  await build({...settings,stdin:{contents,resolveDir:root},plugins:[{
    name:'shared-three',
    setup(build){build.onResolve({filter:/^three$/},()=>({path:'three',external:true}))}
  }],
    outfile:'site/vendor/'+module.split('/')[1]+'.js'});
}

// Keep Ray for the pointer tests that exercise this same browser build.
const names=new Set(['REVISION','Ray']);
for(const file of await readdir(site,{recursive:true})){
  if(!file.endsWith('.js')||file.endsWith('.min.js'))continue;
  const code=await readFile(new URL(file.replaceAll('\\','/'),site),'utf8');
  for(const name of code.match(/[\w$]+/g)??[])names.add(name);
}
const used=Object.keys(three).filter(key=>names.has(key));
await build({
  ...settings,stdin:{contents:"export {"+used.join(',')+"} from 'three';",resolveDir:root},
  outfile:'site/vendor/three.module.min.js'
});
console.log('Three.js r'+three.REVISION+' · '+used.length+' exports');
