/* Exploración reproducible de vistas y estados en un iframe aislado con almacenamiento en memoria.
   Antes de evaluar este archivo en la pestaña local, cargar __datosSource y __appSource mediante
   Promise.all([fetch('datos.js').then(r=>r.text()),fetch('app.js').then(r=>r.text())]).
   Los escenarios fijan estado interno solo para cubrir variantes; no sustituyen recorridos reales. */
(async function(){
  var f=document.createElement('iframe');
  f.style.cssText='position:fixed;inset:0;width:390px;height:844px;border:0;z-index:9999;background:white';
  document.body.appendChild(f);
  var d=f.contentDocument,w=f.contentWindow;
  d.open();d.write('<!doctype html><html lang="es"><head><base href="'+location.href+'"><link rel="stylesheet" href="styles.css"><style>*,*::before,*::after{animation:none!important;transition:none!important}</style></head><body><div class="stage"><div class="app" id="app"></div></div></body></html>');d.close();
  function memory(){var o={};return {getItem:k=>Object.prototype.hasOwnProperty.call(o,k)?o[k]:null,setItem:(k,v)=>o[k]=String(v),removeItem:k=>delete o[k],clear:()=>o={}}}
  Object.defineProperty(w,'localStorage',{value:memory()});Object.defineProperty(w,'sessionStorage',{value:memory()});
  w.eval(window.__datosSource);
  var app=window.__appSource.replace(/\}\)\(\);\s*$/, 'window.__probe={S:S,render:render,byId:byId,buildSteps:buildSteps,EVENTOS:EVENTOS};})();');
  w.eval(app);
  await new Promise((resolve,reject)=>{var s=d.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/axe-core/4.10.3/axe.min.js';s.onload=resolve;s.onerror=reject;d.head.appendChild(s)});
  await new Promise(resolve=>setTimeout(resolve,500));
  var p=w.__probe, S=p.S, base=JSON.parse(JSON.stringify(S));
  var people={n:'Prof. Rivas',rol:'personal',u:'personal'};
  var cases=[
    ['entrada',{}],['login',{}],['login-error',{err:'Usuario o contraseña incorrectos.'}],['home-visitante',{}],['home-personal',{user:people}],['home-sin-red',{offline:true}],
    ['perfil-visitante',{}],['perfil-personal',{user:people}],['mapa',{}],['recientes-vacio',{}],['recientes-lleno',{recents:[4]}],
    ['lista-lugares',{group:'lugares'}],['lista-vacia',{group:'lugares',query:'sincoincidenciaXYZ'}],['lista-eventos',{group:'eventos'}],['lista-profesores',{group:'profesores',user:people}],['lista-atencion',{group:'atencion'}],
    ['ficha-evento',{placeId:101}],['ficha-profesor',{placeId:32,user:people}],['permiso',{}],['permisonegado',{}],['partida',{geo:'no',sel:'norte'}],['partida-ubicacion',{geo:'ok',sel:'aqui'}],['elegirlugar',{}],
    ['nav-mapa',{modo:'plano'}],['nav-ar',{modo:'ar',cam:'ok',track:'activo'}],['nav-ar-perdida',{modo:'ar',cam:'ok',track:'perdida'}],['done',{}],['tutorial',{}],['permisocam',{}],['camaranegada',{}],['offline',{}],['offline-reintento',{offNota:true}],['sinpermiso',{}],
    ['ayuda',{}],['ajustes-apagados',{geo:'no',cam:'no',offline:true}],['ajustes-encendidos',{geo:'ok',cam:'ok'}],['ubicacion-pausada',{user:people}],['ubicacion-activa',{user:people,loc:{on:true,nivel:'edificio',dur:60,hasta:Date.now()+3600000}}],['miseventos',{user:people}],
    ['crear',{user:people}],['crear-error',{user:people,formError:'Completa el nombre, el lugar, la fecha y la hora.'}],['editar',{user:people,editing:true}],['modal-borrar',{user:people,editing:true,modal:{t:'borrar',id:101}}],['modal-descartar',{user:people,modal:{t:'descartar',dest:'miseventos'}}],['modal-terminar',{modal:{t:'terminar'}}],['aviso',{user:people,toast:{t:'Evento eliminado',u:true}}]
  ];
  function setup(name, opts){
    Object.assign(S,JSON.parse(JSON.stringify(base)),opts);S.user=opts.user||null;S.recordada=true;S.place=p.byId(opts.placeId||4);S.origin={t:'aqui'};p.buildSteps();
    S.ed={id:opts.editing?101:0,n:opts.editing?'Evento de prueba':'',t:'evento',l:'',fecha:'2026-11-18',h:'12:00',d:'',err:opts.formError||''};
    S.screen=name.split('-')[0];if(name==='aviso')S.screen='miseventos';if(name==='editar'||name.indexOf('modal-borrar')===0||name.indexOf('modal-descartar')===0)S.screen='crear';if(name==='modal-terminar')S.screen='nav';
    p.render();if(name==='ayuda')d.querySelectorAll('details').forEach(x=>x.open=true);
  }
  window.pnContrast={f:f,cases:cases,setup:setup,results:[],errors:[],run:async function(theme){
    d.documentElement.dataset.theme=theme;
    for(var c of cases){try{
      setup(c[0],c[1]);
      var x=await w.axe.run(d,{runOnly:{type:'rule',values:['color-contrast']}});
      this.results.push({theme:theme,case:c[0],screen:S.screen,violations:x.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary,html:n.html}))})),incomplete:x.incomplete.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary,html:n.html}))}))});
    }catch(e){this.errors.push({theme:theme,case:c[0],error:String(e)})}}
    return JSON.stringify({theme:theme,runs:this.results.filter(x=>x.theme===theme).length,errors:this.errors.filter(x=>x.theme===theme),violations:this.results.filter(x=>x.theme===theme&&x.violations.length).map(x=>({case:x.case,violations:x.violations})),incomplete:this.results.filter(x=>x.theme===theme&&x.incomplete.length).map(x=>x.case)});
  },measure: function(theme){
    d.documentElement.dataset.theme=theme;
    function rgba(x){var m=x.match(/rgba?\(([^)]+)\)/);if(!m)return null;var v=m[1].split(/[, /]+/).filter(Boolean).map(Number);return [v[0],v[1],v[2],v.length>3?v[3]:1]}
    function over(a,b){var t=a[3]+b[3]*(1-a[3]);return t?[0,1,2].map(i=>(a[i]*a[3]+b[i]*b[3]*(1-a[3]))/t).concat(t):[0,0,0,0]}
    function lum(v){var c=v.slice(0,3).map(x=>{x/=255;return x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*c[0]+.7152*c[1]+.0722*c[2]}
    var pairs=new Map(),unknown=[],errors=[];
    for(var c of cases){try{
      setup(c[0],c[1]);var walker=d.createTreeWalker(d.querySelector('#app'),w.NodeFilter.SHOW_TEXT),n;
      while(n=walker.nextNode()){
        if(!n.nodeValue.trim())continue;var e=n.parentElement,s=w.getComputedStyle(e),rect=e.getBoundingClientRect();if(!rect.width||!rect.height||s.visibility==='hidden'||e.closest('[inert],.sr-only'))continue;
        var bg=[255,255,255,1], chain=[],bad=false;
        for(var parent=e;parent;parent=parent.parentElement)if(Number(w.getComputedStyle(parent).opacity)!==1){bad=true;break}
        for(var a=e;a;a=a.parentElement){var t=w.getComputedStyle(a);if(t.backgroundImage!=='none'||Number(t.opacity)!==1){bad=true;break}var col=rgba(t.backgroundColor);if(col){chain.push(col);if(col[3]===1)break}}
        if(bad){unknown.push({case:c[0],text:n.nodeValue.trim().slice(0,60),reason:'imagen, degradado u opacidad'});continue}
        chain.reverse().forEach(x=>bg=over(x,bg));var fg=rgba(s.color);if(!fg){unknown.push({case:c[0],text:n.nodeValue.trim().slice(0,60),reason:'color no reconocido'});continue}fg=over(fg,bg);
        var ls=[lum(fg),lum(bg)].sort((a,b)=>a-b),ratio=(ls[1]+.05)/(ls[0]+.05),key=[s.color,bg.slice(0,3).map(Math.round).join(','),s.fontSize,s.fontWeight].join('|');
        if(!pairs.has(key))pairs.set(key,{fg:s.color,bg:bg.slice(0,3).map(Math.round),size:s.fontSize,weight:s.fontWeight,ratio:+ratio.toFixed(2),sample:n.nodeValue.trim().slice(0,70),case:c[0],disabled:!!e.closest(':disabled')});
      }
    }catch(e){errors.push({case:c[0],error:String(e)})}}
    return {theme:theme,forced:w.matchMedia('(forced-colors:active)').matches,pairs:Array.from(pairs.values()),unknown:unknown,errors:errors};
  },runForcedStates:async function(){
    var css=await fetch('styles.css').then(r=>r.text());
    css=css.replaceAll('(hover:hover)','(min-width:0px)').replaceAll('(forced-colors:active)','(forced-colors:PROBE_ACTIVE)').replaceAll(':focus-visible',':is(:focus-visible,[data-probe-focus])').replaceAll(':hover',':is(:hover,[data-probe-hover])').replaceAll(':active',':is(:active,[data-probe-active])').replaceAll('PROBE_ACTIVE','active');
    d.querySelector('link[rel=stylesheet]').remove();var sh=d.createElement('style');sh.textContent=css;d.head.appendChild(sh);
    function rgba(x){var m=x.match(/rgba?\(([^)]+)\)/);if(!m)return null;var v=m[1].split(/[, /]+/).filter(Boolean).map(Number);return [v[0],v[1],v[2],v.length>3?v[3]:1]}
    function over(a,b){var t=a[3]+b[3]*(1-a[3]);return t?[0,1,2].map(i=>(a[i]*a[3]+b[i]*b[3]*(1-a[3]))/t).concat(t):[0,0,0,0]}
    function lum(v){var a=v.slice(0,3).map(x=>{x/=255;return x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*a[0]+.7152*a[1]+.0722*a[2]}
    var seen=new Set(),tests=0,unknown=0,below=[],errors=[];
    for(var c of cases){try{setup(c[0],c[1]);for(var el of d.querySelectorAll('button,input,select,textarea,summary')){
      if(el.disabled||el.closest('[inert]')||!el.getClientRects().length)continue;
      var key=[S.screen,el.tagName,el.className,el.getAttribute('role'),el.getAttribute('aria-checked'),el.getAttribute('aria-pressed'),el.getAttribute('aria-current'),el.type,el.dataset.a].join('|');if(seen.has(key))continue;seen.add(key);
      for(var state of ['hover','focus','active']){el.setAttribute('data-probe-'+state,'');tests++;
        var walker=d.createTreeWalker(el,w.NodeFilter.SHOW_TEXT),n;
        while(n=walker.nextNode()){if(!n.nodeValue.trim())continue;var e=n.parentElement,s=w.getComputedStyle(e),chain=[],bad=false,bg=[255,255,255,1];
          for(var a=e;a;a=a.parentElement){var t=w.getComputedStyle(a);if(t.backgroundImage!=='none'||Number(t.opacity)!==1){bad=true;break}var q=rgba(t.backgroundColor);if(q){chain.push(q);if(q[3]===1)break}}
          if(bad){unknown++;continue}chain.reverse().forEach(x=>bg=over(x,bg));var fg=rgba(s.color);if(!fg){unknown++;continue}fg=over(fg,bg);var ls=[lum(fg),lum(bg)].sort((x,y)=>x-y),ratio=(ls[1]+.05)/(ls[0]+.05);
          if(ratio<4.5)below.push({case:c[0],state:state,text:n.nodeValue.trim(),ratio:+ratio.toFixed(2)});
        }el.removeAttribute('data-probe-'+state);
      }
    }}catch(e){errors.push({case:c[0],error:String(e)})}}
    return JSON.stringify({forced:w.matchMedia('(forced-colors:active)').matches,controls:seen.size,tests:tests,below:below,unknown:unknown,errors:errors});
  },runStates:async function(theme){
    d.documentElement.dataset.theme=theme;
    var css=await fetch('styles.css').then(r=>r.text());
    css=css.replaceAll('(hover:hover)','(min-width:0px)').replaceAll('(forced-colors:active)','(forced-colors:PROBE_ACTIVE)').replaceAll(':focus-visible',':is(:focus-visible,[data-probe-focus])').replaceAll(':hover',':is(:hover,[data-probe-hover])').replaceAll(':active',':is(:active,[data-probe-active])').replaceAll('PROBE_ACTIVE','active');
    d.querySelector('link[rel=stylesheet]').remove();var sheet=d.createElement('style');sheet.textContent=css;d.head.appendChild(sheet);
    var count=0,excluded=0,issues=[],seen=new Set(),failed=[];
    for(var c of cases){
      try{setup(c[0],c[1]);var controls=Array.from(d.querySelectorAll('button,input,select,textarea,summary')).filter(el=>!el.closest('[inert]')&&el.getClientRects().length);
        for(var el of controls){
          if(el.disabled){excluded++;continue}
          var key=[S.screen,el.tagName,el.className,el.getAttribute('role'),el.getAttribute('aria-checked'),el.getAttribute('aria-pressed'),el.getAttribute('aria-current'),el.type,el.dataset.a].join('|');
          if(seen.has(key))continue;seen.add(key);
          for(var state of ['hover','focus','active']){
            el.setAttribute('data-probe-'+state,'');
            var result=await w.axe.run(el,{runOnly:{type:'rule',values:['color-contrast']}});count++;
            if(result.violations.length||result.incomplete.length)issues.push({case:c[0],state:state,element:el.outerHTML.slice(0,220),violations:result.violations.flatMap(v=>v.nodes.map(n=>n.failureSummary)),incomplete:result.incomplete.length});
            el.removeAttribute('data-probe-'+state);
          }
        }
      }catch(e){failed.push({case:c[0],error:String(e)})}
    }
    return JSON.stringify({theme:theme,controls:seen.size,tests:count,excludedDisabled:excluded,errors:failed,issues:issues});
  }};
  return JSON.stringify({cases:cases.length,loaded:!!p});
})()
