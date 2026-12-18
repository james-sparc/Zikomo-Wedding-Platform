'use client'

import { useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, Check, CheckCircle2, Clock3, Gift, MapPin, Music2, Users } from 'lucide-react'

const timeSlots = [
  { time: '5:30 PM', remaining: 4 },
  { time: '5:45 PM', remaining: 6 },
  { time: '6:00 PM', remaining: 3 },
  { time: '6:15 PM', remaining: 5 },
]

export function GuestRegistration() {
  const [guestName, setGuestName] = useState('')
  const [guestType, setGuestType] = useState<'Individual' | 'Group'>('Individual')
  const [peopleCount, setPeopleCount] = useState('2')
  const [selectedSlot, setSelectedSlot] = useState('5:45 PM')
  const [songTitle, setSongTitle] = useState('')
  const [songLink, setSongLink] = useState('')
  const [note, setNote] = useState('')
  const [consent, setConsent] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [registrationCode, setRegistrationCode] = useState('')

  const hasSongSuggestion = songTitle.trim().length > 2
  const duplicateSong = hasSongSuggestion && /essence|love nwantiti/i.test(songTitle)

  function submitRegistration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setRegistrationCode(`GP-${Math.floor(1000 + Math.random() * 9000)}`)
    setSubmitted(true)
  }

  function editRegistration() {
    setSubmitted(false)
  }

  function cancelRegistration() {
    setSubmitted(false)
    setGuestName('')
    setSongTitle('')
    setSongLink('')
    setNote('')
    setConsent(false)
    setRegistrationCode('')
  }

  return (
    <main className="guest-page">
      <header className="guest-nav">
        <a className="guest-brand" href="/" aria-label="Gather home"><span className="guest-brand-mark"><Gift size={17} /></span><span>gather<span>.</span></span></a>
        <span className="guest-nav-caption">A day made of moments</span>
        <a className="organizer-link" href="/">Organizer view <ArrowRight size={15} /></a>
      </header>

      <div className="guest-layout">
        <section className="guest-event-visual" aria-label="Akosua and James wedding">
          <div className="guest-photo-wash" />
          <div className="guest-visual-copy">
            <span className="guest-date-pill"><CalendarDays size={13} /> SATURDAY, 24 OCTOBER 2026</span>
            <p className="guest-script">Akosua & James</p>
            <h1>A little love,<br />a little celebration.</h1>
            <p className="guest-visual-subtitle">We can&apos;t wait to celebrate with you.</p>
            <div className="guest-venue"><MapPin size={15} /><span>Labadi Beach Hotel<br /><small>Accra, Ghana · Ceremony at 4:00 PM</small></span></div>
          </div>
          <div className="guest-visual-footer"><span>24</span><div><strong>OCTOBER 2026</strong><small>ACCRA, GHANA</small></div></div>
        </section>

        <section className="guest-form-panel" aria-labelledby="guest-form-title">
          {submitted ? (
            <div className="registration-success" role="status">
              <div className="success-mark"><CheckCircle2 size={28} /></div>
              <span className="form-overline">YOU&apos;RE ON THE LIST</span>
              <h2 id="guest-form-title">See you at the front, {guestName.split(' ')[0]}.</h2>
              <p>Your place is saved. We&apos;ll let you know when you&apos;re next up.</p>
              <div className="registration-receipt">
                <div><span>REGISTRATION CODE</span><strong>{registrationCode}</strong></div>
                <div><span>YOUR PREFERRED SLOT</span><strong>{selectedSlot}</strong></div>
                <div><span>PROCESSION ENTRY</span><strong>{guestType === 'Group' ? `${peopleCount} people` : 'Individual'}</strong></div>
                {songTitle && <div><span>SONG FOR THE MC</span><strong>{songTitle}</strong></div>}
              </div>
              <div className="success-note"><Check size={15} /> Preview only — no live registration is sent</div>
              <div className="success-actions"><button className="guest-secondary-button" onClick={editRegistration}>Edit details</button><button className="cancel-registration-button" onClick={cancelRegistration}>Cancel spot</button></div>
              <p className="receipt-helper">Your registration is visible to the couple, MC and assigned protocol team.</p>
            </div>
          ) : (
            <>
              <div className="guest-form-intro">
                <div className="form-overline-row"><span className="form-overline">THE GIFT PROCESSION</span><span className="registration-open"><i /> REGISTRATION OPEN</span></div>
                <h2 id="guest-form-title">Join the celebration</h2>
                <p>Save your place in the procession. No account needed.</p>
              </div>

              <section className="public-programme" aria-labelledby="public-programme-title">
                <div className="public-programme-heading"><span id="public-programme-title">PUBLIC PROGRAMME</span><span>ACCRA · GMT</span></div>
                <div className="public-programme-items"><div><strong>4:00 PM</strong><span>Wedding ceremony</span></div><div><strong>5:30 PM</strong><span>Gift procession</span></div><div><strong>7:00 PM</strong><span>Reception</span></div></div>
              </section>

              <div className="registration-progress" aria-label="Registration steps"><span className="progress-step active"><i>1</i> Your details</span><span className="progress-line" /><span className="progress-step"><i>2</i> Your moment</span></div>

              <form className="guest-form" onSubmit={submitRegistration}>
                <fieldset className="guest-fieldset">
                  <legend>Who&apos;s joining?</legend>
                  <div className="guest-type-options" role="group" aria-label="Registration type">
                    <button type="button" className={guestType === 'Individual' ? 'type-option selected' : 'type-option'} aria-pressed={guestType === 'Individual'} onClick={() => setGuestType('Individual')}><span className="type-icon"><Users size={17} /></span><span><strong>Just me</strong><small>Individual guest</small></span>{guestType === 'Individual' && <CheckCircle2 className="type-check" size={17} />}</button>
                    <button type="button" className={guestType === 'Group' ? 'type-option selected' : 'type-option'} aria-pressed={guestType === 'Group'} onClick={() => setGuestType('Group')}><span className="type-icon"><Users size={17} /></span><span><strong>We&apos;re a group</strong><small>Family or friends</small></span>{guestType === 'Group' && <CheckCircle2 className="type-check" size={17} />}</button>
                  </div>
                </fieldset>

                <div className="guest-field">
                  <label htmlFor="guest-name">{guestType === 'Group' ? 'Group or family name' : 'Your name'} <span>Required</span></label>
                  <input id="guest-name" autoComplete="name" maxLength={80} required value={guestName} onChange={(event) => setGuestName(event.target.value)} placeholder={guestType === 'Group' ? 'e.g. The Okafor Family' : 'e.g. Adaeze Okafor'} />
                </div>
                {guestType === 'Group' && <div className="guest-field group-size-field"><label htmlFor="guest-count">Number of people</label><div className="number-stepper"><button type="button" aria-label="Remove one person" onClick={() => setPeopleCount(String(Math.max(2, Number(peopleCount) - 1)))}>−</button><input id="guest-count" type="number" min="2" max="20" value={peopleCount} onChange={(event) => setPeopleCount(event.target.value)} /><button type="button" aria-label="Add one person" onClick={() => setPeopleCount(String(Math.min(20, Number(peopleCount) + 1)))}>+</button></div></div>}

                <fieldset className="guest-fieldset slot-fieldset">
                  <legend>Choose a preferred time <span>Local time · GMT</span></legend>
                  <div className="slot-grid">
                    {timeSlots.map(({ time, remaining }) => <button key={time} type="button" className={selectedSlot === time ? 'slot-option selected' : 'slot-option'} aria-pressed={selectedSlot === time} onClick={() => setSelectedSlot(time)}><strong><Clock3 size={14} />{time}</strong><small>{remaining} places left</small></button>)}
                  </div>
                </fieldset>

                <div className="guest-field song-field">
                  <label htmlFor="song-title">Your song <span>Optional</span></label>
                  <div className="song-input-wrap"><Music2 size={16} /><input id="song-title" maxLength={120} value={songTitle} onChange={(event) => setSongTitle(event.target.value)} placeholder="Song title and artist" /></div>
                  {duplicateSong && <p className="song-hint">A similar song is already in the lineup. Your MC can help you choose another.</p>}
                  <label className="sr-only" htmlFor="song-link">Song link (optional)</label><input className="song-link-input" id="song-link" type="url" maxLength={300} value={songLink} onChange={(event) => setSongLink(event.target.value)} placeholder="Add a YouTube or Spotify link (optional)" />
                </div>

                <div className="guest-field"><label htmlFor="guest-note">A note for the MC <span>Optional</span></label><textarea id="guest-note" maxLength={240} rows={2} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Anything that will help us welcome you" /></div>

                <label className="consent-control"><input type="checkbox" required checked={consent} onChange={(event) => setConsent(event.target.checked)} /><span>I agree that my name and procession details can be shared with the couple and their wedding team.</span></label>
                <button className="submit-registration" type="submit" disabled={!consent}><span>Reserve my place</span><ArrowRight size={17} /></button>
                <p className="form-footnote"><CheckCircle2 size={14} /> Your information is only visible to the wedding team.</p>
              </form>
            </>
          )}
        </section>
      </div>

      <footer className="guest-footer"><span>Made for moments that matter.</span><a href="/">Back to organizer dashboard <ArrowLeft size={13} /></a></footer>
    </main>
  )
}
