import React, { useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Search, MapPin, Heart, Plus, Menu, X, ArrowRight, SlidersHorizontal, Smartphone, Sofa, Bike, Shirt, BookOpen, Dumbbell, Camera, ChevronDown, MessageCircle, ShieldCheck, Sparkles } from 'lucide-react'
import './style.css'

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

function App() {
  const [listings, setListings] = useState(initialListings)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [saved, setSaved] = useState([])
  const [showSell, setShowSell] = useState(false)
  const [showLogin, setShowLogin] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)
  const [notice, setNotice] = useState('')
  const [form, setForm] = useState({ title: '', price: '', location: 'Mumbai', category: 'Mobiles', condition: 'Good', image: '' })

  const visible = useMemo(() => listings.filter(item => {
    const matchesQuery = (item.title + ' ' + item.location + ' ' + item.category).toLowerCase().includes(query.toLowerCase())
    return matchesQuery && (category === 'All' || item.category === category)
  }), [listings, query, category])

  function postListing(e) {
    e.preventDefault()
    if (!form.title.trim() || !form.price || Number(form.price) <= 0) return
    setListings([{ ...form, id: Date.now(), price: Number(form.price), time: 'Just now', image: form.image || 'https://images.unsplash.com/photo-1491553895911-0055eca6402d?auto=format&fit=crop&w=900&q=85' }, ...listings])
    setShowSell(false)
    setForm({ title: '', price: '', location: 'Mumbai', category: 'Mobiles', condition: 'Good', image: '' })
    setCategory('All')
    setQuery('')
    setNotice('Your demo listing has been added.')
    setTimeout(() => setNotice(''), 3500)
  }

  function toggleSaved(id) {
    setSaved(current => current.includes(id) ? current.filter(x => x !== id) : [...current, id])
  }

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#home" aria-label="ReSell home"><span className="brand-mark">r</span><span>ReSell<span className="brand-dot">.</span></span></a>
      <div className="header-location"><MapPin size={16}/><span>Mumbai, Maharashtra</span><ChevronDown size={14}/></div>
      <nav className={mobileMenu ? 'nav-links open' : 'nav-links'}>
        <a href="#browse" onClick={() => setMobileMenu(false)}>Browse</a>
        <a href="#how" onClick={() => setMobileMenu(false)}>How it works</a>
        <button className="text-button" onClick={() => { setShowLogin(true); setMobileMenu(false) }}>Log in</button>
      </nav>
      <div className="header-actions">
        <button className="login-button" onClick={() => setShowLogin(true)}>Log in</button>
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
          <div className="hero-meta"><span><ShieldCheck size={15}/> Local community</span><span>•</span><span>Made for Mumbai</span></div>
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
          <div className="product-info"><div className="product-price">{money(item.price)}</div><h3>{item.title}</h3><div className="product-condition">{item.condition} condition</div><div className="product-location"><MapPin size={13}/>{item.location}<span>· {item.time}</span></div></div>
        </article>)}</div> : <div className="empty-state"><Search size={28}/><h3>No matching finds just yet</h3><p>Try another search or browse all categories.</p><button onClick={() => { setQuery(''); setCategory('All') }}>Show all listings</button></div>}
      </section>

      <section className="sell-banner" id="how"><div><span className="eyebrow">READY FOR A NEW HOME?</span><h2>That thing you don't use?<br/><em>Someone's looking for it.</em></h2><p>Clear some space. Make someone's day. It's a win-win.</p><button className="sell-button light" onClick={() => setShowSell(true)}><Plus size={17}/> Post a free ad</button></div><div className="banner-graphic"><div className="circle circle-one"></div><div className="circle circle-two"></div><span>RE-<br/>LOVE</span></div></section>
    </main>

    <footer><a className="brand" href="#home"><span className="brand-mark">r</span><span>ReSell<span className="brand-dot">.</span></span></a><span>Good things deserve another go.</span><span>© 2026 ReSell · Mumbai, India</span></footer>

    {notice && <div className="toast">{notice}</div>}
    {showSell && <div className="modal-backdrop" onClick={() => setShowSell(false)}><div className="modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setShowSell(false)}><X/></button><span className="eyebrow">MAKE SOMEONE'S DAY</span><h2>Post an item</h2><p className="modal-subtitle">Create a sample listing. Account and photo uploads will be connected in a later step.</p><form onSubmit={postListing}><label>What are you selling?<input required value={form.title} onChange={e => setForm({...form,title:e.target.value})} placeholder="e.g. Study table in great condition"/></label><div className="form-two"><label>Price (₹)<input required type="number" min="1" value={form.price} onChange={e => setForm({...form,price:e.target.value})} placeholder="2500"/></label><label>Category<select value={form.category} onChange={e => setForm({...form,category:e.target.value})}>{categories.map(c => <option key={c.name}>{c.name}</option>)}</select></label></div><label>Area in Mumbai<input value={form.location} onChange={e => setForm({...form,location:e.target.value})} placeholder="e.g. Goregaon West"/></label><label>Photo URL <input value={form.image} onChange={e => setForm({...form,image:e.target.value})} placeholder="Optional image link"/></label><button className="sell-button submit-button" type="submit">Publish demo listing <ArrowRight size={16}/></button></form></div></div>}
    {showLogin && <div className="modal-backdrop" onClick={() => setShowLogin(false)}><div className="modal login-modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setShowLogin(false)}><X/></button><span className="eyebrow">WELCOME TO RESELL</span><h2>Good to see you.</h2><p className="modal-subtitle">Sign-in will be enabled when the free account service is connected.</p><button className="google-button" onClick={() => { setShowLogin(false); setNotice('Login is coming in the next setup step.'); setTimeout(() => setNotice(''),3000) }}>Continue with Google</button><button className="email-button" onClick={() => { setShowLogin(false); setNotice('Email sign-in is coming in the next setup step.'); setTimeout(() => setNotice(''),3000) }}>Continue with email</button><small className="fine-print">No account is created in this preview.</small></div></div>}
  </div>
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>)
