const Chifa = (() => {
  const entries={none:{name:'Sin entrada',price:0},sopa:{name:'Sopa wantán',price:1200},wantan:{name:'Wantanes fritos',price:1000}};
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
  function summary(lines,products,cutlery){return ['PULFROX CHIFA — SIMULACIÓN',...lines.map(l=>{const p=products[l.id];return [l.qty+' × '+p.name+' — '+money(totalLine(l,products)),p.eligible?'Entrada: '+entries[l.entry].name+' (por plato)':'',p.food?'Ají: '+(l.aji?'Sí':'No')+' · Limón: '+(l.limon?'Sí':'No'):'',l.comment?'Comentario: '+l.comment:''].filter(Boolean).join('\n  ')}),'Cubiertos: '+(cutlery?'Sí':'No'),'Total: '+money(total(lines,products)),'No es un pedido real.'].join('\n\n')}
  return {entries,normalize,money,clampQty,sanitizeLine,totalLine,total,count,bulk,match,summary};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Chifa;
if(typeof document!=='undefined')(()=>{
  const $=id=>document.getElementById(id);
  const {entries,money,clampQty,sanitizeLine,totalLine,total,count,bulk,match,summary}=Chifa;
  const cards=[...document.querySelectorAll('.product')];
  const products=Object.fromEntries(cards.map(el=>{
    const d=el.dataset;
    return [d.id,{id:d.id,category:d.category,taste:d.taste,eligible:d.entry==='yes',food:d.category!=='bebidas',name:el.querySelector('h3').textContent,description:el.querySelector('.description').textContent,price:Math.round(Number(el.querySelector('.price').textContent.replace(/[^\d.]/g,''))*100),image:el.querySelector('img').getAttribute('src')}];
  }));
  const catButtons=[...document.querySelectorAll('button[data-category]')],tasteButtons=[...document.querySelectorAll('button[data-taste]')];
  let activeCat='todos',activeTaste='todos';
  function renderMenu(){
    let n=0;for(const card of cards){const yes=match(products[card.dataset.id],activeCat,activeTaste,$('search').value);card.hidden=!yes;if(yes)n++}
    catButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category===activeCat)));tasteButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.taste===activeTaste)));
    $('clear-search').hidden=!$('search').value;$('empty').hidden=n!==0;$('results').textContent=n===1?'1 plato encontrado':n+' platos encontrados';
  }
  $('search').addEventListener('input',renderMenu);catButtons.forEach(b=>b.addEventListener('click',()=>{activeCat=b.dataset.category;renderMenu()}));tasteButtons.forEach(b=>b.addEventListener('click',()=>{activeTaste=b.dataset.taste;renderMenu()}));$('clear-search').addEventListener('click',()=>{$('search').value='';renderMenu();$('search').focus()});$('reset').addEventListener('click',()=>{activeCat=activeTaste='todos';$('search').value='';renderMenu();$('search').focus()});$('controls').hidden=false;renderMenu();
  const modal=$('customize-dialog'),cart=$('cart-dialog');let lines=[],cutlery=false,current=null,editing=-1,fromCart=false,toastTimer;
  try{const saved=JSON.parse(localStorage.getItem('pulfrox-chifa-cart-v1')||'null');if(saved&&Array.isArray(saved.lines)){lines=saved.lines.slice(0,100).map(x=>x&&sanitizeLine(x,products)).filter(Boolean);cutlery=!!saved.cutlery}}catch(_){}
  function persist(){try{localStorage.setItem('pulfrox-chifa-cart-v1',JSON.stringify({lines,cutlery}))}catch(_){}}
  function toast(msg){$('cart-toast').textContent=msg;$('cart-toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('cart-toast').hidden=true,2600)}
  function button(label,action,index){const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.action=action;b.dataset.index=index;return b}
  function node(tag,txt,cls){const el=document.createElement(tag);if(txt!==undefined)el.textContent=txt;if(cls)el.className=cls;return el}
  function renderCart(){
    $('cart-count').textContent=count(lines);$('cart-total').textContent=money(total(lines,products));$('cart-empty').hidden=!!lines.length;$('cart-content').hidden=!lines.length;$('cutlery').checked=cutlery;$('bulk-entry').hidden=!lines.some(l=>products[l.id].eligible);
    $('order-summary').hidden=true;$('copy-status').textContent='';$('cart-lines').replaceChildren();
    lines.forEach((line,index)=>{
      const p=products[line.id],row=node('article',undefined,'cart-line'),img=node('img');img.src=p.image;img.alt='';const body=node('div');body.append(node('h3',line.qty+' × '+p.name));
      if(p.eligible)body.append(node('p','Entrada: '+entries[line.entry].name));
      if(p.food)body.append(node('p','Ají: '+(line.aji?'Sí':'No')+' · Limón: '+(line.limon?'Sí':'No')));
      if(line.comment)body.append(node('p','Comentario: '+line.comment));
      body.append(node('p',money(totalLine(line,products)),'line-total'));
      const actions=node('div',undefined,'line-actions');actions.append(button('−','minus',index),node('span',String(line.qty)),button('+','plus',index),button('Editar','edit',index),button('Quitar','remove',index));actions.querySelector('[data-action=minus]').setAttribute('aria-label','Reducir cantidad de '+p.name);actions.querySelector('[data-action=plus]').setAttribute('aria-label','Aumentar cantidad de '+p.name);body.append(actions);row.append(img,body);$('cart-lines').append(row);
    });persist();
  }
  function selected(){return sanitizeLine({id:current,qty:$('quantity').value,entry:$('entry').value,aji:$('aji').checked,limon:$('limon').checked,comment:$('comment').value},products)}
  function updateSubtotal(){if(current)$('custom-total').textContent=money(totalLine(selected(),products))}
  function openProduct(id,index=-1){
    if(!products[id])return;current=id;editing=index;fromCart=cart.open;if(fromCart)cart.close();
    const p=products[id],line=index>=0?lines[index]:{qty:1,entry:'none',aji:false,limon:false,comment:''};
    $('customize-title').textContent=p.name;$('custom-image').src=p.image;$('custom-image').alt='';$('custom-unit').textContent=money(p.price)+' / unidad';$('custom-description').textContent=p.description;$('quantity').value=line.qty;$('entry').value=line.entry;$('entry-field').hidden=!p.eligible;$('condiments').hidden=!p.food;$('aji').checked=line.aji;$('limon').checked=line.limon;$('comment').value=line.comment;$('save-item').textContent=index>=0?'Guardar cambios':'Agregar al pedido';updateSubtotal();modal.showModal();
  }
  function openCart(){$('bulk-status').textContent='';renderCart();cart.showModal()}
  document.querySelectorAll('[data-add]').forEach(b=>{b.hidden=false;b.addEventListener('click',()=>openProduct(b.dataset.add))});
  $('cart-open').hidden=false;$('cart-open').addEventListener('click',openCart);
  $('quantity').addEventListener('input',updateSubtotal);$('entry').addEventListener('change',updateSubtotal);$('qty-minus').addEventListener('click',()=>{$('quantity').value=clampQty(Number($('quantity').value)-1);updateSubtotal()});$('qty-plus').addEventListener('click',()=>{$('quantity').value=clampQty(Number($('quantity').value)+1);updateSubtotal()});
  $('customize-form').addEventListener('submit',ev=>{ev.preventDefault();if(!current)return;const line=selected();if(editing>=0)lines[editing]=line;else{if(lines.length>=100){toast('Has alcanzado el límite de la demo.');return}lines.push(line)}renderCart();modal.close();toast(editing>=0?'Cambios guardados':'Plato agregado a tu pedido')});
  modal.addEventListener('close',()=>{if(fromCart){fromCart=false;openCart()}current=null;editing=-1});
  document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>$(b.dataset.close).close()));
  $('cart-lines').addEventListener('click',ev=>{const b=ev.target.closest('button[data-action]');if(!b)return;const i=Number(b.dataset.index),line=lines[i];if(!line)return;if(b.dataset.action==='edit'){openProduct(line.id,i);return}if(b.dataset.action==='remove')lines.splice(i,1);if(b.dataset.action==='minus'){if(line.qty>1)line.qty--;else lines.splice(i,1)}if(b.dataset.action==='plus')line.qty=clampQty(line.qty+1);renderCart()});
  document.querySelectorAll('[data-bulk]').forEach(b=>b.addEventListener('click',()=>{lines=bulk(lines,b.dataset.bulk,products);renderCart();$('bulk-status').textContent='Entrada actualizada en todos los platos principales.'}));
  $('cutlery').addEventListener('change',()=>{cutlery=$('cutlery').checked;persist();$('order-summary').hidden=true});
  $('show-summary').addEventListener('click',()=>{$('summary-text').value=summary(lines,products,cutlery);$('order-summary').hidden=false;$('copy-status').textContent='';$('summary-text').focus()});
  $('copy-summary').addEventListener('click',async()=>{const box=$('summary-text');try{await navigator.clipboard.writeText(box.value);$('copy-status').textContent='Resumen copiado.'}catch(_){box.focus();box.select();$('copy-status').textContent='Seleccionado; puedes copiarlo manualmente.'}});
  renderCart();
})();
