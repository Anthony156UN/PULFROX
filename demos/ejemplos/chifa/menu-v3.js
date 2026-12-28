const Chifa = (() => {
  const entries={none:{name:'Sin entrada',price:0},sopa:{name:'Sopa wantán (incluida)',price:0},wantan:{name:'Wantán frito (incluido)',price:0}};
  const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const money=c=>'S/ '+(c/100).toFixed(2);
  const clampQty=n=>Math.min(30,Math.max(1,Math.trunc(Number(n)||1)));
  function sanitizeLine(line,products){
    const p=products[line.id];
    if(!p)return null;
    return {id:line.id,qty:clampQty(line.qty),entry:p.eligible&&Object.hasOwn(entries,line.entry)?line.entry:'none',aji:p.food&&!!line.aji,limon:p.food&&!!line.limon,comment:String(line.comment||'').trim().slice(0,140)};
  }
  const totalLine=(line,products)=>(products[line.id].price+entries[line.entry].price)*line.qty;
  const total=(lines,products)=>lines.reduce((sum,line)=>sum+totalLine(line,products),0);
  const count=lines=>lines.reduce((sum,line)=>sum+line.qty,0);
  function bulk(lines,entry,products){if(!Object.hasOwn(entries,entry))return lines;return lines.map(line=>({...line,entry:products[line.id].eligible?entry:line.entry}))}
  function match(p,category,taste,query){const words=normalize(query).split(/\s+/).filter(Boolean);return (category==='todos'||p.category===category)&&(taste==='todos'||p.taste.split(' ').includes(taste))&&words.every(w=>normalize(p.name+' '+p.description).includes(w))}
  function summary(lines,products,cutlery,service='mesa'){return ['PULFROX CHIFA — SIMULACIÓN',...lines.map(l=>{const p=products[l.id];return ['['+(p.eligible?'Menú':'Carta')+'] '+l.qty+' × '+p.name+' — '+money(totalLine(l,products)),p.eligible?'Entrada: '+entries[l.entry].name+' (por plato)':'',p.food?'Ají: '+(l.aji?'Sí':'No')+' · Limón: '+(l.limon?'Sí':'No'):'',l.comment?'Comentario: '+l.comment:''].filter(Boolean).join('\n  ')}),'Consumo: '+(service==='llevar'?'Para llevar (recargo por confirmar)':'En mesa'),'Cubiertos: '+(cutlery?'Sí':'No'),'Total: '+money(total(lines,products)),'No es un pedido real.'].join('\n\n')}
  return {entries,normalize,money,clampQty,sanitizeLine,totalLine,total,count,bulk,match,summary};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Chifa;
if(typeof document!=='undefined')(()=>{
  const $=id=>document.getElementById(id);
  const {entries,money,clampQty,sanitizeLine,totalLine,total,count,bulk,match,summary}=Chifa;
  const cards=[...document.querySelectorAll('.product')];
  const products=Object.fromEntries(cards.map(el=>{
    const d=el.dataset;
    return [d.id,{id:d.id,category:d.category,categoryName:d.categoryName||el.querySelector('.category').textContent,mode:d.mode,taste:d.taste,eligible:d.entry==='yes',food:d.category!=='bebidas',name:el.querySelector('h3').textContent,description:el.querySelector('.description').textContent,price:Math.round(Number(el.querySelector('.price').textContent.replace(/[^\d.]/g,''))*100),image:el.querySelector('img')?.getAttribute('src')||''}];
  }));
  const tasteButtons=[...document.querySelectorAll('button[data-taste]')],modeButtons=[...document.querySelectorAll('[data-mode]:not(.product)')];
  let activeMode='',activeCat='todos',activeTaste='todos';
  function categories(){
    const names=new Map([['todos','Todos']]);
    for(const p of Object.values(products))if(p.mode===activeMode)names.set(p.category,p.categoryName);
    $('category-filters').replaceChildren();
    for(const [id,name] of names){const btn=document.createElement('button');btn.type='button';btn.dataset.category=id;btn.textContent=name;btn.addEventListener('click',()=>{activeCat=id;renderMenu()});$('category-filters').append(btn)}
  }
  function renderMenu(){
    let n=0;for(const card of cards){const p=products[card.dataset.id],yes=p.mode===activeMode&&match(p,activeCat,activeTaste,$('search').value);card.hidden=!yes;if(yes)n++}
    $('products').classList.toggle('menu-grid',activeMode==='menu');
    document.querySelectorAll('button[data-category]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category===activeCat)));tasteButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.taste===activeTaste)));
    modeButtons.filter(b=>b.tagName==='BUTTON').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===activeMode)));
    $('clear-search').hidden=!$('search').value;$('empty').hidden=n!==0;$('results').textContent=n===1?'1 plato encontrado':n+' platos encontrados';
  }
  function selectMode(mode,scroll=true){
    if(!['menu','carta'].includes(mode))return;
    const changed=activeMode!==mode;activeMode=mode;
    if(changed){activeCat=activeTaste='todos';$('search').value='';categories()}
    $('carta').hidden=false;$('catalog-eyebrow').textContent=mode==='menu'?'Menú':'Carta';
    $('catalog-title').textContent=mode==='menu'?'Elige tu menú':'Explora la carta';
    $('catalog-description').textContent=mode==='menu'?'Entrada incluida: sopa wantán, wantán frito o sin entrada. El precio es el mismo.':'Platos y bebidas independientes · carta ilustrativa de demostración.';
    renderMenu();if(scroll) $('carta').scrollIntoView({behavior:'auto',block:'start'});
  }
  modeButtons.forEach(b=>b.addEventListener('click',e=>{e.preventDefault();selectMode(b.dataset.mode);history.replaceState(null,'',b.dataset.mode==='menu'?'#menu':'#carta')}));
  $('search').addEventListener('input',renderMenu);tasteButtons.forEach(b=>b.addEventListener('click',()=>{activeTaste=b.dataset.taste;renderMenu()}));$('clear-search').addEventListener('click',()=>{$('search').value='';renderMenu();$('search').focus()});$('reset').addEventListener('click',()=>{activeCat=activeTaste='todos';$('search').value='';renderMenu();$('search').focus()});$('controls').hidden=false;renderMenu();
  if(location.hash==='#carta') selectMode('carta',false);else if(location.hash==='#menu')selectMode('menu');
  const modal=$('customize-dialog'),cart=$('cart-dialog');let lines=[],cutlery=false,service='mesa',current=null,editing=-1,fromCart=false,toastTimer;
  try{const saved=JSON.parse(localStorage.getItem('pulfrox-chifa-cart-v3')||'null');if(saved&&Array.isArray(saved.lines)){lines=saved.lines.slice(0,100).map(x=>x&&sanitizeLine(x,products)).filter(Boolean);cutlery=!!saved.cutlery;service=saved.service==='llevar'?'llevar':'mesa'}}catch(_){}
  function persist(){try{localStorage.setItem('pulfrox-chifa-cart-v3',JSON.stringify({lines,cutlery,service}))}catch(_){}}
  function toast(msg){$('cart-toast').textContent=msg;$('cart-toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('cart-toast').hidden=true,2600)}
  function button(label,action,index){const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.action=action;b.dataset.index=index;return b}
  function node(tag,txt,cls){const el=document.createElement(tag);if(txt!==undefined)el.textContent=txt;if(cls)el.className=cls;return el}
  function renderCart(){
    $('cart-count').textContent=count(lines);$('cart-total').textContent=money(total(lines,products));$('cart-empty').hidden=!!lines.length;$('cart-content').hidden=!lines.length;$('cutlery').checked=cutlery;$('service-mode').value=service;$('takeaway-note').hidden=service!=='llevar';$('bulk-entry').hidden=!lines.some(l=>products[l.id].eligible);
    $('order-summary').hidden=true;$('copy-status').textContent='';$('cart-lines').replaceChildren();
    for(const mode of ['menu','carta']){if(!lines.some(l=>products[l.id].mode===mode))continue;$('cart-lines').append(node('h3',mode==='menu'?'Menú':'Carta','cart-group-title'));
    lines.forEach((line,index)=>{
      const p=products[line.id];if(p.mode!==mode)return;const row=node('article',undefined,p.image?'cart-line':'cart-line no-photo'),img=node('img');if(p.image){img.src=p.image;img.alt='';row.append(img)}const body=node('div');body.append(node('h3',line.qty+' × '+p.name));
      if(p.eligible)body.append(node('p','Entrada: '+entries[line.entry].name));
      if(p.food)body.append(node('p','Ají: '+(line.aji?'Sí':'No')+' · Limón: '+(line.limon?'Sí':'No')));
      if(line.comment)body.append(node('p','Comentario: '+line.comment));
      body.append(node('p',money(totalLine(line,products)),'line-total'));
      const actions=node('div',undefined,'line-actions');actions.append(button('−','minus',index),node('span',String(line.qty)),button('+','plus',index),button('Editar','edit',index),button('Quitar','remove',index));actions.querySelector('[data-action=minus]').setAttribute('aria-label','Reducir cantidad de '+p.name);actions.querySelector('[data-action=plus]').setAttribute('aria-label','Aumentar cantidad de '+p.name);body.append(actions);row.append(body);$('cart-lines').append(row);
    });}persist();
  }
  function selected(){return sanitizeLine({id:current,qty:$('quantity').value,entry:$('entry').value,aji:$('aji').checked,limon:$('limon').checked,comment:$('comment').value},products)}
  function portionControls(){
    if(!current)return;const qty=clampQty($('quantity').value),eligible=products[current].eligible;
    $('split-label').hidden=!eligible||qty<2;
    if(qty<2||!eligible)$('split-entries').checked=false;
    const prev=[...$('portion-entries').querySelectorAll('select')].map(x=>x.value);
    const enabled=eligible&&qty>1&&$('split-entries').checked;
    $('portion-entries').hidden=!enabled;$('entry').disabled=enabled;
    $('portion-entries').replaceChildren();
    if(enabled)for(let i=0;i<qty;i++){
      const row=node('div',undefined,'portion-row'),label=node('label','Porción '+(i+1)),sel=$('entry').cloneNode(true);sel.id='portion-'+i;sel.disabled=false;sel.value=prev[i]||$('entry').value;label.htmlFor=sel.id;row.append(label,sel);$('portion-entries').append(row)
    }
  }
  function updateSubtotal(){if(current)$('custom-total').textContent=money(totalLine(selected(),products))}
  function selectedLines(){const base=selected();if($('portion-entries').hidden)return [base];const grouped=new Map();for(const sel of $('portion-entries').querySelectorAll('select'))grouped.set(sel.value,(grouped.get(sel.value)||0)+1);return [...grouped].map(([entry,qty])=>({...base,entry,qty}))}
  function openProduct(id,index=-1){
    if(!products[id])return;current=id;editing=index;fromCart=cart.open;if(fromCart)cart.close();
    const p=products[id],line=index>=0?lines[index]:{qty:1,entry:'none',aji:false,limon:false,comment:''};
    $('customize-title').textContent=p.name;$('custom-image').hidden=!p.image;if(p.image)$('custom-image').src=p.image;else $('custom-image').removeAttribute('src');$('custom-image').alt='';$('custom-unit').textContent=money(p.price)+' / unidad';$('custom-description').textContent=p.description;$('quantity').value=line.qty;$('entry').value=line.entry;$('entry-field').hidden=!p.eligible;$('condiments').hidden=!p.food;$('aji').checked=line.aji;$('limon').checked=line.limon;$('comment').value=line.comment;$('save-item').textContent=index>=0?'Guardar cambios':'Agregar al pedido';$('split-entries').checked=false;$('portion-entries').replaceChildren();portionControls();updateSubtotal();modal.showModal();
  }
  function openCart(){$('bulk-status').textContent='';renderCart();cart.showModal()}
  document.querySelectorAll('[data-add]').forEach(b=>{b.hidden=false;b.addEventListener('click',()=>openProduct(b.dataset.add))});
  $('cart-open').hidden=false;$('cart-open').addEventListener('click',openCart);
  $('quantity').addEventListener('input',()=>{portionControls();updateSubtotal()});$('split-entries').addEventListener('change',portionControls);$('entry').addEventListener('change',updateSubtotal);$('qty-minus').addEventListener('click',()=>{$('quantity').value=clampQty(Number($('quantity').value)-1);portionControls();updateSubtotal()});$('qty-plus').addEventListener('click',()=>{$('quantity').value=clampQty(Number($('quantity').value)+1);portionControls();updateSubtotal()});
  $('customize-form').addEventListener('submit',ev=>{ev.preventDefault();if(!current)return;const newLines=selectedLines();if(lines.length-(editing>=0?1:0)+newLines.length>100){toast('Has alcanzado el límite de la demo.');return}if(editing>=0)lines.splice(editing,1,...newLines);else lines.push(...newLines);renderCart();modal.close();toast(editing>=0?'Cambios guardados':'Plato agregado a tu pedido')});
  modal.addEventListener('close',()=>{if(fromCart){fromCart=false;openCart()}current=null;editing=-1});
  document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>$(b.dataset.close).close()));
  $('cart-lines').addEventListener('click',ev=>{const b=ev.target.closest('button[data-action]');if(!b)return;const i=Number(b.dataset.index),line=lines[i];if(!line)return;if(b.dataset.action==='edit'){openProduct(line.id,i);return}if(b.dataset.action==='remove')lines.splice(i,1);if(b.dataset.action==='minus'){if(line.qty>1)line.qty--;else lines.splice(i,1)}if(b.dataset.action==='plus')line.qty=clampQty(line.qty+1);renderCart()});
  document.querySelectorAll('[data-bulk]').forEach(b=>b.addEventListener('click',()=>{lines=bulk(lines,b.dataset.bulk,products);renderCart();$('bulk-status').textContent='Entrada actualizada en todos los platos de Menú.'}));
  $('service-mode').addEventListener('change',()=>{service=$('service-mode').value;persist();$('takeaway-note').hidden=service!=='llevar';$('order-summary').hidden=true});
  $('cutlery').addEventListener('change',()=>{cutlery=$('cutlery').checked;persist();$('order-summary').hidden=true});
  $('show-summary').addEventListener('click',()=>{$('summary-text').value=summary(lines,products,cutlery,service);$('order-summary').hidden=false;$('copy-status').textContent='';$('summary-text').focus()});
  $('copy-summary').addEventListener('click',async()=>{const box=$('summary-text');try{await navigator.clipboard.writeText(box.value);$('copy-status').textContent='Resumen copiado.'}catch(_){box.focus();box.select();$('copy-status').textContent='Seleccionado; puedes copiarlo manualmente.'}});
  renderCart();
})();
