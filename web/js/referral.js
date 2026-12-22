(() => {
  const ref = new URLSearchParams(location.search).get('ref')
  if (!/^[a-z0-9][a-z0-9_-]{1,39}$/i.test(ref || '')) return
  fetch('/api/v2/visit', {method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({ref})}).catch(()=>{})
})()
