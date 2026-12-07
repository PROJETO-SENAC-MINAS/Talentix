(() => {
  'use strict';
  if(!('serviceWorker' in navigator)||!window.isSecureContext){
    for(const id of ['ativarPush','desativarPush']){const b=document.getElementById(id);if(b)b.disabled=true;}
    const state=document.getElementById('pushEstado');
    if(state)state.textContent='Notificações push precisam de HTTPS ou localhost e de um navegador compatível.';
    return;
  }
  // Caminhos relativos ao próprio arquivo: funciona em http://localhost:5500/ e em http://localhost/Talentix/.
  const workerUrl=new URL('../service-worker.js',document.currentScript?.src||location.href);
  const scope=new URL('./',workerUrl).pathname;
  // Outro projeto aberto antes neste endereço (ex.: localhost) pode ter deixado um service worker
  // que entrega arquivos antigos dele, como o botão "Instalar" de outro app. Removemos esses workers.
  const controladorAlheio=navigator.serviceWorker.controller&&navigator.serviceWorker.controller.scriptURL!==workerUrl.href;
  if(controladorAlheio){
    // Quando o worker do Talentix assumir, recarrega uma vez para trazer os arquivos certos.
    navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true});
  }
  navigator.serviceWorker.getRegistrations().then(async registrations=>{
    const alheios=registrations.filter(r=>{const s=(r.active||r.waiting||r.installing)?.scriptURL;return s&&s!==workerUrl.href&&r.scope!==location.origin+scope;});
    await Promise.all(alheios.map(r=>r.unregister()));
    await navigator.serviceWorker.register(workerUrl.href,{scope,updateViaCache:'none'});
  }).catch(()=>{});
  let prompt;
  const button=document.getElementById('instalarApp');
  window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();prompt=event;if(button)button.hidden=false;});
  button?.addEventListener('click',async()=>{if(!prompt)return;await prompt.prompt();await prompt.userChoice;prompt=null;button.hidden=true;});
  window.addEventListener('appinstalled',()=>{if(button)button.hidden=true;});
  document.getElementById('ativarPush')?.addEventListener('click',async()=>{
    const status=document.getElementById('pushEstado');
    try{
      if(!('PushManager'in window)||!('Notification'in window))throw Error('Este navegador não oferece notificações push.');
      const config=await Talentix.api('/push/configuracao');
      if(!config.disponivel)throw Error('Notificações do navegador ainda não estão disponíveis neste ambiente.');
      const permission=await Notification.requestPermission();
      if(permission!=='granted')throw Error('Você pode continuar usando as notificações dentro do Talentix.');
      const registration=await navigator.serviceWorker.ready;
      const old=await registration.pushManager.getSubscription();
      if(old)await old.unsubscribe();
      const value=config.chave_publica.replace(/-/g,'+').replace(/_/g,'/');
      const key=Uint8Array.from(atob(value+'='.repeat((4-value.length%4)%4)),c=>c.charCodeAt(0));
      const sub=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
      try{await Talentix.api('/push/assinaturas',{method:'POST',body:JSON.stringify(sub.toJSON())});}
      catch(e){await sub.unsubscribe();throw e;}
      status.textContent='Notificações ativadas neste navegador.';
    }catch(error){status.textContent=error.message;}
  });
  document.getElementById('desativarPush')?.addEventListener('click',async()=>{
    const status=document.getElementById('pushEstado');
    try{
      await Talentix.api('/push/assinaturas',{method:'DELETE'});
      const registration=await navigator.serviceWorker.ready;const sub=await registration.pushManager.getSubscription();if(sub)await sub.unsubscribe();
      status.textContent='Notificações push desativadas.';
    }catch(e){status.textContent=e.message;}
  });
})();
