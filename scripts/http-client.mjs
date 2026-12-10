import { randomUUID } from 'node:crypto';
export const origin = process.env.TEST_ORIGIN || process.env.APP_ORIGIN || 'http://localhost:3000';
export const base = process.env.TEST_URL || origin;
export function client() {
  let cookie = '';
  return {
    async raw(path, method='GET', body, extra={}) {
      const headers = { Origin:origin, ...(cookie ? {Cookie:cookie} : {}), ...extra };
      if(body !== undefined && !(body instanceof FormData)) {headers['Content-Type']='application/json'; body=JSON.stringify(body);}
      const response=await fetch(`${base}${path}`, {method,headers,body,redirect:'manual',signal:AbortSignal.timeout(120000)});
      const set=response.headers.get('set-cookie'); if(set) cookie=set.split(';')[0];
      return response;
    },
    async json(path, method='GET', body) {
      const response=await this.raw(path,method,body); const data=await response.json();
      if(!response.ok) throw new Error(`${method} ${path}: ${response.status} ${data.message ?? 'error'}`);
      return data;
    },
    async rpcRaw(path,input,mutation=false) {
      return this.raw(`/api/trpc/${path}${mutation||input===undefined?'':`?input=${encodeURIComponent(JSON.stringify(input))}`}`,mutation?'POST':'GET',mutation?input:undefined);
    },
    async rpc(path,input,mutation=false) {
      const response=await this.rpcRaw(path,input,mutation); const data=await response.json();
      if(!response.ok || data.error) throw new Error(`${path}: ${response.status} ${data.error?.message??'error'}`);
      return data.result.data;
    },
    async upload(projectId,name,content) {
      const form=new FormData();form.append('file',new Blob([content]),name);
      return this.raw(`/api/library/files/upload?${new URLSearchParams({name,...(projectId?{projectId}:{})})}`,'POST',form);
    },
    async login(email,password) {return this.json('/api/auth/login','POST',{email,password});},
    async createProject(name) {return this.rpc('projects.create',{name},true);},
    async createSession(projectId,title='검증 작업') {return this.rpc('sessions.create',{projectId,title},true);},
    async submit(sessionId,text,requestId=randomUUID()) {return this.rpc('sessions.submit',{sessionId,requestId,text,skillIds:[]},true);},
  };
}
export async function adminClient() {
  const email=process.env.TEST_ADMIN_EMAIL || process.env.BOOTSTRAP_ADMIN_EMAIL;
  const password=process.env.TEST_ADMIN_PASSWORD || process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if(!email || !password) throw new Error('Set TEST_ADMIN_EMAIL and TEST_ADMIN_PASSWORD. Use a dedicated test deployment.');
  const admin=client();await admin.login(email,password);return admin;
}
