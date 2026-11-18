/* Inventario de iconos SVG en los escenarios del arnés: combina fondos CSS con alfa.
   No estima superposiciones entre hermanos, filtros ni píxeles antialiasados del contorno. */
(function(){
  var f=pnContrast.f,d=f.contentDocument,w=f.contentWindow;
  function rgb(x){var m=x.match(/rgba?\(([^)]+)\)/);if(!m)return null;var v=m[1].split(/[, /]+/).filter(Boolean).map(Number);return [v[0],v[1],v[2],v.length>3?v[3]:1]}
  function over(a,b){var t=a[3]+b[3]*(1-a[3]);return t?[0,1,2].map(i=>(a[i]*a[3]+b[i]*b[3]*(1-a[3]))/t).concat(t):[0,0,0,0]}
  function lum(v){var c=v.slice(0,3).map(x=>{x/=255;return x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*c[0]+.7152*c[1]+.0722*c[2]}
  var result=[],unknown=[],errors=[];
  for(var theme of ['light','dark']){
    d.documentElement.dataset.theme=theme;var seen=new Set();
    for(var c of pnContrast.cases){try{pnContrast.setup(c[0],c[1]);
      for(var svg of d.querySelectorAll('svg.ic')){
        if(svg.closest('[inert]')||!svg.getClientRects().length)continue;
        var s=w.getComputedStyle(svg),color=rgb(s.stroke==='none'?s.color:s.stroke),chain=[],bad=false,bg=[255,255,255,1];
        for(var a=svg;a;a=a.parentElement){var z=w.getComputedStyle(a);if(Number(z.opacity)!==1||z.backgroundImage!=='none'||z.filter!=='none'){bad=true;break}var q=rgb(z.backgroundColor);if(q){chain.push(q);if(q[3]===1)break}}
        var label=svg.closest('button')?.getAttribute('aria-label')||svg.closest('button')?.textContent.trim().slice(0,50)||svg.parentElement.className||'icono';
        if(bad||!color){unknown.push({theme:theme,case:c[0],label:label,reason:'degradado, filtro, opacidad o color no reconocido'});continue}
        chain.reverse().forEach(x=>bg=over(x,bg));color=over(color,bg);var l=[lum(color),lum(bg)].sort((a,b)=>a-b),ratio=(l[1]+.05)/(l[0]+.05),key=[theme,label,s.stroke,bg.slice(0,3).map(Math.round)].join('|');
        if(!seen.has(key)){seen.add(key);result.push({theme:theme,case:c[0],label:label,stroke:s.stroke,bg:bg.slice(0,3).map(Math.round),ratio:+ratio.toFixed(2),disabled:!!svg.closest(':disabled')})}
      }
    }catch(e){errors.push({theme:theme,case:c[0],error:String(e)})}}
  }
  return JSON.stringify({result:result,unknown:unknown,errors:errors});
})()
