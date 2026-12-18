import http from 'k6/http'
import { check } from 'k6'
import { randomBytes } from 'k6/crypto'

// Use a disposable staging wedding. This script changes its pause state.
const base=__ENV.SUPABASE_URL
const wedding=__ENV.WEDDING_ID
const key=__ENV.ANON_KEY
const token=__ENV.MC_TOKEN
if(!base||!wedding||!key||!token||__ENV.ALLOW_STAGING_LOAD!=='yes')throw new Error('Set staging credentials and ALLOW_STAGING_LOAD=yes')
const headers={apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json'}
function uuid() {
  const a=new Uint8Array(randomBytes(16));a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128
  const h=Array.from(a,x=>x.toString(16).padStart(2,'0')).join('')
  return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20)
}
export const options={
  scenarios:{
    guests:{executor:'constant-vus',vus:500,duration:'60s',exec:'guest'},
    controllers:{executor:'constant-vus',vus:5,duration:'60s',exec:'controller'},
  },
  thresholds:{http_req_failed:['rate<0.01'],http_req_duration:['p(95)<2000']},
}
export function guest() {
  const r=http.post(base+'/rest/v1/rpc/available_slots',JSON.stringify({w:wedding,c:''}),{headers})
  check(r,{'slots returned':x=>x.status===200})
}
export function controller() {
  const r=http.post(base+'/rest/v1/rpc/queue_action',JSON.stringify({w:wedding,event_id:uuid(),action:'pause',d:{}}),{headers})
  check(r,{'queue action accepted':x=>x.status===200})
}
