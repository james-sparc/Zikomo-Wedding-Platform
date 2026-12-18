'use client'

import { useState } from 'react'
import {
  ArrowDown, ArrowUp, ArrowUpRight, Bell, CalendarDays, Check, CheckCircle2,
  ChevronDown, ChevronRight, CircleHelp, Clock3, Gift, Heart, LayoutDashboard,
  MapPin, Menu, Monitor, MoreHorizontal, Music2, Pause, Play, Plus, QrCode, Search,
  Settings2, Share2, SkipForward, Users, X,
} from 'lucide-react'

const initialQueue = [
  { name: 'The Okafor Family', people: 'Group · 4 people', song: 'Essence — Wizkid ft. Tems', time: '6:42 PM', status: 'Ready', initials: 'OF', color: 'sage' },
  { name: 'Amara & Kofi Mensah', people: 'Couple · 2 people', song: 'Love Nwantiti — CKay', time: '6:48 PM', status: 'Song review', initials: 'AM', color: 'rose' },
  { name: 'Auntie Grace', people: 'Individual', song: 'Unavailable', time: '6:55 PM', status: 'Ready', initials: 'AG', color: 'gold' },
]

const guests = [
  { name: 'Adaeze Okafor', detail: 'The Okafor family', table: 'Table 04', status: 'Arrived', initials: 'AO', tone: 'sage' },
  { name: 'Kwame Mensah', detail: 'Bride’s family', table: 'Table 02', status: 'Arrived', initials: 'KM', tone: 'gold' },
  { name: 'Nana Boateng', detail: 'Groom’s family', table: 'Table 08', status: 'Expected', initials: 'NB', tone: 'rose' },
]

const navItems = [
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'Procession', icon: Gift, badge: '12' },
  { label: 'Guest list', icon: Users },
  { label: 'Programme', icon: CalendarDays },
]

export function WeddingDashboard() {
  const [activePage, setActivePage] = useState('Overview')
  const [queue, setQueue] = useState(initialQueue)
  const [isLive, setIsLive] = useState(true)
  const [showWalkIn, setShowWalkIn] = useState(false)
  const [showDisplay, setShowDisplay] = useState(false)
  const [walkInName, setWalkInName] = useState('')
  const [notice, setNotice] = useState('')
  const [mobileMenu, setMobileMenu] = useState(false)

  function moveItem(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= queue.length) return
    setQueue((items) => {
      const next = [...items]
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  function notify(message: string) {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 2600)
  }

  function skipCurrent() {
    if (!queue.length) return
    const skippedName = queue[0].name
    setQueue((items) => [...items.slice(1), items[0]])
    notify(`${skippedName} skipped for now`)
  }

  function approveSong(index: number) {
    setQueue((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, status: 'Ready' } : item))
    notify(`${queue[index].name}’s song approved`)
  }

  function addWalkIn() {
    const name = walkInName.trim()
    if (!name) return
    setQueue((items) => [...items, { name, people: 'Walk-in · 1 person', song: 'Song to be confirmed', time: '6:58 PM', status: 'Walk-in', initials: name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase(), color: 'sage' }])
    setWalkInName('')
    setShowWalkIn(false)
    notify(`${name} added to the procession`)
  }

  return (
    <main className="app-shell">
      <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
        <a className="brand" href="#overview" aria-label="Gather home">
          <span className="brand-mark"><Heart size={18} strokeWidth={1.7} /></span>
          <span className="brand-name">gather<span>.</span></span>
        </a>
        <button className="wedding-switcher" onClick={() => notify('You’re viewing the Okafor–Mensah wedding')}>
          <span className="switcher-avatar">O<span>&</span>M</span>
          <span className="switcher-copy"><strong>Okafor–Mensah</strong><small>Wedding workspace</small></span>
          <ChevronDown size={15} />
        </button>
        <div className="side-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {navItems.map(({ label, icon: Icon, badge }) => (
            <button key={label} className={`nav-link ${activePage === label ? 'active' : ''}`} onClick={() => { setActivePage(label); setMobileMenu(false) }}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>{badge && <span className="nav-badge">{queue.length + 9}</span>}
            </button>
          ))}
        </nav>
        <div className="side-label tools-label">TOOLS</div>
        <button className="nav-link" onClick={() => notify('Guest invitation link copied')}><QrCode size={18} strokeWidth={1.8} /><span>Invitation & QR</span></button>
        <button className="nav-link" onClick={() => notify('Settings are coming soon')}><Settings2 size={18} strokeWidth={1.8} /><span>Settings</span></button>
        <div className="sidebar-bottom">
          <div className="help-card"><span className="help-icon"><CircleHelp size={17} /></span><div><strong>Need a hand?</strong><p>We’re here for you.</p></div><ChevronRight size={15} /></div>
          <button className="profile-button" onClick={() => notify('Account menu opened')}>
            <span className="profile-avatar">JS</span><span className="profile-copy"><strong>James Simbi</strong><small>Wedding organizer</small></span><MoreHorizontal size={19} />
          </button>
        </div>
      </aside>

      {mobileMenu && <button className="mobile-scrim" aria-label="Close menu" onClick={() => setMobileMenu(false)} />}

      <section className="main-panel">
        <header className="topbar">
          <button className="mobile-menu-button" aria-label="Open navigation" onClick={() => setMobileMenu(true)}><Menu size={21} /></button>
          <div className="breadcrumb"><span>My weddings</span><ChevronRight size={14} /><strong>Okafor–Mensah</strong></div>
          <div className="topbar-actions">
            <a className="guest-preview-button" href="/guest" aria-label="Open guest registration preview"><Users size={16} /><span>Guest view</span></a>
            <span className="event-status"><i /> Event day</span>
            <button className="icon-button notification-button" aria-label="Notifications" onClick={() => notify('You’re all caught up')}><Bell size={18} /><i /></button>
            <button className="share-button" onClick={() => notify('Invitation link copied')}><Share2 size={16} /><span>Share invite</span></button>
          </div>
        </header>

        <div className="page-content">
          <div className="page-heading">
            <div><p className="eyebrow">SATURDAY, 24 OCTOBER 2026 <span>·</span> ACCRA, GHANA</p><h1>{activePage === 'Overview' ? 'Your day, beautifully in sync.' : activePage}</h1><p className="heading-subtitle">A little overview of everything happening today.</p></div>
            <button className="outline-button date-button" onClick={() => notify('Event date: 24 October 2026')}><CalendarDays size={16} /> <span>Event details</span><ArrowUpRight size={15} /></button>
          </div>

          <section className="hero-card" aria-label="Wedding celebration">
            <div className="hero-overlay" />
            <div className="hero-content"><div className="live-pill"><span /> TODAY IS THE DAY</div><h2>Two hearts.<br />One beautiful beginning.</h2><p>Akosua & James — we’re so glad you’re here.</p><div className="hero-meta"><span><Clock3 size={15} /> Ceremony at 4:00 PM</span><span><MapPin size={15} /> Labadi Beach Hotel</span></div></div>
            <div className="hero-date"><span>OCT</span><strong>24</strong><span>2026</span></div>
          </section>

          <section className="stats-grid" aria-label="Wedding overview">
            <article className="stat-card"><div className="stat-top"><span className="stat-icon green"><Users size={17} /></span><span className="stat-trend">+8 today</span></div><strong className="stat-value">186<span className="stat-total"> / 240</span></strong><span className="stat-label">Guests checked in</span><div className="progress-track"><span style={{ width: '77%' }} /></div></article>
            <article className="stat-card"><div className="stat-top"><span className="stat-icon peach"><Gift size={17} /></span><span className="stat-trend neutral">Registration open</span></div><strong className="stat-value">12<span className="stat-total"> / 30</span></strong><span className="stat-label">Procession registrations</span><div className="progress-track peach-track"><span style={{ width: '40%' }} /></div></article>
            <article className="stat-card"><div className="stat-top"><span className="stat-icon gold"><CalendarDays size={17} /></span><span className="stat-trend neutral">Coming up</span></div><strong className="stat-value">6<span className="stat-total"> items</span></strong><span className="stat-label">On today’s programme</span><span className="next-event"><span className="next-dot" /> First dance <b>7:15 PM</b></span></article>
          </section>

          <div className="dashboard-grid">
            <section className="surface queue-card">
              <div className="section-heading"><div><div className="title-with-live"><h2>Gift procession</h2><span className={`live-status ${isLive ? '' : 'paused'}`}><i /> {isLive ? 'LIVE' : 'PAUSED'}</span></div><p>The order of celebration, as it happens.</p></div><button className="icon-button subtle-menu" aria-label="More procession options" onClick={() => notify('Procession options')}><MoreHorizontal size={20} /></button></div>
              <div className="queue-toolbar"><span className="queue-count"><span className="queue-pulse" /> NEXT IN LINE <b>{queue.length} groups</b></span><div className="queue-toolbar-actions"><button className="text-button display-button" onClick={() => setShowDisplay(true)}><Monitor size={14} /> Display view</button><button className="text-button" onClick={() => setShowWalkIn(true)}><Plus size={15} /> Add walk-in</button></div></div>
              <div className="queue-list">
                {queue.map((entry, index) => <article key={`${entry.name}-${index}`} className={`queue-row ${index === 0 ? 'queue-current' : ''}`}>
                  <div className="queue-order">{String(index + 1).padStart(2, '0')}</div>
                  <div className={`person-avatar ${entry.color}`}>{entry.initials}</div>
                  <div className="queue-person"><div className="person-line"><strong>{entry.name}</strong>{index === 0 && <span className="up-next">UP NEXT</span>}</div><span>{entry.people}</span><div className="song-line"><Music2 size={13} /><span>{entry.song}</span></div></div>
                  <div className="queue-time"><span>{entry.time}</span>{entry.status === 'Song review' ? <button className="song-approval" onClick={() => approveSong(index)} aria-label={`Approve song for ${entry.name}`}><i />Approve song</button> : <small>{entry.status}</small>}</div>
                  <div className="reorder-actions"><button onClick={() => moveItem(index, -1)} disabled={index === 0} aria-label={`Move ${entry.name} up`}><ArrowUp size={14} /></button><button onClick={() => moveItem(index, 1)} disabled={index === queue.length - 1} aria-label={`Move ${entry.name} down`}><ArrowDown size={14} /></button></div>
                </article>)}
              </div>
              <div className="queue-footer"><button className="view-all" onClick={() => setActivePage('Procession')}>View full queue <ArrowUpRight size={15} /></button><div className="queue-controls"><button className="control-button skip-control" onClick={skipCurrent} disabled={!queue.length}><SkipForward size={14} /> Skip</button><button className="control-button" onClick={() => { setIsLive(!isLive); notify(isLive ? 'Procession paused' : 'Procession resumed') }}>{isLive ? <Pause size={14} /> : <Play size={14} />}{isLive ? 'Pause' : 'Resume'}</button><button className="primary-button" onClick={() => { if (queue.length) { const finished = queue[0].name; setQueue((items) => items.slice(1)); notify(`${finished} marked as done`) } }} disabled={!queue.length}>{queue.length ? <><Check size={15} /> Mark done</> : 'Queue complete'}</button></div></div>
            </section>

            <section className="surface guests-card">
              <div className="section-heading"><div><h2>Guest arrivals</h2><p>There’s a little more love in the room.</p></div><button className="icon-button subtle-menu" aria-label="Guest list options" onClick={() => notify('Guest list options')}><MoreHorizontal size={20} /></button></div>
              <div className="arrival-summary"><div className="arrival-number">186</div><div className="arrival-copy"><strong>of 240 guests are here</strong><span>Looking lovely so far</span></div><div className="arrival-icon"><CheckCircle2 size={19} /></div></div>
              <div className="guest-list-head"><span>RECENT ARRIVALS</span><button aria-label="Search guests" onClick={() => notify('Guest search opened')}><Search size={15} /></button></div>
              <div className="guest-list">{guests.map((guest) => <div className="guest-row" key={guest.name}><div className={`person-avatar small ${guest.tone}`}>{guest.initials}</div><div className="guest-info"><strong>{guest.name}</strong><span>{guest.detail}</span></div><span className="guest-table">{guest.table}</span><span className={`attendance ${guest.status === 'Arrived' ? 'arrived' : ''}`}>{guest.status === 'Arrived' && <Check size={11} />}{guest.status}</span></div>)}</div>
              <button className="view-all guest-view-all" onClick={() => setActivePage('Guest list')}>Open guest list <ArrowUpRight size={15} /></button>
            </section>
          </div>

          <section className="programme-strip"><div className="programme-icon"><CalendarDays size={19} /></div><div className="programme-copy"><span>COMING UP NEXT <i /></span><strong>Grand entrance</strong><small>Followed by opening prayer &nbsp;·&nbsp; 6:15 PM</small></div><div className="programme-time">6:00 <small>PM</small></div><button aria-label="Open programme" onClick={() => setActivePage('Programme')}><ChevronRight size={18} /></button></section>
          <footer className="page-footer"><span>Made for moments that matter.</span><span>All times shown in GMT <span className="footer-dot">·</span> Accra</span></footer>
        </div>
      </section>

      <nav className="mobile-tabbar" aria-label="Mobile navigation">{navItems.slice(0, 4).map(({ label, icon: Icon }) => <button key={label} className={activePage === label ? 'selected' : ''} onClick={() => setActivePage(label)}><Icon size={19} /><span>{label === 'Guest list' ? 'Guests' : label === 'Programme' ? 'Program' : label === 'Procession' ? 'Queue' : 'Home'}</span></button>)}</nav>

      {showDisplay && <div className="display-overlay" role="dialog" aria-modal="true" aria-label="Procession display"><button className="display-close" onClick={() => setShowDisplay(false)} aria-label="Close display view"><X size={20} /></button><span className="display-kicker"><span className="queue-pulse" /> LIVE PROCESSION</span><p className="display-overline">AKOSUA & JAMES</p><h2>{queue[0]?.name ?? 'The procession is complete'}</h2><p className="display-subtitle">{queue[0]?.people ?? 'Thank you for celebrating with us'}</p>{queue[0]?.song && <div className="display-song"><Music2 size={18} /> {queue[0].song}</div>}<span className="display-location">LABADI BEACH HOTEL <i /> ACCRA, GHANA</span></div>}
      {showWalkIn && <div className="modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setShowWalkIn(false) }}><div className="walkin-modal" role="dialog" aria-modal="true" aria-labelledby="walkin-title"><button className="modal-close" aria-label="Close" onClick={() => setShowWalkIn(false)}><X size={18} /></button><span className="modal-icon"><Gift size={20} /></span><p className="eyebrow">A LITTLE ROOM FOR SPONTANEITY</p><h2 id="walkin-title">Add a walk-in</h2><p className="modal-description">Add someone to the end of the procession queue.</p><label htmlFor="walkin-name">Guest or group name</label><input id="walkin-name" autoFocus value={walkInName} onChange={(event) => setWalkInName(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') addWalkIn() }} placeholder="e.g. The Mensah family" /><div className="modal-actions"><button className="control-button" onClick={() => setShowWalkIn(false)}>Cancel</button><button className="primary-button" onClick={addWalkIn} disabled={!walkInName.trim()}><Plus size={15} /> Add to queue</button></div></div></div>}
      {notice && <div className="toast" role="status"><CheckCircle2 size={17} />{notice}</div>}
    </main>
  )
}
