import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Search, MapPin, Heart, Plus, Menu, X, ArrowRight, SlidersHorizontal, Smartphone, Sofa, Bike, Shirt, BookOpen, Dumbbell, Camera, ChevronDown, MessageCircle, ShieldCheck, Sparkles } from 'lucide-react'
import './style.css'
import { backendCall, getBackendConfig, getStoredToken, isBackendConfigured, setStoredToken } from './lib/backend'

const categories = [
  { name: 'Mobiles', icon: Smartphone },
  { name: 'Furniture', icon: Sofa },
  { name: 'Vehicles', icon: Bike },
  { name: 'Fashion', icon: Shirt },
  { name: 'Books', icon: BookOpen },
  { name: 'Sports', icon: Dumbbell },
  { name: 'Electronics', icon: Camera },
]

const initialListings = [
  { id: 1, title: 'iPhone 13 · 128 GB', price: 28500, location: 'Andheri West, Mumbai', time: 'Today', category: 'Mobiles', condition: 'Good', image: 'https://images.unsplash.com/photo-1632633173522-2a4c1c5a2c3a?auto=format&fit=crop&w=900&q=85', featured: true },
  { id: 2, title: 'Solid wood study desk', price: 4200, location: 'Borivali West, Mumbai', time: '2 hours ago', category: 'Furniture', condition: 'Like new', image: 'https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?auto=format&fit=crop&w=900&q=85' },
  { id: 3, title: 'Honda Activa 6G · 2022', price: 62000, location: 'Kandivali, Mumbai', time: 'Yesterday', category: 'Vehicles', condition: 'Good', image: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=900&q=85' },
  { id: 4, title: 'Canon EOS 1500D camera', price: 23500, location: 'Malad West, Mumbai', time: 'Yesterday', category: 'Electronics', condition: 'Good', image: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=85' },
  { id: 5, title: 'Minimal lounge chair', price: 5500, location: 'Goregaon, Mumbai', time: '2 days ago', category: 'Furniture', condition: 'Like new', image: 'https://images.unsplash.com/photo-1503602642458-232111445657?auto=format&fit=crop&w=900&q=85' },
  { id: 6, title: 'Mountain bicycle · 21 speed', price: 7800, location: 'Dahisar, Mumbai', time: '2 days ago', category: 'Vehicles', condition: 'Good', image: 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=900&q=85' },
]

const money = n => '₹' + Number(n).toLocaleString('en-IN')

const readFileAsDataUrl = file => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(reader.result)
  reader.onerror = () => reject(new Error('Could not read the selected photo.'))
  reader.readAsDataURL(file)
})

function App() {
  const [listings, setListings] = useState(initialListings)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [saved, setSaved] = useState([])
  const [showSell, setShowSell] = useState(false)
  const [showLogin, setShowLogin] = useState(false)
  const [authMode, setAuthMode] = useState('signIn')
  const [authForm, setAuthForm] = useState({ name: '', email: '', mobile: '', identifier: '', password: '' })
  const [user, setUser] = useState(null)
  const [backendState, setBackendState] = useState('checking')
  const [mobileMenu, setMobileMenu] = useState(false)
  const [notice, setNotice] = useState('')
  const [form, setForm] = useState({ title: '', price: '', location: 'Mumbai', category: 'Mobiles', condition: 'Good', image: '' })
  const [imageFile, setImageFile] = useState(null)
  const [showChat, setShowChat] = useState(false)
  const [activeConversation, setActiveConversation] = useState(null)
  const [messages, setMessages] = useState([])
  const [messageDraft, setMessageDraft] = useState('')

  const toCard = item => ({
    id: item.listingId || item.id,
    title: item.title,
    price: Number(item.price),
    location: [item.area, item.city].filter(Boolean).join(', '),
    time: item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-IN') : 'Recently',
    category: item.category,
    condition: item.condition || 'Good',
    image: (item.images && item.images[0]) || item.image || 'https://images.unsplash.com/photo-1491553895911-0055eca6402d?auto=format&fit=crop&w=900&q=85',
    sellerId: item.sellerId,
    description: item.description || ''
  })

  useEffect(() => {
    let active = true
    async function connect() {
      if (!isBackendConfigured()) {
        setBackendState('demo')
        return
      }
      try {
        const result = await backendCall('listListings', { city: 'Mumbai', limit: 60 })
        if (!result.ok) throw new Error(result.error)
        if (!active) return
        setListings(result.data.items.map(toCard))
        setBackendState('live')
        const token = getStoredToken()
        if (token) {
          const me = await backendCall('me', { token })
          if (me.ok && active) setUser(me.data)
          else setStoredToken('')
          if (me.ok && active) {
            const favorites = await backendCall('listFavorites', { token })
            if (favorites.ok && active) setSaved(favorites.data.items.map(item => item.listingId))
          }
        }
      } catch (error) {
        if (active) {
          setBackendState('error')
          setNotice(error.message || 'Could not connect to the ReSell backend.')
        }
      }
    }
    connect()
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!activeConversation || !user || backendState !== 'live') return
    let active = true
    const loadMessages = async () => {
      const result = await backendCall('listMessages', {
        token: getStoredToken(), conversationId: activeConversation.conversationId
      })
      if (result.ok && active) {
        setMessages(result.data.items)
        await backendCall('markMessagesRead', {
          token: getStoredToken(), conversationId: activeConversation.conversationId
        })
      }
    }
    loadMessages()
    const timer = window.setInterval(loadMessages, 5000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [activeConversation, user, backendState])

  const visible = useMemo(() => listings.filter(item => {
    const matchesQuery = (item.title + ' ' + item.location + ' ' + item.category).toLowerCase().includes(query.toLowerCase())
    return matchesQuery && (category === 'All' || item.category === category)
  }), [listings, query, category])

  async function postListing(e) {
    e.preventDefault()
    if (!form.title.trim() || !form.price || Number(form.price) <= 0) return
    if (!user) {
      setShowSell(false)
      setShowLogin(true)
      setNotice('Create an account or sign in before publishing a listing.')
      return
    }
    if (backendState !== 'live') {
      setNotice('The marketplace backend is unavailable. Please try again when the connection is live.')
      return
    }
    if (backendState === 'live') {
      if (imageFile && (!['image/jpeg','image/png','image/webp'].includes(imageFile.type) || imageFile.size > 1500000)) {
        setNotice('Choose a JPG, PNG or WebP photo under 1.5 MB.')
        return
      }
      const images = imageFile ? [{ data: await readFileAsDataUrl(imageFile), mimeType: imageFile.type }] : []
      const result = await backendCall('createListing', {
        token: getStoredToken(), title: form.title, price: Number(form.price),
        category: form.category, condition: form.condition, area: form.location,
        city: 'Mumbai', description: '', images
      })
      if (!result.ok) {
        setNotice(result.error)
        return
      }
      setListings(current => [toCard(result.data), ...current])
    } else {
      setListings(current => [{ ...form, id: Date.now(), price: Number(form.price), time: 'Just now', image: form.image || 'https://images.unsplash.com/photo-1491553895911-0055eca6402d?auto=format&fit=crop&w=900&q=85' }, ...current])
    }
    setShowSell(false)
    setForm({ title: '', price: '', location: 'Mumbai', category: 'Mobiles', condition: 'Good', image: '' })
    setImageFile(null)
    setCategory('All')
    setQuery('')
    setNotice(backendState === 'live' ? 'Your listing is now live.' : 'Demo listing added locally. Connect the backend to publish for everyone.')
    setTimeout(() => setNotice(''), 4500)
  }

  async function toggleSaved(id) {
    if (!user) {
      setShowLogin(true)
      setNotice('Create an account or sign in to save listings.')
      return
    }
    if (backendState !== 'live') {
      setNotice('The marketplace backend is unavailable. Please try again when the connection is live.')
      return
    }
    if (backendState === 'live') {
      const result = await backendCall('toggleFavorite', { token: getStoredToken(), listingId: id })
      if (!result.ok) {
        setNotice(result.error)
        return
      }
      setSaved(current => result.data.saved ? [...current, id] : current.filter(x => x !== id))
      return
    }
    setSaved(current => current.includes(id) ? current.filter(x => x !== id) : [...current, id])
  }

  async function contactSeller(item) {
    if (!user) {
      setShowLogin(true)
      setNotice('Sign in to contact the seller.')
      return
    }
    const result = await backendCall('createConversation', { token: getStoredToken(), listingId: item.id })
    if (!result.ok) {
      setNotice(result.error)
      return
    }
    setActiveConversation(result.data)
    setMessages([])
    setShowChat(true)
  }

  async function sendMessage(e) {
    e.preventDefault()
    if (!messageDraft.trim() || !activeConversation) return
    const result = await backendCall('sendMessage', {
      token: getStoredToken(), conversationId: activeConversation.conversationId, body: messageDraft
    })
    if (!result.ok) {
      setNotice(result.error)
      return
    }
    setMessages(current => [...current, result.data])
    setMessageDraft('')
  }

  async function submitAuth(e) {
    e.preventDefault()
    if (backendState !== 'live') {
      setNotice('Connect and deploy the Google backend before creating an account.')
      return
    }
    try {
      const action = authMode === 'signUp' ? 'signUp' : 'signIn'
      const payload = authMode === 'signUp'
        ? { name: authForm.name, email: authForm.email, mobile: authForm.mobile, password: authForm.password }
        : { identifier: authForm.identifier, password: authForm.password }
      const result = await backendCall(action, payload)
      if (!result.ok) {
        setNotice(result.error)
        return
      }
      setStoredToken(result.data.token)
      setUser(result.data.user)
      setShowLogin(false)
      setAuthForm({ name: '', email: '', mobile: '', identifier: '', password: '' })
      setNotice('Welcome to ReSell, ' + result.data.user.name + '.')
      const favorites = await backendCall('listFavorites', { token: result.data.token })
      if (favorites.ok) setSaved(favorites.data.items.map(item => item.listingId))
    } catch (error) {
      setNotice(error.message || 'Sign-in failed. Please try again.')
    }
  }

  async function googleSignIn() {
    try {
      const config = await getBackendConfig()
      if (!config.ok || !config.data.googleClientId) {
        setNotice('Google sign-in is not configured yet. Use email sign-in for now.')
        return
      }
      if (!window.google?.accounts?.id) {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script')
          script.src = 'https://accounts.google.com/gsi/client'
          script.async = true
          script.onload = resolve
          script.onerror = reject
          document.head.appendChild(script)
        })
      }
      window.google.accounts.id.initialize({
        client_id: config.data.googleClientId,
        callback: async response => {
          const result = await backendCall('googleSignIn', { idToken: response.credential })
          if (!result.ok) {
            setNotice(result.error)
            return
          }
          setStoredToken(result.data.token)
          setUser(result.data.user)
          setShowLogin(false)
          setNotice('Signed in with Google.')
        }
      })
      window.google.accounts.id.prompt()
    } catch (error) {
      setNotice(error.message || 'Google sign-in could not start.')
    }
  }

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#home" aria-label="ReSell home"><span className="brand-mark">r</span><span>ReSell<span className="brand-dot">.</span></span></a>
      <div className="header-location"><MapPin size={16}/><span>Mumbai, Maharashtra</span><ChevronDown size={14}/></div>
      <nav className={mobileMenu ? 'nav-links open' : 'nav-links'}>
        <a href="#browse" onClick={() => setMobileMenu(false)}>Browse</a>
        <a href="#how" onClick={() => setMobileMenu(false)}>How it works</a>
        <button className="text-button" onClick={() => { setShowLogin(true); setMobileMenu(false) }}>{user ? user.name : 'Log in'}</button>
      </nav>
      <div className="header-actions">
        <button className="login-button" onClick={() => user ? (setStoredToken(''), setUser(null), setNotice('You are signed out.')) : setShowLogin(true)}>{user ? 'Log out' : 'Log in'}</button>
        <button className="sell-button" onClick={() => setShowSell(true)}><Plus size={17}/> Sell an item</button>
      </div>
      <button className="menu-button" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle menu">{mobileMenu ? <X/> : <Menu/>}</button>
    </header>

    <main id="home">
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><Sparkles size={14}/> GOOD FINDS. SECOND CHANCES.</div>
          <h1>One person's<br/><em>unused</em> is your<br/>next favourite.</h1>
          <p>Buy and sell pre-loved things around you. Better finds, lighter footprints, happier wallets.</p>
          <div className="hero-search">
            <Search size={19}/>
            <input value={query} onChange={e => { setQuery(e.target.value); document.getElementById('browse')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }} placeholder="What are you looking for?" aria-label="Search listings"/>
            <button onClick={() => document.getElementById('browse')?.scrollIntoView({ behavior: 'smooth' })}>Search</button>
          </div>
          <div className="hero-meta"><span><ShieldCheck size={15}/> Local community</span><span>•</span><span>Made for Mumbai</span><span>•</span><span>{backendState === 'live' ? 'Live marketplace' : backendState === 'checking' ? 'Connecting…' : backendState === 'error' ? 'Backend connection issue' : 'Preview mode'}</span></div>
        </div>
        <div className="hero-art">
          <div className="hero-photo"><img src="https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=1100&q=90" alt="Thoughtfully styled second-hand furniture"/></div>
          <div className="floating-note"><span className="note-icon"><Heart size={17} fill="currentColor"/></span><div><strong>Give good things</strong><small>a second life.</small></div></div>
          <div className="hero-stamp">BUY LESS.<br/>CHOOSE WELL.</div>
        </div>
      </section>

      <section className="category-section">
        <div className="section-heading"><div><span className="eyebrow">EXPLORE THE GOOD STUFF</span><h2>Find your kind of something.</h2></div><a href="#browse">View all listings <ArrowRight size={15}/></a></div>
        <div className="category-row">
          {categories.map(({ name, icon: Icon }) => <button key={name} className={category === name ? 'category-chip active' : 'category-chip'} onClick={() => { setCategory(category === name ? 'All' : name); document.getElementById('browse')?.scrollIntoView({ behavior: 'smooth' }) }}><span><Icon size={21}/></span>{name}</button>)}
        </div>
      </section>

      <section className="listing-section" id="browse">
        <div className="section-heading listing-heading"><div><span className="eyebrow">AROUND YOUR NEIGHBOURHOOD</span><h2>{category === 'All' ? 'Fresh finds near you.' : category + ' near you.'}</h2><p>Pre-loved treasures from people in Mumbai.</p></div><button className="filter-button" onClick={() => { setCategory('All'); setQuery('') }}><SlidersHorizontal size={16}/> Clear filters</button></div>
        <div className="results-line"><span>{visible.length} items to explore</span><span><MapPin size={14}/> Mumbai <ChevronDown size={13}/></span></div>
        {visible.length ? <div className="product-grid">{visible.map(item => <article className="product-card" key={item.id}>
          <div className="product-image"><img src={item.image} alt={item.title} loading="lazy"/>{item.featured && <span className="featured-tag">FEATURED</span>}<button className={saved.includes(item.id) ? 'save-button saved' : 'save-button'} onClick={() => toggleSaved(item.id)} aria-label="Save listing"><Heart size={18} fill={saved.includes(item.id) ? 'currentColor' : 'none'}/></button></div>
          <div className="product-info"><div className="product-price">{money(item.price)}</div><h3>{item.title}</h3><div className="product-condition">{item.condition} condition</div><div className="product-location"><MapPin size={13}/>{item.location}<span>· {item.time}</span></div>{backendState === 'live' && <button className="contact-button" onClick={() => contactSeller(item)}><MessageCircle size={14}/> Contact seller</button>}</div>
        </article>)}</div> : <div className="empty-state"><Search size={28}/><h3>No matching finds just yet</h3><p>Try another search or browse all categories.</p><button onClick={() => { setQuery(''); setCategory('All') }}>Show all listings</button></div>}
      </section>

      <section className="sell-banner" id="how"><div><span className="eyebrow">READY FOR A NEW HOME?</span><h2>That thing you don't use?<br/><em>Someone's looking for it.</em></h2><p>Clear some space. Make someone's day. It's a win-win.</p><button className="sell-button light" onClick={() => setShowSell(true)}><Plus size={17}/> Post a free ad</button></div><div className="banner-graphic"><div className="circle circle-one"></div><div className="circle circle-two"></div><span>RE-<br/>LOVE</span></div></section>
    </main>

    <footer><a className="brand" href="#home"><span className="brand-mark">r</span><span>ReSell<span className="brand-dot">.</span></span></a><span>Good things deserve another go.</span><span>© 2026 ReSell · Mumbai, India</span></footer>

    {notice && <div className="toast">{notice}</div>}
    {showSell && <div className="modal-backdrop" onClick={() => setShowSell(false)}><div className="modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setShowSell(false)}><X/></button><span className="eyebrow">MAKE SOMEONE'S DAY</span><h2>Post an item</h2><p className="modal-subtitle">Publish your item to the ReSell marketplace.</p><form onSubmit={postListing}><label>What are you selling?<input required value={form.title} onChange={e => setForm({...form,title:e.target.value})} placeholder="e.g. Study table in great condition"/></label><div className="form-two"><label>Price (₹)<input required type="number" min="1" value={form.price} onChange={e => setForm({...form,price:e.target.value})} placeholder="2500"/></label><label>Category<select value={form.category} onChange={e => setForm({...form,category:e.target.value})}>{categories.map(c => <option key={c.name}>{c.name}</option>)}</select></label></div><label>Area in Mumbai<input value={form.location} onChange={e => setForm({...form,location:e.target.value})} placeholder="e.g. Goregaon West"/></label><label>Item photo <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setImageFile(e.target.files?.[0] || null)}/><small className="fine-print">JPG, PNG or WebP · max 1.5 MB</small></label><button className="sell-button submit-button" type="submit">Publish listing <ArrowRight size={16}/></button></form></div></div>}
    {showChat && activeConversation && <div className="modal-backdrop" onClick={() => setShowChat(false)}><div className="modal chat-modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setShowChat(false)}><X/></button><span className="eyebrow">RESELL MESSAGES</span><h2>{activeConversation.listingTitle}</h2><p className="modal-subtitle">Conversation with {activeConversation.otherUser?.name || 'seller'}</p><div className="chat-messages">{messages.map(message => <div key={message.messageId} className={message.senderId === user?.userId ? 'chat-message mine' : 'chat-message'}><p>{message.body}</p><small>{new Date(message.createdAt).toLocaleString('en-IN',{dateStyle:'short',timeStyle:'short'})}</small></div>)}</div><form className="chat-compose" onSubmit={sendMessage}><input value={messageDraft} onChange={e => setMessageDraft(e.target.value)} placeholder="Write a message…" maxLength="2000" aria-label="Message"/><button className="sell-button" type="submit" disabled={!messageDraft.trim()}>Send</button></form><small className="fine-print">Messages refresh automatically every 5 seconds.</small></div></div>}
    {showLogin && <div className="modal-backdrop" onClick={() => setShowLogin(false)}><div className="modal login-modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setShowLogin(false)}><X/></button><span className="eyebrow">WELCOME TO RESELL</span><h2>{authMode === 'signUp' ? 'Create your account.' : 'Good to see you.'}</h2><p className="modal-subtitle">{backendState === 'live' ? 'Sign in to save finds, publish ads and message sellers.' : 'Account access becomes active after the Google backend is connected.'}</p>{authMode === 'signIn' && <><button className="google-button" type="button" onClick={googleSignIn}>Continue with Google</button><div className="auth-divider"><span>or use email or mobile</span></div></>}<form onSubmit={submitAuth}>{authMode === 'signUp' ? <><label>Your name<input required minLength="2" value={authForm.name} onChange={e => setAuthForm({...authForm,name:e.target.value})} placeholder="Your name"/></label><label>Email address<input required type="email" autoComplete="email" value={authForm.email} onChange={e => setAuthForm({...authForm,email:e.target.value})} placeholder="you@example.com"/></label><label>Mobile number<input required type="tel" inputMode="tel" autoComplete="tel" pattern="(\\+91[ -]?)?[6-9][0-9]{9}" value={authForm.mobile} onChange={e => setAuthForm({...authForm,mobile:e.target.value})} placeholder="10-digit mobile number"/></label></> : <label>Email address or mobile number<input required autoComplete="username" value={authForm.identifier} onChange={e => setAuthForm({...authForm,identifier:e.target.value})} placeholder="you@example.com or 9876543210"/></label>}<label>Password<input required type="password" minLength={authMode === 'signUp' ? 10 : 1} autoComplete={authMode === 'signUp' ? 'new-password' : 'current-password'} value={authForm.password} onChange={e => setAuthForm({...authForm,password:e.target.value})} placeholder={authMode === 'signUp' ? 'At least 10 characters' : 'Your password'}/></label><button className="sell-button submit-button" type="submit">{authMode === 'signUp' ? 'Create account' : 'Sign in'} <ArrowRight size={16}/></button></form><button className="email-button" type="button" onClick={() => { setAuthMode(authMode === 'signUp' ? 'signIn' : 'signUp'); setAuthForm({ name: '', email: '', mobile: '', identifier: '', password: '' }) }}>{authMode === 'signUp' ? 'Already have an account? Sign in' : 'New to ReSell? Create an account'}</button><small className="fine-print">Passwords are securely hashed before storage. Never stored as plain text.</small></div></div>}
  </div>
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>)
