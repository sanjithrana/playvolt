import {DatabaseSync,backup} from "node:sqlite"
import {homedir} from "node:os"
import {resolve} from "node:path"
import {mkdirSync,chmodSync,renameSync,unlinkSync,createReadStream,createWriteStream} from "node:fs"
import {pipeline} from "node:stream/promises"
import {basename} from "node:path"
import {createHash} from "node:crypto"
process.umask(0o077)
const data=process.env.DATA_DIR||resolve(homedir(),".playvolt")
const dir=resolve(data,process.env.BACKUP_EXPORT?"snapshots":"backups")
mkdirSync(dir,{recursive:true,mode:0o700})
const file=resolve(dir,"portal-"+Date.now()+".db")
const db=new DatabaseSync(resolve(data,"portal.db"),{readOnly:true})
await backup(db,file,{rate:2048})
db.close()
chmodSync(file,0o600)
const copy=new DatabaseSync(file,{readOnly:true})
if(copy.prepare("pragma quick_check").get().quick_check!=="ok")throw Error("Backup did not pass quick_check")
copy.close()
if(process.env.BACKUP_EXPORT){
 const target=resolve(process.env.BACKUP_EXPORT,basename(file))
 const temp=target+".partial"
 const expected=createHash("sha256")
 const stream=createReadStream(file,{highWaterMark:4194304})
 stream.on("data",chunk=>expected.update(chunk))
 await pipeline(stream,createWriteStream(temp,{flags:"wx",mode:0o600}))
 const actual=createHash("sha256")
 for await(const chunk of createReadStream(temp,{highWaterMark:4194304}))actual.update(chunk)
 if(actual.digest("hex")!==expected.digest("hex"))throw Error("Export verification failed")
 renameSync(temp,target)
 unlinkSync(file)
 console.log("Verified backup",target)
}else console.log("Verified backup",file)

