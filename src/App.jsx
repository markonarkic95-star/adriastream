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
  const [authMode,setAuthMode]=useState
