import {spawn} from 'node:child_process'
import {mkdtempSync,cpSync,symlinkSync,mkdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {createServer} from 'node:net'
import {once} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
export const project=path.resolve(import.meta.dirname,'../..')

// Only source and static assets are copied. No application settings, accounts or uploads.
export async function testServer(target){
 const isolated=mkdtempSync(path.join(tmpdir(),'crditeach-browser-'))
 const listener=createServer().listen(0,'127.0.0.1')
 await once(listener,'listening')
 const {port}=listener.address()
 listener.close()
 const url='http://127.0.0.1:'+port
 const copy=(from,to=from)=>cpSync(path.join(project,from),path.join(isolated,to),{recursive:true})
 mkdirSync(path.join(isolated,'frontend'))
 for(const file of ['backend/server','backend/server.js','backend/package.json','package.json','frontend/package.json'])copy(file)
 symlinkSync(path.join(project,'node_modules'),path.join(isolated,'node_modules'),'dir')
 if(target==='dev'){
 for(const file of ['frontend/src','frontend/index.html','frontend/vite.config.ts','frontend/tsconfig.json'])copy(file)
 }else copy(target==='original'?'original/frontend':'frontend/dist','frontend/dist')
 const server=spawn(process.execPath,['backend/server.js',...(target==='dev'?['--dev']:[])],{
 cwd:isolated,env:{PORT:String(port)},stdio:'ignore'
 })
 async function close(){
 if(server.exitCode===null&&server.signalCode===null){const stopped=once(server,'exit');server.kill();await stopped}
 rmSync(isolated,{recursive:true,force:true})
 }
 for(let i=0;i<160;i++){
 await wait(80)
 if(server.exitCode!==null)break
 if(await fetch(url+'/api/health').then(r=>r.ok).catch(()=>false))return {url,close}
 }
 await close()
 throw Error('Isolated server did not start')
}
