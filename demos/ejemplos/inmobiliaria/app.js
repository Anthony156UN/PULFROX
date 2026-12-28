'use strict';
const $=s=>document.querySelector(s);
const types={
 A:{area:65,rooms:2,baths:2,desc:'Distribución compacta con sala-comedor integrada y dos dormitorios. Ideal para quienes buscan aprovechar cada ambiente.',features:['Sala y comedor integrados','Cocina abierta de referencia','Dormitorio principal con baño','Segundo dormitorio y baño compartido'],gallery:[['a-room','Sala y comedor tipo A'],['a-bed','Dormitorio principal tipo A'],['kitchen','Cocina referencial']]},
 B:{area:89,rooms:3,baths:2,desc:'Modelo de mayor superficie con tres dormitorios, sala-comedor y balcón. Un espacio flexible para una familia.',features:['Sala-comedor amplia con balcón','Cocina referencial','Dormitorio principal con baño','Dos dormitorios adicionales y baño compartido'],gallery:[['b-room','Sala y comedor tipo B'],['b-bed','Dormitorio principal tipo B'],['kitchen','Cocina referencial']]}
};
let floor=1,type='A',photo=0;
const unitId=(f,t)=>f+'0'+(t==='A'?'1':'2');
function renderFloors(){
 $('#floors').innerHTML=Array.from({length:6},(_,i)=>6-i).map(f=>'<button class="floor" data-floor="'+f+'" aria-pressed="'+(f===floor)+'"><span>Piso '+f+'</span><span class="windows" aria-hidden="true"><i></i><i></i><i></i></span></button>').join('');
}
function renderUnits(){
 $('#floor-label').textContent='PISO '+floor;
 $('#units').innerHTML=Object.entries(types).map(([t,d])=>'<button class="unit" type="button" data-type="'+t+'" aria-pressed="'+(t===type)+'"><span class="photo '+d.gallery[0][0]+'" aria-hidden="true"></span><span class="unit-info"><strong>Depa '+unitId(floor,t)+'</strong><small>Tipo '+t+' · '+d.area+' m²</small><small>'+d.rooms+' dorm. · '+d.baths+' baños</small><span>Ver detalles ↗</span></span></button>').join('');
}
function renderGallery(){
 const g=types[type].gallery[photo];
 $('#gallery-main').className='photo main-photo '+g[0];
 $('#gallery-main').setAttribute('aria-label',g[1]+', imagen referencial');
 $('#gallery-label').textContent=g[1]+' · '+(photo+1)+'/3';
 $('#thumbs').innerHTML=types[type].gallery.map(([cl,name],i)=>'<button type="button" class="thumb" data-photo="'+i+'" aria-pressed="'+(i===photo)+'"><span class="photo '+cl+'" aria-hidden="true"></span><span>'+name+'</span></button>').join('');
}
function renderDetail(){
 const d=types[type];
 $('#detail-type').textContent='TIPO '+type+' · PISO '+floor;
 $('#detail-title').textContent='Departamento '+unitId(floor,type);
 $('#specs').innerHTML=[[d.area+' m²','Área referencial'],[d.rooms,'Dormitorios'],[d.baths,'Baños'],[floor,'Piso']].map(([v,l])=>'<div class="spec"><b>'+v+'</b><span>'+l+'</span></div>').join('');
 $('#description').textContent=d.desc;
 $('#features').innerHTML=d.features.map(x=>'<li>'+x+'</li>').join('');
 photo=0;renderGallery();updateMessage();
}
function updateMessage(){
 const d=types[type],note=$('#note').value.trim();
 const msg='CONSULTA DE DEMOSTRACIÓN — Proyecto residencial\nDepartamento '+unitId(floor,type)+' · Tipo '+type+' · Piso '+floor+'\n'+d.area+' m² · '+d.rooms+' dormitorios · '+d.baths+' baños\nMe gustaría recibir más información.'+(note?'\nComentario: '+note:'')+'\nProyecto ficticio. No es una oferta real.';
 $('#message').textContent=msg;$('#wa').href='https://wa.me/?text='+encodeURIComponent(msg);$('#feedback').textContent='';
}
$('#floors').addEventListener('click',e=>{const b=e.target.closest('[data-floor]');if(!b)return;floor=Number(b.dataset.floor);renderFloors();renderUnits();renderDetail();$('#floors').querySelector('[data-floor="'+floor+'"]').focus({preventScroll:true});});
$('#units').addEventListener('click',e=>{const b=e.target.closest('[data-type]');if(!b)return;type=b.dataset.type;renderUnits();renderDetail();$('#units').querySelector('[data-type="'+type+'"]').focus({preventScroll:true});if(matchMedia('(max-width:650px)').matches)$('#detail').scrollIntoView({block:'start'});});
$('#thumbs').addEventListener('click',e=>{const b=e.target.closest('[data-photo]');if(!b)return;photo=Number(b.dataset.photo);renderGallery();$('#thumbs').querySelector('[data-photo="'+photo+'"]').focus({preventScroll:true});});
$('#prev').onclick=()=>{photo=(photo+2)%3;renderGallery()};
$('#next').onclick=()=>{photo=(photo+1)%3;renderGallery()};
$('#inquire').onclick=()=>{updateMessage();$('#inquiry').showModal()};
$('#close').onclick=()=>$('#inquiry').close();
$('#note').addEventListener('input',updateMessage);
$('#copy').onclick=async()=>{try{await navigator.clipboard.writeText($('#message').textContent);$('#feedback').textContent='Consulta copiada.'}catch{$('#feedback').textContent='Selecciona y copia el texto de la consulta manualmente.'}};
renderFloors();renderUnits();renderDetail();
