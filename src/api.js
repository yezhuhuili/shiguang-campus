import axios from 'axios'

export const key = 'shiguang:session'
const http = axios.create({
  baseURL: import.meta.env.MODE==='sites' ? '/api' : import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 20000
})
http.interceptors.request.use(config=>{
  const token = sessionStorage.getItem(key)
  if(token && !['/auth/login','/auth/register'].includes(config.url))
    config.headers.Authorization='Bearer '+token
  return config
})
http.interceptors.response.use(res=>res.config.responseType==='blob' ? res.data : res.data.data,
  error=>{
    const res=error.response
    const sent=error.config?.headers?.Authorization
    if(res?.status===401 && sent && sent==='Bearer '+sessionStorage.getItem(key))
      window.dispatchEvent(new Event('campus-expired'))
    const detail=res?.data?.detail
    const message=typeof detail==='string'?detail:res?.status===422?'请检查学号、姓名和密码的格式':
      error.code==='ECONNABORTED'?'请求超时，请稍后重试':'暂时无法连接服务，请稍后重试'
    return Promise.reject(new Error(message))
  })

export const api = {
  register: data=>http.post('/auth/register',data),
  login: data=>http.post('/auth/login',data),
  logout: ()=>http.post('/auth/logout'),
  home: ()=>http.get('/home'),
  check: ()=>http.post('/checkins'),
  score: data=>http.post('/scores',data),
  photo: id=>http.get('/photos/'+id,{responseType:'blob'}),
  upload: (title,file)=>http.post('/photos',file,{params:{title},headers:{'Content-Type':'image/jpeg'}}),
  remove: id=>http.delete('/photos/'+id)
}
