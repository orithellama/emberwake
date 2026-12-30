// Bundle the same trusted input handlers and simulation as the browser. Each
// player gets isolated module state, with no network, WebGL or audio adapters.
import {build} from 'esbuild'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))
const output=new URL('../release/engine.mjs',import.meta.url)
export async function buildAuthority(){
  const adapters={
    'view':`export class View {
      w=640; h=360; quality=2; stage={}; budget={reset(){},detail:2}; list=[]
      updateSize(){} render(){} frameTime(){}
    }`,
    'online':`export function officialWorld({show}){return {
      connected:true,world:1,destinations(){},settings(){},panel(){},checkpoint(){},contact:show,saveNow(){},leave(){}
    }}`,
    'friends':'export function friends(){}',
    'sound':'export function installPlayback(){} export {installPlayback as play,installPlayback as step,installPlayback as mix,installPlayback as ambience}',
    'mobile':'export function phonePanel(){} export function takeLink(){} export function receiveCopy(){}',
    'dropdowns':'',
    'art/icons':'export const icon=()=>document.createElement("canvas")'
  }
  const {outputFiles}=await build({
    absWorkingDir:root,entryPoints:['public/main.js'],bundle:true,format:'esm',target:'node22',
    write:false,define:{__EMBER_ENGINE__:'true'},minifySyntax:true,
    plugins:[{name:'simulation',setup(b){
      b.onLoad({filter:/\.js$/},args=>{
        const key=args.path.slice(root.length+7,-3)
        if(Object.hasOwn(adapters,key))return {contents:adapters[key]}
      })
    }}]
  })
  const html=(await readFile(new URL('../public/index.html',import.meta.url),'utf8'))
    .replace(/<head>[\s\S]*?<\/head>/,'<head><meta name="emberwake-online" content="true"></head>')
    .replace(/<script[^>]*><\/script>/g,'')
  const parameters='window,document,navigator,location,localStorage,matchMedia,requestAnimationFrame,cancelAnimationFrame,performance,setTimeout,clearTimeout,setInterval,clearInterval,Event,CustomEvent,Option,HTMLElement,HTMLInputElement,HTMLSelectElement,Node,Image,ResizeObserver,MutationObserver,Worker,fetch,devicePixelRatio,innerWidth,innerHeight,getComputedStyle'
  await mkdir(new URL('.',output),{recursive:true})
  await writeFile(output,'export const template='+JSON.stringify(html)+'\nexport function engine({'+parameters+'},boot){\n'+outputFiles[0].text+'\nreturn boot.mount(boot.state)\n}\n')
}
if(process.argv[1]===fileURLToPath(import.meta.url))await buildAuthority()
