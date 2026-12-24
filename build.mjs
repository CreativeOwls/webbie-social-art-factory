import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const ts = require(process.env.WEBBIE_TYPESCRIPT || 'typescript');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const jpeg = name => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(root, name)).toString('base64');
const compilerOptions = {target:ts.ScriptTarget.ES2021, module:ts.ModuleKind.ESNext, removeComments:true};
const compile = name => {
  const input = read('src/' + name + '.ts');
  const result = ts.transpileModule(input, {fileName:name+'.ts',compilerOptions,reportDiagnostics:true});
  if (result.diagnostics.length) throw new Error(ts.formatDiagnosticsWithColorAndContext(result.diagnostics, {
    getCurrentDirectory:() => root, getCanonicalFileName:s => s, getNewLine:() => '\n'
  }));
  return result.outputText;
};

const css = read('src/style.css')
  .replace('__HERO__', jpeg('assets/west-hall.jpg'))
  .replace('__WALK__', jpeg('assets/endless-walk.jpg'))
  .replace('__CURATE__', jpeg('assets/curator-studio.jpg'));
const art = compile('art').replace(/"(assets\/art\/[^"]+\.jpg)"/g, (_,name) => JSON.stringify(jpeg(name)));
const sounds=Object.fromEntries(['music','hung','step'].filter(k=>fs.existsSync(path.join(root,'assets',k+'.wav'))).map(k=>[k,'data:audio/wav;base64,'+fs.readFileSync(path.join(root,'assets',k+'.wav')).toString('base64')])); sounds.choose=sounds.hung; sounds.collect=sounds.hung; sounds.milestone=sounds.hung; const js = ['window.WebbieAudioAssets='+JSON.stringify(sounds)+';',art,...['icons','game','world','app'].map(compile)].join('\n').replace(/<\/script/gi,'<\\/script');
const posters=Object.fromEntries(['factory','glasshouse'].filter(k=>fs.existsSync(path.join(root,'assets',k+'.jpg'))).map(k=>[k,jpeg('assets/'+k+'.jpg')])); const html = read('src/page.html').replace('__MARK__','data:image/png;base64,'+fs.readFileSync(path.join(root,'assets/webbie-mark.png')).toString('base64')).replace('/*__STYLES__*/', () => css).replace('/*__GAME__*/', () => 'window.WebbieVenuePosters='+JSON.stringify(posters)+';'+js);
fs.writeFileSync(path.join(root,'index.html'),html,'utf8');
console.log('Built standalone index.html ('+(Buffer.byteLength(html)/1048576).toFixed(2)+' MiB).');


