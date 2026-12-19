import { useEffect, useMemo, useState } from 'react'
import Hls from 'hls.js'
import { Tv, Film, Search, Heart, Play, Upload, Radio, Menu, MonitorPlay, CalendarDays, Globe2, Info, ExternalLink, User, LogOut, X } from 'lucide-react'
import { supabase } from './supabase'

const countries = ['Sve države', 'Bosna i Hercegovina', 'Srbija', 'Hrvatska', 'Crna Gora', 'Slovenija', 'Sjeverna Makedonija']
const categories = ['Sve kategorije', 'Nacionalni', 'Informativni', 'Sport', 'Filmovi', 'Muzika', 'Zabava', 'Dječiji']

// Demonstracioni podaci; ovi unosi nemaju stvarne TV prenose.
const demoChannels = [
  ['Demo kanal 1','Bosna i Hercegovina','Nacionalni','BA'],
  ['Demo vijesti','Bosna i Hercegovina','Informativni','VI'],
  ['Demo sport','Bosna i Hercegovina','Sport','SP'],
  ['Demo kanal 2','Srbija','Nacionalni','RS'],
  ['Demo muzika','Srbija','Muzika','MU'],
  ['Demo film','Hrvatska','Filmovi','FI'],
  ['Demo zabava','Hrvatska','Zabava','ZA'],
  ['Demo kanal 3','Crna Gora','Nacionalni','ME'],
  ['Demo kanal 4','Slovenija','Nacionalni','SI'],
  ['Demo dječiji','Sjeverna Makedonija','Dječiji','DJ'],
].map((x,i)=>({id:`demo-${i}`,name:x[0],country:x[1],category:x[2],initials:x[3]}))

// Zvanične platforme emitera. Linkovi vode na njihove servise, ne na ugrađene streamove.
const officialPlatforms = [
  {country:'Bosna i Hercegovina',name:'BHRT',description:'Zvanična stranica javnog servisa BiH. Dostupnost TV prenosa provjeriti na platformi.',url:'https://www.bhrt.ba/',status:'Provjeriti dostupnost uživo'},
  {country:'Srbija',name:'RTS Planeta',description:'Zvanična platforma Radio-televizije Srbije. Pojedini sadržaji mogu imati teritorijalna ograničenja.',url:'https://rtsplaneta.rs/',status:'Zvanična platforma'},
  {country:'Hrvatska',name:'HRTi',description:'Zvanična platforma Hrvatske radiotelevizije. Dostupnost programa zavisi od prava i lokacije.',url:'https://hrti.hrt.hr/',status:'Provjeriti dostupnost uživo'},
  {country:'Crna Gora',name:'MNE Play',description:'Zvanična platforma RTCG-a za TV i druge sadržaje.',url:'https://mneplay.me/',status:'Zvanična platforma'},
  {country:'Slovenija',name:'RTV 365',description:'Zvanična digitalna platforma RTV Slovenija. Dostupnost pojedinih sadržaja može biti ograničena.',url:'https://365.rtvslo.si/',status:'Zvanična platforma'},
  {country:'Sjeverna Makedonija',name:'MRT Play',description:'Zvanična platforma Makedonske radio-televizije.',url:'https://play.mrt.com.mk/live/mrt1',status:'Zvanični prenos MRT 1'},
]

function parseM3U(text) {
  const lines=text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean), result=[]
  for(let i=0;i<lines.length;i++) if(lines[i].startsWith('#EXTINF')) {
    const url=lines[i+1]
    if(url && !url.startsWith('#')) {
      const name=lines[i].split(',').pop()?.trim() || `Kanal ${result.length+1}`
      const group=lines[i].match(/group-title="([^"]+)"/)?.[1] || 'Moja lista'
      result.push({id:`imp-${Date.now()}-${result.length}`,name,country:'Moja lista',category:group,initials:name.slice(0,2).toUpperCase(),url})
    }
  }
  return result
}

export default function App() {
  const [channels,setChannels]=useState(demoChannels)
  const [active,setActive]=useState(null)
  const [query,setQuery]=useState('')
  const [country,setCountry]=useState(countries[0])
  const [category,setCategory]=useState(categories[0])
  const [favorites,setFavorites]=useState([])
  const [onlyFavorites,setOnlyFavorites]=useState(false)
  const [notice,setNotice]=useState('Katalog je demonstracioni. TV prenosi će biti dostupni nakon povezivanja odobrenih izvora.')
  const [playlistUrl,setPlaylistUrl]=useState('')
  const [showGuide,setShowGuide]=useState(false)
  const [officialCountry,setOfficialCountry]=useState('Sve države')

  // Supabase autentifikacija
  const [session,setSession]=useState(null)
  const [authOpen,setAuthOpen]=useState(false)
  const [authMode,setAuthMode]=useState('login')
  const [authEmail,setAuthEmail]=useState('')
  const [authPassword,setAuthPassword]=useState('')
  const [authName,setAuthName]=useState('')
  const [authMessage,setAuthMessage]=useState('')
  const [authBusy,setAuthBusy]=useState(false)

  useEffect(()=>{
    let mounted=true
    supabase.auth.getSession().then(({data})=>{
      if(mounted) setSession(data.session)
    })
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,nextSession)=>{
      setSession(nextSession)
    })
    return ()=>{
      mounted=false
      subscription.unsubscribe()
    }
  },[])

  async function handleAuth(e) {
    e.preventDefault()
    setAuthBusy(true)
    setAuthMessage('')
    try {
      if(authMode==='register') {
        const {data,error}=await supabase.auth.signUp({
          email:authEmail.trim(),
          password:authPassword,
          options:{data:{full_name:authName.trim()}}
        })
        if(error) throw error
        setAuthMessage(data.session
          ? 'Registracija je uspješna. Prijavljeni ste.'
          : 'Registracija je zaprimljena. Provjerite e-mail i potvrdite adresu prije prijave.')
      } else {
        const {error}=await supabase.auth.signInWithPassword({
          email:authEmail.trim(),
          password:authPassword
        })
        if(error) throw error
        setAuthMessage('Uspješno ste prijavljeni.')
      }
    } catch(error) {
      setAuthMessage(error.message || 'Došlo je do greške. Pokušajte ponovo.')
    } finally {
      setAuthBusy(false)
    }
  }

  async function handleSignOut() {
    const {error}=await supabase.auth.signOut()
    if(error) setNotice(`Greška pri odjavi: ${error.message}`)
    else setNotice('Uspješno ste se odjavili.')
  }

  const visible=useMemo(()=>channels.filter(c=>
    `${c.name} ${c.country} ${c.category}`.toLowerCase().includes(query.toLowerCase()) &&
    (country===countries[0] || c.country===country) &&
    (category===categories[0] || c.category===category) &&
    (!onlyFavorites || favorites.includes(c.id))
  ),[channels,query,country,category,onlyFavorites,favorites])

  const officialVisible=officialPlatforms.filter(p=>officialCountry==='Sve države'||p.country===officialCountry)

  function playChannel(c) {
    setActive(c)
    if(!c.url) { setNotice('Ovaj unos je demonstracioni i nema aktivan video izvor. Povezaćemo prenos kada obezbijedimo dozvoljen izvor.'); return }
    setNotice(`Pokušavam pokrenuti: ${c.name}`)
    setTimeout(()=>{
      const video=document.querySelector('video')
      if(!video) return
      if(Hls.isSupported() && c.url.includes('.m3u8')) {
        const hls=new Hls(); hls.loadSource(c.url); hls.attachMedia(video)
        hls.on(Hls.Events.ERROR,(_,d)=>{if(d.fatal)setNotice('Stream nije moguće pokrenuti. Provjeri izvor i prava korišćenja.')})
      } else { video.src=c.url; video.play().catch(()=>setNotice('Pregledač nije mogao pokrenuti ovaj izvor.')) }
    },0)
  }
  async function importFile(e) {
    const file=e.target.files?.[0]; if(!file)return
    try {
      const parsed=parseM3U(await file.text())
      if(!parsed.length) throw new Error('U fajlu nije pronađen nijedan M3U kanal.')
      setChannels(parsed);setCountry(countries[0]);setCategory(categories[0]);setOnlyFavorites(false);setActive(null)
      setNotice(`Učitano kanala: ${parsed.length}. Koristi samo izvore za koje imaš pravo pristupa.`)
    } catch(err) {setNotice(err.message || 'Greška pri učitavanju liste.')}
  }
  async function importUrl() {
    if(!playlistUrl.trim())return
    try {
      const r=await fetch(playlistUrl.trim());if(!r.ok)throw new Error()
      const parsed=parseM3U(await r.text());if(!parsed.length)throw new Error()
      setChannels(parsed);setCountry(countries[0]);setCategory(categories[0]);setOnlyFavorites(false);setActive(null)
      setNotice(`Učitano kanala: ${parsed.length}.`)
    } catch {setNotice('Nije moguće preuzeti listu. Server možda blokira pristup iz pregledača (CORS). Pokušaj uvoz M3U fajla.')}
  }
  const toggleFav=id=>setFavorites(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id])

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-icon"><Radio size={22}/></span><span>Adria<strong>Stream</strong></span></div>
      <div className="side-label">GLAVNI MENI</div>
      <button className="nav active"><Tv size={18}/> TV uživo</button>
      <button className="nav" onClick={()=>setNotice('Filmska i serijska biblioteka biće dodata uz sadržaj za koji obezbijedimo prava distribucije.')}><Film size={18}/> Filmovi i serije</button>
      <button className="nav" onClick={()=>setNotice('MultiView do četiri kanala planiran je za narednu fazu razvoja.')}><MonitorPlay size={18}/> MultiView</button>
      <div className="side-label country-label">MOJA LISTA</div>
      <button className={`nav ${onlyFavorites?'active':''}`} onClick={()=>setOnlyFavorites(v=>!v)}><Heart size={18}/> Omiljeni kanali</button>
      <button className="nav" onClick={()=>document.getElementById('playlist-import')?.scrollIntoView({behavior:'smooth'})}><Upload size={18}/> Uvoz kanala</button>
      <button className="nav" onClick={()=>document.getElementById('official-platforms')?.scrollIntoView({behavior:'smooth'})}><Globe2 size={18}/> Zvanični TV prenosi</button>
      <div className="sidebar-bottom">Jedna pretplata. Sve opcije.<br/><b>7,99 € / mjesečno</b></div>
    </aside>
    <main className="main">
      <header className="topbar"><button className="mobile-menu" aria-label="Meni"><Menu/></button><div><div className="eyebrow">DOBRO DOŠLI U ADRIASTREAM</div><h1>Gledaj ono što voliš.</h1></div><div className="topbar-actions"><div className="subscription">PRETPLATA <b>7,99 € / mj.</b></div>{session?<div className="account-actions"><span className="account-email"><User size={15}/>{session.user.email}</span><button className="auth-trigger" onClick={handleSignOut}><LogOut size={15}/> Odjava</button></div>:<button className="auth-trigger" onClick={()=>{setAuthOpen(true);setAuthMessage('')}}><User size={16}/> Prijava / Registracija</button>}</div></header>

      {authOpen&&<div className="auth-overlay" role="dialog" aria-modal="true" aria-label="Prijava i registracija"><div className="auth-card"><button className="auth-close" onClick={()=>setAuthOpen(false)} aria-label="Zatvori"><X size={19}/></button><div className="eyebrow">ADRIASTREAM NALOG</div><h2>{authMode==='login'?'Prijava':'Kreiranje naloga'}</h2><div className="auth-tabs"><button className={authMode==='login'?'selected':''} onClick={()=>{setAuthMode('login');setAuthMessage('')}}>Prijava</button><button className={authMode==='register'?'selected':''} onClick={()=>{setAuthMode('register');setAuthMessage('')}}>Registracija</button></div><form onSubmit={handleAuth}>{authMode==='register'&&<label>Ime i prezime<input value={authName} onChange={e=>setAuthName(e.target.value)} placeholder="Vaše ime" autoComplete="name" required/></label>}<label>E-mail<input type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} placeholder="ime@email.com" autoComplete="email" required/></label><label>Lozinka<input type="password" value={authPassword} onChange={e=>setAuthPassword(e.target.value)} placeholder="Najmanje 6 znakova" minLength={6} autoComplete={authMode==='login'?'current-password':'new-password'} required/></label><button className="auth-submit" type="submit" disabled={authBusy}>{authBusy?'Molimo sačekajte...':authMode==='login'?'Prijavi se':'Napravi nalog'}</button></form>{authMessage&&<p className="auth-message" role="status">{authMessage}</p>}<p className="auth-footnote">Registracija i prijava koriste Supabase. Plaćanje i provjera aktivne pretplate još nisu povezani.</p></div></div>}

      <section className="hero"><div className="hero-copy"><div className="live-pill"><span/> TV UŽIVO</div><h2>Tvoj region.<br/><span>Na jednom mjestu.</span></h2><p>Regionalna televizija i video sadržaj kroz jedno jednostavno iskustvo.</p></div><div className="hero-art"><div className="orb orb-one"/><div className="orb orb-two"/><Tv size={88}/><span>ADRIASTREAM</span></div></section>
      <div className="section-heading"><div><div className="eyebrow">TV BIBLIOTEKA</div><h2>Pronađi kanal</h2></div><div className="search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Pretraži kanale..."/></div></div>
      <div className="filter-bar">
        <label><Globe2 size={15}/><select value={country} onChange={e=>setCountry(e.target.value)}>{countries.map(x=><option key={x}>{x}</option>)}</select></label>
        <label><Tv size={15}/><select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(x=><option key={x}>{x}</option>)}</select></label>
        <button className={`filter-fav ${onlyFavorites?'chosen':''}`} onClick={()=>setOnlyFavorites(v=>!v)}><Heart size={14}/> Favoriti</button>
      </div>
      <div className="notice"><Info size={15}/>{notice}</div>
      <section className="player-layout">
        <div className="player-card"><div className="video-wrap">{active?.url?<video controls autoPlay playsInline/>:<div className="empty-player"><div className="play-circle"><Play size={28} fill="currentColor"/></div><b>{active?.name||'Spreman za gledanje'}</b><span>{active?'Demonstracioni kanal nema aktivan prenos.':'Izaberi kanal ili dodaj svoju M3U listu.'}</span></div>}</div><div className="player-caption"><div><span className="live-dot"/> {active?.name||'ADRIASTREAM PLAYER'}</div><span>{active?.country||'Nema aktivnog kanala'}</span></div></div>
        <div className="channel-panel"><div className="panel-title"><b>TV kanali</b><span>{visible.length}</span></div><div className="channel-list">
          {visible.map(c=><div className={`channel-row ${active?.id===c.id?'selected':''}`} key={c.id}><button className="channel-select" onClick={()=>playChannel(c)}><span className="channel-logo">{c.initials||<Tv size={18}/>}</span><span><b>{c.name}</b><small>{c.country} · {c.category}</small></span></button><button className={`favorite ${favorites.includes(c.id)?'saved':''}`} onClick={()=>toggleFav(c.id)} aria-label="Označi kao omiljeni"><Heart size={17} fill={favorites.includes(c.id)?'currentColor':'none'}/></button></div>)}
          {!visible.length&&<p className="muted">Nema kanala za izabrane filtere.</p>}
        </div></div>
      </section>

      <section className="official-section" id="official-platforms">
        <div className="section-heading official-heading"><div><div className="eyebrow">PROVJERENI IZVORI</div><h2>Zvanični TV prenosi</h2><p>Otvori zvaničnu platformu emitera. Neki programi mogu biti ograničeni po lokaciji.</p></div></div>
        <div className="official-filter"><Globe2 size={16}/><select value={officialCountry} onChange={e=>setOfficialCountry(e.target.value)}><option>Sve države</option>{countries.slice(1).map(x=><option key={x}>{x}</option>)}</select></div>
        <div className="official-grid">
          {officialVisible.map(p=><article className="official-card" key={p.name}><div className="official-card-top"><span className="official-country">{p.country}</span><span className="official-mark"><Tv size={18}/></span></div><h3>{p.name}</h3><p>{p.description}</p><small>{p.status}</small><a href={p.url} target="_blank" rel="noreferrer"><span>Otvori zvaničnu platformu</span><ExternalLink size={15}/></a></article>)}
        </div>
        <div className="official-note"><Info size={16}/><span>Ovi linkovi vode na zvanične servise emitera. Trenutno se ne reprodukuju unutar AdriaStream plejera i njihovo navođenje ne znači da AdriaStream ima prava za redistribuciju sadržaja.</span></div>
      </section>

      <section className="guide-card"><button className="guide-toggle" onClick={()=>setShowGuide(v=>!v)}><span><CalendarDays size={17}/> TV programski vodič (EPG)</span><span>{showGuide?'Sakrij':'Prikaži'}</span></button>{showGuide&&<div className="guide-content"><b>Demonstracioni programski vodič</b><p>Programski raspored će se prikazivati kada povežemo pouzdane EPG podatke za odabrane kanale.</p><div className="guide-row"><span>Trenutno</span><b>Podaci nisu dostupni</b></div><div className="guide-row"><span>Sljedeće</span><b>Čeka se EPG izvor</b></div></div>}</section>
      <section className="import-card" id="playlist-import"><div className="import-icon"><Upload/></div><div className="import-copy"><b>Dodaj svoju TV listu</b><p>Uvezi M3U/M3U8 fajl ili URL izvora kojem imaš pravo pristupa.</p></div><label className="upload-button">Izaberi M3U fajl<input type="file" accept=".m3u,.m3u8,.txt" onChange={importFile}/></label><div className="url-import"><input value={playlistUrl} onChange={e=>setPlaylistUrl(e.target.value)} placeholder="URL M3U liste"/><button onClick={importUrl}>Učitaj URL</button></div></section>
      <footer>© 2026 AdriaStream · Demonstracioni katalog. TV i video sadržaj biće dostupan iz izvora sa odgovarajućim pravima.</footer>
    </main>
  </div>
}
