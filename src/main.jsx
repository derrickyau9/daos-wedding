import {createRoot} from 'react-dom/client';
import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {ArrowDown, ArrowUpRight, ChevronLeft, ChevronRight, X} from 'lucide-react';
import '@fontsource/cormorant-garamond/latin-400.css';
import '@fontsource/cormorant-garamond/latin-400-italic.css';
import './page.css';
import data from './generated/invitation.js';
import Garden from './garden/Garden.jsx';
import Reply from './reply/Reply.jsx';
import MakeYours from './MakeYours.jsx';

function detectLanguage() {
  const explicit = new URL(location.href).searchParams.get('lang');
  if (['zh','en'].includes(explicit)) return explicit;
  return /^zh/i.test(navigator.languages?.[0] || navigator.language) ? 'zh' : 'en';
}

function Bow() {
  return <svg className="bow" viewBox="0 0 128 76" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d="M61 28C41 11 12-2 18 17S43 36 60 33M68 29C80 17 108 0 111 11S97 35 68 33M60 32C37 19 15 8 21 20M68 31Q114 2 108 18M61 34C49 39 50 61 15 55l10-3-4-7c19 10 28-8 40-14M68 32C86 32 76 60 111 54l-7-4 6-7C87 52 88 31 68 30"/>
    <path d="M62 33C52 49 45 69 4 65M67 35C79 42 70 70 113 66M61 27q4-2 7 0v7q-4 3-8 0Z"/>
  </svg>;
}

function Art({index, open, lang}) {
  const picture = data.images[index];
  return <button className="print" type="button" onClick={() => open(index)}>
    <img alt={picture.alt[lang]}
      src={picture.small} srcSet={picture.small+' 760w, '+picture.full+' 1920w'}
      sizes={index ? '(max-width: 760px) 90vw, 530px' : '(max-width: 760px) 100vw, 52vw'}
      style={{objectPosition:picture.focus.join('% ')+'%'}}
      loading={index ? 'lazy' : 'eager'} fetchPriority={index ? 'auto' : 'high'}/>
  </button>;
}

function Viewer({lang,index,open}) {
  const dialog = useRef(null);
  const start = useRef(null);
  const en = lang==='en';
  const count = data.images.length;
  const change = delta => open((index+count+delta)%count);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  },[]);
  return <dialog ref={dialog} className="viewer" onClose={()=>open(null)}
    aria-label={en?'Gallery':'相册'} onKeyDown={event=>{
      if (event.key==='ArrowRight') change(1);
      if (event.key==='ArrowLeft') change(-1);
    }} onClick={event=>{if(event.target===dialog.current) dialog.current.close();}}>
    <button className="close" onClick={()=>dialog.current.close()} aria-label={en?'Close':'关闭'}><X/></button>
    <img src={data.images[index].full} alt={data.images[index].alt[lang]}
      onTouchStart={e=>{start.current=e.touches.length===1?e.touches[0]:null;}}
      onTouchEnd={e=>{
        if (!start.current || e.touches.length) return;
        const dx=e.changedTouches[0].clientX-start.current.clientX;
        const dy=e.changedTouches[0].clientY-start.current.clientY;
        if(Math.abs(dx)>Math.max(55,Math.abs(dy)*1.5)) change(dx<0?1:-1);
        start.current=null;
      }}/>
    {count>1 && <div className="controls">
      <button onClick={()=>change(-1)} aria-label={en?'Previous':'上一张'}><ChevronLeft/></button>
      <span aria-live="polite">{index+1} / {count}</span>
      <button onClick={()=>change(1)} aria-label={en?'Next':'下一张'}><ChevronRight/></button>
    </div>}
  </dialog>;
}

function Invitation() {
  const [lang, setLang] = useState(detectLanguage);
  const [active, open] = useState(null);
  const en = lang==='en';
  const [first, second] = data.names;
  const venue = data.venue[lang];
  const date = new Date(data.date+'T12:00:00Z').toLocaleDateString(en?'en-US':'zh-CN',{
    weekday:'long',year:'numeric',month:'long',day:'numeric',timeZone:'UTC',
  });
  const longNames = data.names.some(n=>Array.from(n).length>7);
  useLayoutEffect(()=>{
    document.documentElement.lang = en?'en':'zh-CN';
    document.title = data.names.join(' & ') + (en?' · Wedding Invitation':' · 婚礼邀请函');
  },[en]);
  useEffect(()=>{
    const target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView({behavior:'instant'});
  },[]);
  function toggle() {
    const next = en?'zh':'en';
    const url = new URL(location.href);
    url.searchParams.set('lang',next);
    history.replaceState(null,'',url);
    setLang(next);
  }

  return <div className="invitation" data-theme={data.theme}>
    <main>
      <header className="cover">
        <div className="mast">
          <span>Wedding Invitation</span>
          <button className="locale" type="button" onClick={toggle} lang={en?'zh-CN':'en'}>{en?'中文':'English'}</button>
        </div>
        <div className="signature">
          <Bow/>
          <h1 className={longNames?'long':''}><span>{first}</span> <i>&amp;</i> <span>{second}</span></h1>
        </div>
        <Art lang={lang} index={0} open={open}/>
        <div className="details">
          <time dateTime={data.date}>{data.date.replaceAll('-',' . ')}</time>
          <p>{venue}</p>
        </div>
        <nav className="cover-links">
          <a href={data.garden?'#garden':'#gallery'}><ArrowDown size={16}/> {en?'Explore':'展开请柬'}</a>
          <a href="#rsvp">{en?'RSVP':'填写回执'} <ArrowUpRight size={16}/></a>
        </nav>
      </header>
      {data.garden && <Garden lang={lang} next="#gallery"/>}
      <section id="gallery" className={'album'+(data.images.length===1?' solo':'')}>
        <div className="letter">
          <h2>With love,</h2>
          <p>{data.message[lang]}</p>
          <div>{first} &amp; {second}</div>
        </div>
        {data.images.slice(1).map((_,i)=><Art lang={lang} key={i} index={i+1} open={open}/>)}
      </section>
      <section id="venue" className="place">
        <Bow/>
        <h2>{venue}</h2>
        <p><time dateTime={data.date}>{date}</time> · {data.time || (en?'Time to follow':'时间待定')}</p>
        <p>{data.address[lang]}</p>
        {data.mapUrl && <a href={data.mapUrl} target="_blank" rel="noopener noreferrer">{en?'Directions':'查看路线'} <ArrowUpRight size={15}/></a>}
      </section>
      <Reply lang={lang} date={date} venue={venue}/>
    </main>
    <footer className="wedding-imprint">
      <MakeYours lang={lang}/>
      <div className="daos-credit">Powered by <strong>DaOS</strong></div>
    </footer>
    {active!==null && <Viewer lang={lang} index={active} open={open}/>}
  </div>;
}
createRoot(document.getElementById('root')).render(<Invitation/>);
