import {randomUUID} from 'node:crypto'
import {connect,config} from './server/v2/supabase.mjs'

try{
  const cfg=config(process.env)
  if(!cfg)throw Error('Start with npm run cloud.')
  const {bucket}=await connect(cfg,{setup:true})
  const path='checks/'+randomUUID()+'.json'
  const body=JSON.stringify({test:randomUUID()})
  const uploaded=await bucket.upload(path,Buffer.from(body),{contentType:'application/json',upsert:false})
  if(uploaded.error)throw Error('Private test upload failed.')
  try{
    const result=await bucket.download(path)
    if(result.error||await result.data.text()!==body)throw Error('Private download failed.')
    const guest=await fetch(cfg.url+'/storage/v1/object/authenticated/chermo-v2/'+path,{
      headers:{apikey:cfg.publishable},signal:AbortSignal.timeout(10000)})
    if(![400,401,403,404].includes(guest.status))throw Error('Anonymous access check failed. Review storage policies before continuing.')
    console.log('Email Auth enabled. Private upload and download passed. Anonymous download denied.')
  }finally{
    const deleted=await bucket.remove([path])
    if(deleted.error)throw Error('Could not clean up the temporary V2 probe: '+path)
  }
}catch(error){
  console.error('V2 setup:',error.message)
  process.exitCode=1
}
