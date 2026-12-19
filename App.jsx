import { useMemo, useState } from 'react'
import Hls from 'hls.js'
import { Tv, Film, Search, Heart, Play, Upload, Radio, Menu, MonitorPlay } from 'lucide-react'

const demoChannels = [
  { id: 1, name: 'Dodaj svoju TV listu', country: 'Izvor', category: 'Uvoz liste', description: 'Učitaj M3U/M3U8 listu za koju imaš pravo korišćenja.' },
]

export default function App() {
  const [channels, setChannels] = useState(demoChannels)
  const [active, setActive] = useState(null)
  const [query, setQuery] = useState('')
  const [favorites, setFavorites] = useState([])
  const [notice, setNotice] = useState('Dobro došli u AdriaStream. Dodajte legalan izvor kanala da biste počeli gledanje.')
  const [playlistUrl, setPlaylistUrl] = useState('')

  const visibleChannels = useMemo(() => channels.filter(c =>
    `${c.name} ${c.country} ${c.category}`.toLowerCase().includes(query.toLowerCase())
  ), [channels, query])

  function playChannel(channel) {
    setActive(channel)
    if (channel.url) {
      const video = document.querySelector('video')
      if (video) {
        if (Hls.isSupported() && channel.url.includes('.m3u8')) {
          const hls = new Hls()
          hls.loadSource(channel.url)
          hls.attachMedia(video)
          hls.on(Hls.Events.ERROR, (_, data) => {
            if (data.fatal) setNotice('Stream nije moguće pokrenuti. Izvor možda nije dostupan ili zahtijeva posebna prava/pristup.')
          })
        } else {
          video.src = channel.url
          video.play().catch(() => {})
        }
      }
    }
  }

  function parseM3U(text) {
    const lines = text.split(/\r?\n/).map(x => x.trim()).filter(Boolean)
    const parsed = []
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].startsWith('#EXTINF')) {
        const info = lines[i]
        const url = lines[i + 1]
        if (url && !url.startsWith('#')) {
          const name = info.split(',').pop()?.trim() || `Kanal ${parsed.length + 1}`
          const country = info.match(/group-title="([^"]+)"/)?.[1] || 'Moja lista'
          parsed.push({ id: Date.now() + parsed.length, name, country, category: country, url })
        }
      }
    }
    return parsed
  }

  async function importFile(event) {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const parsed = parseM3U(await file.text())
      if (!parsed.length) throw new Error('Nije pronađen nijedan kanal u M3U fajlu.')
      setChannels(parsed)
      setNotice(`Učitano kanala: ${parsed.length}.`)
    } catch (error) {
      setNotice(error.message || 'Greška pri učitavanju liste.')
    }
  }

  async function importUrl() {
    if (!playlistUrl.trim()) return
    try {
      const response = await fetch(playlistUrl.trim())
      if (!response.ok) throw new Error('Lista nije dostupna.')
      const parsed = parseM3U(await response.text())
      if (!parsed.length) throw new Error('Nije pronađen nijedan kanal.')
      setChannels(parsed)
      setNotice(`Učitano kanala: ${parsed.length}.`)
    } catch {
      setNotice('Nije moguće preuzeti listu. Server izvora možda blokira pristup iz pregledača (CORS). Pokušaj uvoz M3U fajla.')
    }
  }

  function toggleFavorite(id) {
    setFavorites(old => old.includes(id) ? old.filter(x => x !== id) : [...old, id])
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-icon"><Radio size={22}/></span><span>Adria<strong>Stream</strong></span></div>
        <div className="side-label">MENI</div>
        <button className="nav active"><Tv size={18}/> TV uživo</button>
        <button className="nav" onClick={() => setNotice('Video biblioteka će biti dodata u narednoj fazi, uz sadržaj za koji postoje prava distribucije.')}><Film size={18}/> Filmovi i serije</button>
        <button className="nav" onClick={() => setNotice('MultiView režim do četiri kanala planiran je za narednu fazu.')}><MonitorPlay size={18}/> MultiView</button>
        <div className="side-label country-label">MOJA LISTA</div>
        <button className="nav" onClick={() => setChannels(demoChannels)}><Upload size={18}/> Uvoz kanala</button>
        <div className="sidebar-bottom">Jedna pretplata. Sav sadržaj.<br/><b>7,99 € / mjesečno</b></div>
      </aside>

      <main className="main">
        <header className="topbar">
          <button className="mobile-menu" aria-label="Meni"><Menu/></button>
          <div><div className="eyebrow">DOBRO DOŠLI</div><h1>Gledaj ono što voliš.</h1></div>
          <div className="subscription">PRETPLATA <b>7,99 € / mj.</b></div>
        </header>

        <section className="hero">
          <div className="hero-copy">
            <div className="live-pill"><span/> TV UŽIVO</div>
            <h2>Tvoj region.<br/><span>Na jednom mjestu.</span></h2>
            <p>Regionalna televizija i video sadržaj kroz jedno jednostavno iskustvo.</p>
          </div>
          <div className="hero-art"><div className="orb orb-one"/><div className="orb orb-two"/><Tv size={88}/><span>ADRIASTREAM</span></div>
        </section>

        <div className="section-heading"><div><div className="eyebrow">TV BIBLIOTEKA</div><h2>Kanali</h2></div><div className="search"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Pretraži kanale..."/></div></div>

        <div className="notice">{notice}</div>

        <section className="player-layout">
          <div className="player-card">
            <div className="video-wrap">
              {active?.url ? <video controls autoPlay playsInline /> : <div className="empty-player"><div className="play-circle"><Play size={28} fill="currentColor"/></div><b>{active?.name || 'Spreman za gledanje'}</b><span>Izaberi kanal iz liste ili dodaj svoju M3U listu.</span></div>}
            </div>
            <div className="player-caption"><div><span className="live-dot"/> {active ? active.name : 'ADRIASTREAM PLAYER'}</div><span>{active?.country || 'Nema aktivnog kanala'}</span></div>
          </div>
          <div className="channel-panel">
            <div className="panel-title"><b>TV kanali</b><span>{channels.length}</span></div>
            <div className="channel-list">
              {visibleChannels.map(channel => (
                <div className={`channel-row ${active?.id === channel.id ? 'selected' : ''}`} key={channel.id}>
                  <button className="channel-select" onClick={() => playChannel(channel)}><span className="channel-logo"><Tv size={18}/></span><span><b>{channel.name}</b><small>{channel.country}</small></span></button>
                  <button className={`favorite ${favorites.includes(channel.id) ? 'saved' : ''}`} onClick={() => toggleFavorite(channel.id)} aria-label="Favorit"><Heart size={17} fill={favorites.includes(channel.id) ? 'currentColor' : 'none'}/></button>
                </div>
              ))}
              {!visibleChannels.length && <p className="muted">Nema rezultata pretrage.</p>}
            </div>
          </div>
        </section>

        <section className="import-card">
          <div className="import-icon"><Upload/></div>
          <div className="import-copy"><b>Dodaj svoju TV listu</b><p>Uvezi M3U/M3U8 fajl ili URL izvora kojem imaš pravo pristupa.</p></div>
          <label className="upload-button">Izaberi M3U fajl<input type="file" accept=".m3u,.m3u8,.txt" onChange={importFile}/></label>
          <div className="url-import"><input value={playlistUrl} onChange={e => setPlaylistUrl(e.target.value)} placeholder="URL M3U liste"/><button onClick={importUrl}>Učitaj URL</button></div>
        </section>

        <footer>© 2026 AdriaStream · Sadržaj se prikazuje samo iz izvora za koje korisnik ima odgovarajuća prava.</footer>
      </main>
    </div>
  )
}
