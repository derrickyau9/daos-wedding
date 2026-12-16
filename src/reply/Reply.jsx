import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {
  Check, CircleAlert, Clock3, Heart, LoaderCircle, LockKeyhole, MessageSquareText,
  Phone, Send, UserRound, UserRoundPlus, X
} from 'lucide-react';
import './reply.css';

const options = ['yes','unsure','no'];
const maxGuests = 10;

const attendanceCopy = {
  zh: {
    yes: {label:'欣然赴约', status:'欣然赴约', note:'期待和您一起举杯。'},
    unsure: {label:'暂不确定', status:'暂不确定', note:'谢谢您的回复。行程确定后，再告诉我们就好。'},
    no: {label:'遗憾缺席', status:'遗憾缺席', note:'谢谢您的惦念，盼着下次相聚。'},
  },
  en: {
    yes: {label:'Yes', status:'Attending', note:'We look forward to raising a glass with you.'},
    unsure: {label:'Maybe', status:'Undecided', note:'Thank you. Let us know when your plans are settled.'},
    no: {label:'No', status:'Unable to attend', note:"We'll miss you and hope to see you soon."},
  }
};

function telephoneError(value, english) {
  const number = value.normalize('NFKC').trim();
  if(!number) return english?'Please enter your phone number.':'请填写联系电话';
  if(!/^\+?[0-9\s().-]+(?:\s*(?:转|分机|ext\.?|x|#)\s*\d{1,8})?$/i.test(number)
    || number.replace(/\D/g,'').length < 6) return english?'Please check your number. You can include a country code.':'请检查号码，可包含国家或地区代码';
  return '';
}

function submissionMessage(status, english) {
  switch(status) {
    case 400: return english?'Check your guest names, attendance and phone number.':'请核对来宾姓名、出席安排和联系电话。';
    case 409: return english?'This reply has already been recorded. Please check your details.':'已收到回执，请核对填写的内容。';
    case 413: return english?'Please shorten your message and try again.':'请缩短留言后重新提交。';
    case 429: return english?'Please wait a moment before trying again.':'请稍等片刻再试。';
    default: return english?"We couldn't confirm your reply. Your details are still here. Please try again.":'暂未收到确认。填写的内容已保留，请再次提交。';
  }
}

function newRequestId() {
  if (typeof globalThis.crypto?.randomUUID==='function') return crypto.randomUUID();
  if (typeof globalThis.crypto?.getRandomValues!=='function') return undefined;
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return Array.from(bytes, (n,i) => ([4,6,8,10].includes(i)?'-':'') + n.toString(16).padStart(2,'0')).join('');
}

// A small piece of stationery joins the printed invitation to the reply controls.
function ReplyMark(){
  return <svg className="reply-mark" viewBox="0 0 152 48" fill="none" aria-hidden="true"
    stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 28h37m74 0h37" opacity=".25"/>
    <path d="m43 28 2-2 2 2-2 2Zm62 0 2-2 2 2-2 2Z" fill="currentColor" stroke="none"/>
    <g strokeWidth="1.55">
      <path d="m55 20 19-14q2-1.5 4 0l19 14v20H55Z" fill="#f6dfda"/>
      <path d="M61 26V11q0-2 2-2h26q2 0 2 2v15L76 36Z" fill="#fff"/>
      <path d="M76 24c-3-2-6-4-6-7 0-3.5 4-4.5 6-1.5 2-3 6-2 6 1.5 0 3-3 5-6 7Z" fill="currentColor" stroke="none"/>
      <path d="M55 20 76 33 97 20v19q0 2-2 2H57q-2 0-2-2Z" fill="#fffaf8"/>
      <path d="m56 40 15-10m25 10L81 30m-28-28 2 4m-7 2 4 2m49-4 3-3m-2 8 4-1"/>
    </g>
  </svg>;
}

function AttendanceIcon({value}){
  if(value==='unsure')return <Clock3 aria-hidden="true"/>;
  if(value==='no')return <Heart aria-hidden="true"/>;
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor"
    strokeLinecap="round" strokeLinejoin="round">
    <path d="m5.5 3 6 2-2.3 6.1a3.1 3.1 0 0 1-5.9-1.9L5.5 3Zm1 10-2.2 6.5m-2.5-.8 5 1.6M4.7 7l5.5 1.9"/>
    <path d="m18.5 3-6 2 2.3 6.1a3.1 3.1 0 0 0 5.9-1.9L18.5 3Zm-1 10 2.2 6.5m2.5-.8-5 1.6M19.3 7l-5.5 1.9"/>
  </svg>;
}

function FieldError({id,children}){
  return <p id={id} className="field-error"><CircleAlert aria-hidden="true" size={16}/>{children}</p>;
}

function WhenWhere({date,venue}) {
  return (date || venue) && <p className="when-where">
    {date && <span>{date}</span>}{venue && <span>{venue}</span>}
  </p>;
}

function SignedReply({lang, receipt, date, venue, onReset}) {
  const english = lang === 'en';
  const copy = attendanceCopy[lang][receipt.attendance];
  const heading = useRef(null);
  useLayoutEffect(() => {
    heading.current.focus({preventScroll:true});
    heading.current.closest('section').scrollIntoView({block:'start'});
  }, []);
  return <>
    <div className="moon-receipt">
      <ReplyMark/>
      <p className="receipt-thanks" id="receipt-thanks">{english?'RSVP received':'已收到您的回执'}</p>
      <h2 tabIndex={-1} ref={heading} aria-describedby="receipt-thanks receipt-attendance receipt-note">
        {receipt.names.join(english?', ':'、')}
      </h2>
      <p className="receipt-attendance" id="receipt-attendance">
        <Check size={17} aria-hidden="true"/>{copy.status}
      </p>
      <p id="receipt-note">{copy.note}</p>
      <WhenWhere date={date} venue={venue}/>
    </div>
    <div className="receipt-actions">
      <button type="button" className="another-reply" onClick={onReset}>
        <UserRoundPlus aria-hidden="true" size={18}/>{english?'Reply for another guest':'替其他来宾填写'}
      </button>
    </div>
  </>;
}

export default function Reply({lang='zh', date, venue}) {
  const english = lang === 'en';
  const heading = english ? 'RSVP' : '婚礼回执';
  const [guests, setGuests] = useState([{id:1,name:''}]);
  const [attendance, setAttendance] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [attempted, setAttempted] = useState(false);
  const [validatedGuests, setValidatedGuests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const controller = useRef(null);
  const request = useRef(null);
  const nextId = useRef(2);
  const focusNext = useRef(null);
  const phoneMessage = telephoneError(phone,english);
  const filled = guests.filter(g=>g.name.trim()).length;

  useEffect(() => () => controller.current?.abort(), []);
  useLayoutEffect(() => {
    if(!focusNext.current) return;
    const target = document.getElementById(focusNext.current);
    focusNext.current = null;
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:'center'});
  }, [guests, result, attempted, validatedGuests]);

  function add(){
    if(guests.length>=maxGuests)return;
    const id=nextId.current++;
    focusNext.current='guest-'+id;
    setError(null);
    setGuests([...guests,{id,name:''}]);
  }
  function remove(index,restoreFocus){
    if(guests.length===1)return;
    // Preserve keyboard navigation without reopening the soft keyboard after a tap.
    focusNext.current=restoreFocus?'guest-'+(guests[index+1]??guests[index-1]).id:null;
    setError(null);
    setGuests(guests.filter((_,i)=>i!==index));
  }

  function another() {
    focusNext.current='guest-1';
    setResult(null);
  }

  async function submit(event) {
    event.preventDefault();
    if (controller.current) return;
    setError(null);
    setAttempted(true);
    setValidatedGuests(guests.map(g=>g.id));
    const missing = guests.find(g=>!g.name.trim());
    if (missing || !attendance || phoneMessage) {
      focusNext.current = missing ? 'guest-'+missing.id : !attendance ? 'attend-yes' : 'reply-phone';
      return;
    }
    const members = guests.map(g=>({name:g.name.trim()}));
    const payload = {
      members, attendance, guests:attendance==='no'?0:members.length,
      phone:phone.trim(), notes:notes.trim()
    };
    // Retry a lost response with the same ID. A changed reply gets its own ID.
    const body = JSON.stringify(payload);
    if (request.current?.body!==body) request.current = {body, id:newRequestId()};
    const active = new AbortController();
    controller.current = active;
    const timer = setTimeout(()=>active.abort(), 20000);
    setLoading(true);
    try {
      const response = await fetch('/api/rsvp', {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...payload,requestId:request.current.id}),
        signal:active.signal
      });
      if (!response.ok || (await response.json())?.ok!==true) {
        setError(response.status);
        return;
      }
      setResult({names:members.map(m=>m.name),attendance});
      request.current = null;
      nextId.current = 2;
      setGuests([{id:1,name:''}]);
      setAttendance('');
      setPhone('');
      setNotes('');
      setAttempted(false);
      setValidatedGuests([]);
    } catch {
      setError(0);
    } finally {
      clearTimeout(timer);
      controller.current = null;
      setLoading(false);
    }
  }

  return <section id="rsvp" className="moon-rsvp" lang={lang} aria-label={heading}>
    {result ? <SignedReply receipt={result} lang={lang} date={date} venue={venue} onReset={another}/>
    : <form className="reply-form" noValidate onSubmit={submit} onInput={()=>setError(null)}
        aria-busy={loading} inert={loading || undefined}>
      <div className="note-part note-message reply-body">
        <div className="reply-heading">
          <ReplyMark/>
          <h2 className="chapter-title">{heading}</h2>
          <WhenWhere date={date} venue={venue}/>
        </div>
        <fieldset className="reply-field guest-names">
          <legend>{english?'Guests':'来宾信息'}</legend>
          {guests.length<maxGuests?<button className="add-person" type="button" onClick={add}>
            <UserRoundPlus aria-hidden="true" size={18}/>{english?'Add a guest':'添加同行人'}
          </button>:<span className="limit" role="status">{english?'10 guests maximum':'已达 10 位上限'}</span>}
          {guests.map(({id,name},i)=>{
            const invalid=validatedGuests.includes(id)&&!name.trim();
            const label=english?(i===0?'Your full name':'Guest '+(i+1)+' name'):(i===0?'您的姓名':'第 '+(i+1)+' 位来宾姓名');
            return <div className="guest-entry" key={id}>
              <div className="reply-line" data-error={invalid||undefined}>
                <UserRound className="field-icon" aria-hidden="true" size={21}/>
                <input id={'guest-'+id} className="guest-name" name={'guest-'+id} required maxLength={60}
                  autoComplete={i===0?'name':'off'} enterKeyHint="next" placeholder=" " value={name}
                  aria-invalid={invalid} aria-describedby={invalid?'missing-'+id:undefined}
                  onChange={event=>{const value=event.target.value;setGuests(prev=>prev.map(g=>g.id===id?{...g,name:value}:g));}}/>
                <label className="float-label" htmlFor={'guest-'+id}>{label}</label>
                {guests.length>1&&<button className="remove-person" type="button" onClick={event=>remove(i,event.detail===0)}
                  aria-label={english?'Remove guest '+(i+1):'移除第 '+(i+1)+' 位来宾'}><X size={19} aria-hidden="true"/></button>}
              </div>
              {invalid&&<FieldError id={'missing-'+id}>{english?(i===0?'Please enter your full name.':'Please enter the name of guest '+(i+1)+'.'):(i===0?'请填写您的姓名':'请填写第 '+(i+1)+' 位来宾的姓名')}</FieldError>}
            </div>;
          })}
        </fieldset>
        <fieldset className="reply-field attendance-field" aria-describedby={attempted&&!attendance?'attendance-error':undefined}>
          <legend>{english?'Will you join us?':'出席安排'}</legend>
          <div className="reply-options" data-error={(attempted&&!attendance)||undefined}>
            {options.map(value=><label key={value} className={attendance===value?'chosen':''}>
              <input type="radio" id={'attend-'+value} name="attendance" value={value} required
                aria-invalid={attempted&&!attendance} aria-describedby={attempted&&!attendance?'attendance-error':undefined}
                checked={attendance===value} onChange={()=>setAttendance(value)}/>
              <AttendanceIcon value={value}/>
              <span>{attendanceCopy[lang][value].label}</span>
              <Check className="reply-check" aria-hidden="true"/>
            </label>)}
          </div>
          {attempted&&!attendance&&<FieldError id="attendance-error">{english?'Please choose an option.':'请选择出席安排'}</FieldError>}
          {guests.length>1&&<p className="together" aria-live="polite">
            {filled===guests.length&&attendance&&(english
              ?filled+' guests '+attendanceCopy.en[attendance].status.toLowerCase()+'. '
              :filled+' 位'+(attendance==='yes'?'赴约':attendance==='no'?'缺席':'待定')+'。')}
            {english?'Please reply separately if your plans differ.':'出席安排不同，请分别回复。'}
          </p>}
        </fieldset>
        <div className="reply-field">
          <div className="reply-line" data-error={(attempted&&!!phoneMessage)||undefined}>
            <Phone className="field-icon" aria-hidden="true" size={20}/>
            <input id="reply-phone" name="phone" type="tel" required autoComplete="tel" maxLength={40} enterKeyHint="next"
              value={phone} placeholder=" " onChange={e=>setPhone(e.target.value)}
              aria-invalid={attempted&&!!phoneMessage} aria-describedby={attempted&&phoneMessage?'phone-error':undefined}/>
            <label htmlFor="reply-phone" className="float-label">{english?'Phone number':'联系电话'}</label>
          </div>
          {attempted&&phoneMessage&&<FieldError id="phone-error">{phoneMessage}</FieldError>}
        </div>
        <div className="reply-field reply-line reply-message">
          <MessageSquareText className="field-icon" aria-hidden="true" size={21}/>
          <textarea id="reply-notes" name="notes" rows={2} maxLength={1000} value={notes}
            placeholder={english?'Dietary needs or a note for us':'饮食忌口，或想对我们说的话'} onChange={e=>setNotes(e.target.value)}/>
          <label htmlFor="reply-notes" className="float-label">{english?'Message (optional)':'留言（选填）'}</label>
          {notes.length>900&&<small className="remaining" role="status">
            {english?(1000-notes.length)+(notes.length===999?' character left':' characters left'):'还可填写 '+(1000-notes.length)+' 字'}
          </small>}
        </div>
      </div>
      <div className="note-part note-response reply-send">
        {error!==null&&<p className="field-error" role="alert"><CircleAlert aria-hidden="true" size={18}/>{submissionMessage(error,english)}</p>}
        <button type="submit" className="note-reply" disabled={loading}>
          {loading ? <LoaderCircle className="reply-spinner" aria-hidden="true"/> : <Send aria-hidden="true"/>}
          {loading ? (english?'Sending…':'正在提交…') : error!==null ? (english?'Try again':'重新提交') : (english?'Send RSVP':'提交回执')}
        </button>
        <p className="reply-privacy"><LockKeyhole size={14} aria-hidden="true"/>
          {english?'Your details help us plan the wedding.':'所填信息仅用于婚礼安排。'}
        </p>
      </div>
    </form>}
  </section>;
}
