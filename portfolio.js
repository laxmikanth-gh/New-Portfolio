'use strict';

const $ = (s, base = document) => base.querySelector(s);
const $$ = (s, base = document) => [...base.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const moveTo = el => el.scrollIntoView({behavior: reduced.matches ? 'instant' : 'smooth',block:'start'});
const active = (buttons,current) => buttons.forEach(button => button.setAttribute('aria-pressed',String(current===button)));

/* Entrance and filtering effects are an optional enhancement. Project text
   and ordinary links work independently of the animation code. */
const motion = (() => {
  const seen = new WeakSet();
  const activeEffects = new Map();
  const bar = $('.top');
  const intro = $('.intro');
  const portrait = $('.portrait');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const enabled = () => !reduced.matches && typeof Element.prototype.animate === 'function';
  let observer, scrollFrame = 0, pointerFrame = 0;
  const ease = 'cubic-bezier(.18,.79,.21,1)';

  function play(el, from, duration, delay) {
    if (!enabled() || !el) return;
    activeEffects.get(el)?.cancel();
    const effect = el.animate([from,{opacity:1,transform:'none'}], {
      duration, delay, easing:ease, fill:'backwards'
    });
    activeEffects.set(el, effect);
    effect.onfinish = effect.oncancel = () => {
      if(activeEffects.get(el)===effect) activeEffects.delete(el);
    };
  }
  function reveal(el, delay) {
    if (seen.has(el) || el.hidden) return;
    seen.add(el);
    observer?.unobserve(el);
    if (el.matches(':focus-within') || el.getBoundingClientRect().bottom < 40) return;
    const card = el.matches('.project, .expertise');
    play(el, {opacity:.04, transform:card ? 'translateY(34px) scale(.979)' : 'translateY(22px)'}, card?660:550, delay);
  }
  function watch() {
    if (!enabled() || !('IntersectionObserver' in window)) return;
    observer = new IntersectionObserver(entries => {
      let order=0;
      for(const e of entries) {
        if(!e.isIntersecting || e.target.hidden || seen.has(e.target)) continue;
        reveal(e.target, Math.min(order++,3)*72);
      }
    }, {rootMargin:'0px 0px 0px 0px', threshold:0});
    const selectors = [
      '.work .head','.project','.expertise-wrap h2','.expertise','.toolkit',
      '.about>div:first-child','.history>details','.answers-inner>div:first-child',
      '.answers-list details','.contact-body>div','.story-intro','.story-questions',
      '.further h2','.related-list>a'
    ];
    $$(selectors.join(',')).forEach(el=>{ if(!seen.has(el)) observer.observe(el); });
  }
  // Record on-screen positions before filtering, then animate only visible tiles.
  function measure(cards) {
    if(!enabled()) return null;
    const positions=new Map();
    for (const tile of cards) {
      if(tile.hidden) continue;
      const rect=tile.getBoundingClientRect();
      if(rect.bottom>0 && rect.top<innerHeight) positions.set(tile,rect);
    }
    return positions;
  }
  function arrange(cards,before) {
    if(!before || !enabled()) return;
    const visible=cards.filter(el=>!el.hidden);
    for(const el of cards) activeEffects.get(el)?.cancel();
    const rects=visible.map(el=>el.getBoundingClientRect());
    let order=0;
    visible.forEach((el,i)=>{
      const rect=rects[i];
      if(rect.top>=innerHeight || rect.bottom<=0) return;
      seen.add(el);
      observer?.unobserve(el);
      const old=before.get(el);
      const dx=old ? old.left-rect.left : 0;
      const dy=old ? old.top-rect.top : 0;
      const near=old && Math.abs(dx)<rect.width*1.35 && Math.abs(dy)<rect.height*1.35;
      if(near && Math.abs(dx)+Math.abs(dy)<1) return;
      const from=near
        ? {opacity:.66,transform:'translate('+dx+'px,'+dy+'px)'}
        : {opacity:.08,transform:'translateY(24px) scale(.97)'};
      play(el,from,455,Math.min(order++,4)*50);
    });
  }
  function progress() {
    scrollFrame=0;
    if(!bar || reduced.matches) return;
    const height=document.documentElement.scrollHeight-innerHeight;
    const amount=height>0?Math.min(1,Math.max(0,scrollY/height)):0;
    bar.style.setProperty('--read-fraction',amount.toFixed(5));
  }
  function schedule() {
    if(!reduced.matches && !scrollFrame) scrollFrame=requestAnimationFrame(progress);
  }
  function moveLayers(x,y) {
    portrait.style.setProperty('--sun-x',(-10*x).toFixed(2)+'px');
    portrait.style.setProperty('--sun-y',(-6*y).toFixed(2)+'px');
    portrait.style.setProperty('--seal-x',(9*x).toFixed(2)+'px');
    portrait.style.setProperty('--seal-y',(7*y).toFixed(2)+'px');
  }
  if(intro && portrait) {
    intro.addEventListener('pointermove',event=>{
      if(pointerFrame || reduced.matches || !finePointer.matches || event.pointerType!=='mouse') return;
      pointerFrame=requestAnimationFrame(()=>{
        pointerFrame=0;
        if(reduced.matches) return;
        const r=intro.getBoundingClientRect();
        moveLayers(((event.clientX-r.left)/r.width-.5)*2,((event.clientY-r.top)/r.height-.5)*2);
      });
    },{passive:true});
    intro.addEventListener('pointerleave',()=>{
      cancelAnimationFrame(pointerFrame); pointerFrame=0; moveLayers(0,0);
    });
  }
  document.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule,{passive:true});
  window.addEventListener('pageshow',schedule);
  if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(document.body);
  reduced.addEventListener('change',()=>{
    observer?.disconnect();
    activeEffects.forEach(animation=>animation.cancel());
    activeEffects.clear();
    if (portrait) moveLayers(0,0);
    if (!reduced.matches) { watch(); schedule(); }
  });
  // Run after the page has applied the initial category and any deep link.
  requestAnimationFrame(()=>{watch();schedule();});
  return {measure,arrange,schedule};
})();

// Navigation, theme and résumé controls
const theme = $('.theme');
function syncTheme(){
  const dark = document.documentElement.dataset.theme === 'dark';
  theme.setAttribute('aria-label',dark ? 'Switch to light mode' : 'Switch to dark mode');
  $('meta[name="theme-color"]').content = dark ? '#181917' : '#f8f7f3';
}
syncTheme();
theme.onclick = () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('dl-theme',root.dataset.theme); } catch {}
  syncTheme();
};

if ($('.hero')) {
const topBar = $('.top'), burger = $('.burger'), resumes = $('.resumes');
function menu(open){
  topBar.classList.toggle('open',open);
  burger.setAttribute('aria-expanded',String(open));
  burger.setAttribute('aria-label',open ? 'Close menu' : 'Open menu');
}
burger.onclick = () => menu(!topBar.classList.contains('open'));
document.addEventListener('click',event => {
  const target = event.target;
  if(!target.closest('.burger')) menu(false);
  if(!target.closest('.resumes') || target.closest('.dropdown a')) resumes.open=false;
});
document.addEventListener('focusin',e => {
  if (!topBar.contains(e.target)) menu(false);
  if (!resumes.contains(e.target)) resumes.open = false;
});
document.addEventListener('keydown',e => {
  if(e.key!=='Escape') return;
  if(resumes.open){resumes.open=false;$('summary',resumes).focus();}
  if(topBar.classList.contains('open')){menu(false);burger.focus();}
});
matchMedia('(max-width:780px)').addEventListener('change',()=>menu(false));
const links=$$('nav a');
const panels=links.map(link => $(link.hash));
let queued = false;
function updateNav(){
  const threshold = topBar.offsetHeight + 85;
  let index = panels.findLastIndex(panel => panel.getBoundingClientRect().top <= threshold);
  if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 3) index=-1;
  links.forEach((link,i) => {
    if(index===i) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
  queued=false;
}
function queueNav(){if(!queued){queued=true;requestAnimationFrame(updateNav);}}
document.addEventListener('scroll',queueNav,{passive:true});
window.addEventListener('resize',queueNav);
updateNav();

// Project filters and the detail viewer
const projects = $$('.project'), filters = $$('[data-filter]'), all = $('#see-all');
const heading = $('.head h2');
let lastCategory;
function filterBy(key){
  const selected=filters.find(btn=>btn.dataset.filter===key);
  if(!selected) return;
  const previous = lastCategory && lastCategory !== key ? motion.measure(projects) : null;
  lastCategory = key;
  active(filters,selected);
  projects.forEach(card => {
    card.hidden = !(key === 'all' || (key === 'featured' ? card.dataset.featured === 'true' : key === card.dataset.category));
  });
  const titles = {featured:'Selected work',web:'Websites',automation:'Automation',ai:'AI & data',all:'All projects'};
  heading.firstChild.textContent=titles[key];
  all.hidden=key==='all';
  $('#item-count').textContent=projects.filter(p=>!p.hidden).length+' projects shown';
  motion.arrange(projects,previous);
  motion.schedule();
  queueNav();
}
filters.forEach(btn => btn.addEventListener('click',()=>filterBy(btn.dataset.filter)));
$$('[data-view]').forEach(a=>a.onclick=()=>filterBy(a.dataset.view));
all.onclick=()=>{
  filterBy('all');
  const filterAll = $('[data-filter="all"]');
  filterAll.focus({preventScroll:true});
  moveTo($('#projects'));
};
filterBy('featured');
function restoreLink(){
  const key = location.hash.slice(1);
  if (key==='all-work'){ filterBy('all'); moveTo($('#projects')); return; }
  const project=projects.find(card=>card.id===key);
  if(project){ if(project.hidden)filterBy('all'); moveTo(project); }
  const section=document.getElementById(key);
  if(section?.matches('.history details, .answers-list details')) section.open=true;
}
window.addEventListener('hashchange',restoreLink);
restoreLink();

let returnButton;
function openProject(card){
  const visible=projects.filter(el=>!el.hidden);
  const dialog=$('dialog',card);
  $('.position',dialog).textContent=(visible.indexOf(card)+1)+' / '+visible.length;
  dialog.returnValue='';
  dialog.showModal();
  dialog.scrollTop=0;
}
projects.forEach(card => {
  const dialog=$('dialog',card);
  $('.opener',card).onclick=e=>{
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !dialog.showModal) return;
    e.preventDefault();
    returnButton=e.currentTarget;
    openProject(card);
  };
  function change(offset){
    const visible=projects.filter(el=>!el.hidden);
    const next=visible[(visible.indexOf(card)+offset+visible.length)%visible.length];
    dialog.close('switch');
    openProject(next);
  }
  $('.next',dialog).onclick=()=>change(1);
  $('.prev',dialog).onclick=()=>change(-1);
  $('.dismiss',dialog).onclick=()=>dialog.close('close');
  dialog.addEventListener('cancel',()=>{dialog.returnValue='close';});
  dialog.addEventListener('close',()=>{
    if(dialog.returnValue!=='switch' && !$('dialog[open]')) returnButton?.focus({preventScroll:true});
  });
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close('close');});

});


}
$$('.switcher').forEach(dialog => {
  $$('[data-device]',dialog).forEach(button => button.onclick=()=>{
    active($$('[data-device]',dialog),button);
    $$('[data-size]',dialog).forEach(img=>img.hidden=img.dataset.size!==button.dataset.device);
  });
});
if ($('.chat')) {
// Local sample conversations. No API credentials, messages or contact data are used.
const dialogue={
  en:{
    intro:'Welcome to MSN Resorts! How can we help you today?',
    menu:'Back to menu',
    entries:[
      ['Explore rooms','Choose a Luxury, Pool, Jacuzzi or Dormitory room. Breakfast is included. Which dates are you considering?'],
      ['Plan a wedding','Explore the banquet hall, convention hall or outdoor lawn. Share your preferred date and guest count with the events team.'],
      ['Day outing','Enjoy the pool, rain dance and indoor or outdoor games. The resort team can confirm availability for your group.']
    ]
  },
  te:{
    intro:'MSN రిసార్ట్స్‌కు స్వాగతం! మీకు ఏ సమాచారం కావాలి?',
    menu:'మళ్ళీ మెనూకి',
    entries:[
      ['గదుల వివరాలు','లగ్జరీ, పూల్, జకూజీ లేదా డార్మిటరీ గదులు ఉన్నాయి. ఉదయం అల్పాహారం ఉచితం. మీరు ఏ తేదీల్లో రావాలనుకుంటున్నారు?'],
      ['పెళ్లి వేడుక','బాంక్వెట్ హాల్, కన్వెన్షన్ హాల్ లేదా లాన్ ఎంచుకోవచ్చు. తేదీ, అతిథుల సంఖ్య మా బృందానికి తెలియజేయండి.'],
      ['డే ఔటింగ్','స్విమ్మింగ్ పూల్, రెయిన్ డ్యాన్స్, ఇండోర్, అవుట్‌డోర్ ఆటలు ఉన్నాయి. మీకు కావాల్సిన తేదీన అందుబాటులో ఉన్నాయో మా బృందం చెబుతుంది.']
    ]
  },
  hi:{
    intro:'MSN रिसॉर्ट्स में आपका स्वागत है! आप क्या जानना चाहेंगे?',
    menu:'मेन्यू पर लौटें',
    entries:[
      ['कमरों की जानकारी','लग्ज़री, पूल, जकूज़ी और डॉर्मिटरी कमरे उपलब्ध हैं। नाश्ता शामिल है। आप किन तारीखों में आना चाहेंगे?'],
      ['शादी की योजना','बैंक्वेट हॉल, कन्वेंशन हॉल या लॉन चुनें। हमारी टीम को तारीख और मेहमानों की संख्या बताएं।'],
      ['डे आउटिंग','स्विमिंग पूल, रेन डांस और इनडोर या आउटडोर खेलों का आनंद लें। हमारी टीम आपके समूह के लिए उपलब्धता बता सकती है।']
    ]
  }
};
const messages=$('.messages'), choices=$('.choices'), languages=$$('.languages button');
function bubble(content,question=false){
  const p=document.createElement('p');
  p.textContent=content;
  if(question)p.className='question';
  messages.append(p);
}
function conversation(lang,entry=-1,focus=false){
  const copy=dialogue[lang];
  active(languages,languages.find(b=>b.dataset.lang===lang));
  messages.lang=lang;
  choices.lang=lang;
  messages.replaceChildren();
  choices.replaceChildren();
  const pick=(text,index)=>{
    const button=document.createElement('button');
    button.textContent=text;
    button.onclick=()=>conversation(lang,index,true);
    choices.append(button);
  };
  if(entry===-1){
    bubble(copy.intro);
    copy.entries.forEach(([label],index)=>pick(label,index));
  }else{
    bubble(copy.entries[entry][0],true);
    bubble(copy.entries[entry][1]);
    pick(copy.menu,-1);
  }
  if(focus)$('button',choices).focus({preventScroll:true});
}
languages.forEach(button=>button.onclick=()=>conversation(button.dataset.lang));
conversation('en');


}
if ($('.dining')) {
// In-room dining prototype, kept entirely in memory.
const items=[{name:'Masala dosa',price:120},{name:'Veg biryani',price:220},{name:'Filter coffee',price:60}];
const room=$('#room'), checkout=$('.checkout'), edit=$('.edit'), summary=$('.summary');
const cash=amount=>'₹'+amount.toLocaleString('en-IN');
let counts=items.map(()=>0),stage=0;
function renderOrder(){
  const total=items.reduce((sum,item,i)=>sum+item.price*counts[i],0);
  $('.cart-form').hidden=stage!==0;
  summary.hidden=stage===0;
  edit.hidden=stage!==1;
  $('.cart-total').hidden=stage===2;
  $('.cart-total').innerHTML='<span>Total</span><span>'+cash(total)+'</span>';
  $$('.menu-row').forEach((row,i)=>{
    $('output',row).textContent=counts[i];
    $('.minus',row).disabled=counts[i]===0;
    $('.add',row).disabled=counts[i]>=30;
  });
  checkout.disabled=stage===0&&(!room.value||!total);
  checkout.textContent=['Review order','Simulate payment · '+cash(total),'Start again'][stage];
  if(stage===1){
    summary.innerHTML='<p>Room '+room.value+' · Order summary</p>';
    items.forEach((item,i)=>{
      if(counts[i])summary.innerHTML+='<div><span>'+counts[i]+' × '+item.name+'</span><span>'+cash(item.price*counts[i])+'</span></div>';
    });
  }
  if(stage===2){
    summary.innerHTML='<p>Demo complete</p><p>Room '+room.value+' · '+cash(total)+' simulated payment. No money was collected or order placed.</p>';
  }
}
items.forEach((item,i)=>{
  const row=document.createElement('div');
  row.className='menu-row';
  row.innerHTML='<div><b>'+item.name+'</b><span>'+cash(item.price)+'</span></div><div class="counter"><button class="minus" aria-label="Remove one '+item.name+'">−</button><output aria-label="'+item.name+' quantity">0</output><button class="add" aria-label="Add one '+item.name+'">+</button></div>';
  $('.minus',row).onclick=()=>{counts[i]=Math.max(0,counts[i]-1);renderOrder();};
  $('.add',row).onclick=()=>{counts[i]=Math.min(30,counts[i]+1);renderOrder();};
  $('.menu-items').append(row);
});
room.onchange=renderOrder;
checkout.onclick=()=>{
  stage=(stage+1)%3;
  if(stage===0){room.value='';counts.fill(0);}
  renderOrder();
  if(stage===0)room.focus({preventScroll:true});
};
edit.onclick=()=>{stage=0;renderOrder();room.focus({preventScroll:true});};
renderOrder();


}
if ($('.contact-mail')) {
let copyTimer;
$('.copy').onclick=async()=>{
  const address=$('.contact-mail a');
  const message=$('.copied');
  clearTimeout(copyTimer);
  try{
    await navigator.clipboard.writeText(address.textContent);
    message.textContent='Email copied';
  }catch{
    const range = document.createRange();
    range.selectNodeContents(address);
    const selection=window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    message.textContent='Email selected. Choose Copy on your device.';
  }
  copyTimer=setTimeout(()=>{message.textContent='';},3500);
};
$('#year').textContent=Math.max(2026,new Date().getFullYear());

}