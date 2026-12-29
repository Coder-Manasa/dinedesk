import { CalendarCheck2, Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import { useStore } from '../context/StoreContext';
import type { SeatingZone } from '../types';

const DATES = [
  { label: 'Today', date: 'Dec 28', full: 'Tonight, Dec 28' },
  { label: 'Tue', date: 'Dec 29', full: 'Tue, Dec 29' },
  { label: 'Wed', date: 'Dec 30', full: 'Wed, Dec 30' },
  { label: 'Thu', date: 'Dec 31', full: 'Thu, Dec 31' },
];

const ZONES: { zone: SeatingZone; title: string; subtitle: string; availability: string }[] = [
  {
    zone: 'Courtyard',
    title: 'Courtyard',
    subtitle: 'Open-air lantern seating · Table 12',
    availability: '4 left',
  },
  {
    zone: 'Main Dining',
    title: 'Main Dining Room',
    subtitle: 'Warm timber booths near the spice bar',
    availability: '6 left',
  },
  {
    zone: 'Tandoor Counter',
    title: 'Tandoor Counter',
    subtitle: 'Front-row view of the clay tandoor',
    availability: '2 left',
  },
];

const TIME_SLOTS = ['6:00 PM', '6:30 PM', '7:00 PM', '7:30 PM', '8:15 PM', '9:00 PM'];

export function ReservationsView() {
  const { addReservation, setRoute, showToast } = useStore();

  const [guests, setGuests] = useState(4);
  const [selectedDate, setSelectedDate] = useState('Tonight, Dec 28');
  const [selectedZone, setSelectedZone] = useState<SeatingZone>('Courtyard');
  const [selectedTime, setSelectedTime] = useState('7:30 PM');
  const [guestName, setGuestName] = useState('Ananya Sharma');
  const [guestPhone, setGuestPhone] = useState('+91 98201 44510');
  const [guestNote, setGuestNote] = useState('Anniversary dinner · Courtyard seating preferred');
  const [confirmation, setConfirmation] = useState<string | null>(null);

  const handleConfirm = () => {
    const cleanName = guestName.trim() || 'Guest Party';
    addReservation({
      guestName: cleanName,
      phone: guestPhone.trim(),
      partySize: guests,
      date: selectedDate,
      time: selectedTime,
      zone: selectedZone,
      note: guestNote.trim(),
    });
    const msg = `${selectedZone} table reserved for ${guests} guests (${selectedDate} at ${selectedTime}).`;
    setConfirmation(msg);
    showToast('Reservation added to Floor Plan arrivals.');
  };

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-headline text-3xl font-semibold text-light-on-surface text-balance">
            Reserve a Table
          </h1>
          <span className="rounded-full bg-light-secondary-container text-light-on-secondary-container px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0">
            Open Tonight
          </span>
        </div>
        <p className="text-sm text-light-on-surface-variant">
          Instant confirmation with your preferred seating zone.
        </p>
      </div>

      {/* Party Size */}
      <section
        aria-label="Party size"
        className="rounded-[20px] bg-light-surface-container-lowest p-4 shadow-sm border border-light-outline-variant/40 flex items-center justify-between gap-4"
      >
        <div className="flex flex-col">
          <span className="text-base font-semibold text-light-on-surface">Party Size</span>
          <span className="text-sm text-light-on-surface-variant">Adults &amp; children</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Decrease guests"
            onClick={() => setGuests((g) => Math.max(1, g - 1))}
            className="w-9 h-9 rounded-full bg-light-surface-container text-light-on-surface flex items-center justify-center hover:bg-light-surface-container-high transition-colors"
          >
            <Minus className="w-4 h-4" />
          </button>
          <span className="w-20 text-center font-mono text-base font-semibold text-light-on-surface tabular-nums">
            {guests} {guests === 1 ? 'guest' : 'guests'}
          </span>
          <button
            type="button"
            aria-label="Increase guests"
            onClick={() => setGuests((g) => Math.min(10, g + 1))}
            className="w-9 h-9 rounded-full bg-light-surface-container text-light-on-surface flex items-center justify-center hover:bg-light-surface-container-high transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Date Selector */}
      <section aria-label="Select date" className="flex flex-col gap-2.5">
        <h2 className="text-base font-semibold text-light-on-surface">Date</h2>
        <div className="grid grid-cols-4 gap-2">
          {DATES.map((d) => {
            const active = selectedDate === d.full;
            return (
              <button
                key={d.full}
                type="button"
                onClick={() => setSelectedDate(d.full)}
                className={`rounded-2xl py-2.5 px-2 flex flex-col items-center gap-0.5 transition-colors ${
                  active
                    ? 'bg-light-primary text-light-on-primary shadow-sm'
                    : 'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant/60 hover:bg-light-surface-container'
                }`}
              >
                <span className="text-xs font-semibold">{d.label}</span>
                <span className="font-mono text-xs tabular-nums">{d.date}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Seating Zone */}
      <section aria-label="Seating zone" className="flex flex-col gap-2.5">
        <h2 className="text-base font-semibold text-light-on-surface">Seating Zone</h2>
        <div className="flex flex-col gap-2.5">
          {ZONES.map((z) => {
            const active = selectedZone === z.zone;
            return (
              <button
                key={z.zone}
                type="button"
                onClick={() => setSelectedZone(z.zone)}
                className={`w-full text-left rounded-[20px] bg-light-surface-container-lowest p-4 shadow-sm flex items-center justify-between gap-3 transition-colors ${
                  active
                    ? 'border-2 border-light-primary'
                    : 'border border-light-outline-variant/40 hover:bg-light-surface-container-low'
                }`}
              >
                <div className="flex flex-col gap-0.5">
                  <span className="text-base font-semibold text-light-on-surface">{z.title}</span>
                  <span className="text-sm text-light-on-surface-variant">{z.subtitle}</span>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold shrink-0 tabular-nums ${
                    active
                      ? 'bg-light-secondary-container text-light-on-secondary-container'
                      : 'bg-light-surface-container text-light-on-surface'
                  }`}
                >
                  {z.availability}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Available Times */}
      <section aria-label="Available times" className="flex flex-col gap-2.5">
        <h2 className="text-base font-semibold text-light-on-surface">Available Times</h2>
        <div className="grid grid-cols-3 gap-2">
          {TIME_SLOTS.map((slot) => {
            const active = selectedTime === slot;
            return (
              <button
                key={slot}
                type="button"
                onClick={() => setSelectedTime(slot)}
                className={`rounded-full py-2 font-mono text-xs font-semibold transition-colors tabular-nums ${
                  active
                    ? 'bg-light-primary text-light-on-primary shadow-sm'
                    : 'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                }`}
              >
                {slot}
              </button>
            );
          })}
        </div>
      </section>

      {/* Guest Details */}
      <section
        aria-label="Guest details"
        className="rounded-[20px] bg-light-surface-container-lowest p-5 shadow-sm border border-light-outline-variant/40 flex flex-col gap-4"
      >
        <h2 className="text-base font-semibold text-light-on-surface">Guest Details</h2>
        <div className="flex flex-col gap-1">
          <label htmlFor="guest-name" className="text-xs font-semibold text-light-on-surface-variant">
            Full name
          </label>
          <input
            id="guest-name"
            type="text"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            className="w-full rounded-xl bg-light-surface-container-low border border-light-outline-variant/60 px-3 py-2 text-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="guest-phone" className="text-xs font-semibold text-light-on-surface-variant">
            Mobile number
          </label>
          <input
            id="guest-phone"
            type="tel"
            value={guestPhone}
            onChange={(e) => setGuestPhone(e.target.value)}
            className="w-full rounded-xl bg-light-surface-container-low border border-light-outline-variant/60 px-3 py-2 font-mono text-sm text-light-on-surface tabular-nums focus:outline-none focus:ring-2 focus:ring-light-primary"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="guest-note" className="text-xs font-semibold text-light-on-surface-variant">
            Occasion or dietary note
          </label>
          <input
            id="guest-note"
            type="text"
            value={guestNote}
            onChange={(e) => setGuestNote(e.target.value)}
            className="w-full rounded-xl bg-light-surface-container-low border border-light-outline-variant/60 px-3 py-2 text-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary"
          />
        </div>
      </section>

      {/* Confirm */}
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={handleConfirm}
          className="w-full inline-flex items-center justify-center rounded-full bg-light-primary text-light-on-primary px-6 py-3.5 text-sm font-semibold shadow-sm hover:bg-light-primary-container transition-colors tabular-nums"
        >
          Confirm Table · {selectedTime}
        </button>

        {confirmation && (
          <div className="rounded-[20px] bg-light-secondary-container text-light-on-secondary-container p-4 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <CalendarCheck2 className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold">{confirmation}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRoute('floor')}
                className="rounded-full bg-light-primary text-light-on-primary px-3 py-1 text-xs font-semibold"
              >
                View on Floor Plan
              </button>
              <button
                type="button"
                onClick={() => setRoute('menu')}
                className="rounded-full bg-light-surface-container-lowest text-light-on-surface px-3 py-1 text-xs font-semibold"
              >
                Browse Menu
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
