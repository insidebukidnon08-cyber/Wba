import React, { useMemo, useState } from 'react';
import { CalendarDays, MapPin, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useUiFeedback } from '../components/Toast';
import type { CalendarEvent } from '../types/sdms';

export function SchoolCalendarModule() {
  const { userProfile, hasRole } = useAuth();
  const { calendarEvents, addCalendarEvent, deleteCalendarEvent } = useData();
  const { notify, confirmAction } = useUiFeedback();

  const canManage = hasRole('admin', 'school_head', 'registrar', 'teacher');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [monthView, setMonthView] = useState(() => new Date().toISOString().slice(0, 7));

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CalendarEvent['category']>('School Event');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const filteredEvents = useMemo(() => {
    return calendarEvents
      .filter((e) => (categoryFilter === 'All' ? true : e.category === categoryFilter))
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [calendarEvents, categoryFilter]);

  const calendarDays = useMemo(() => {
    const [y, m] = monthView.split('-').map(Number);
    const firstDay = new Date(y, m - 1, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(y, m, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < startWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [monthView]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile || !title.trim()) return;
    setSaving(true);
    try {
      await addCalendarEvent({
        title: title.trim(),
        category,
        startDate,
        endDate: endDate || startDate,
        location: location.trim(),
        description: description.trim(),
        createdBy: userProfile.email,
      });
      setTitle('');
      setLocation('');
      setDescription('');
      notify('Calendar event added.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save event.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (ev: CalendarEvent) => {
    const ok = await confirmAction({
      title: 'Delete Calendar Event',
      message: `Remove "${ev.title}" scheduled on ${ev.startDate}?`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    await deleteCalendarEvent(ev.id);
    notify('Event deleted.', 'info');
  };

  return (
    <div className="space-y-6">
      {canManage && (
        <form onSubmit={(e) => void handleAdd(e)} className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-[#064e3b]" />
            Schedule Event, Examination, Holiday, or Announcement
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Event or announcement title *"
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 lg:col-span-2 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as CalendarEvent['category'])}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
            >
              <option value="School Event">School Event</option>
              <option value="Examination">Examination</option>
              <option value="Holiday">Holiday</option>
              <option value="Announcement">Announcement</option>
            </select>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
            />
            <input
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
            />
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Venue / Location"
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
            />
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Details or instructions..."
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 lg:col-span-3 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
            />
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#5b46f6] hover:bg-[#4a37d8] text-white font-semibold disabled:opacity-50 transition-colors"
            >
              <Plus className="w-4 h-4" />
              {saving ? 'Adding...' : 'Add to Calendar'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Month Grid */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900">Monthly Schedule</h3>
            <input
              type="month"
              value={monthView}
              onChange={(e) => setMonthView(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-900 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
            />
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-slate-500">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="bg-slate-50 border border-slate-100 py-1.5 rounded-lg">{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((day, idx) => {
              if (!day) return <div key={`empty_${idx}`} className="h-20 rounded-xl bg-slate-50 border border-slate-100" />;
              const dateIso = `${monthView}-${String(day).padStart(2, '0')}`;
              const dayEvents = filteredEvents.filter(
                (ev) => dateIso >= ev.startDate && dateIso <= ev.endDate,
              );
              return (
                <div
                  key={dateIso}
                  className="h-20 rounded-xl bg-white border border-slate-200 p-1.5 flex flex-col justify-between overflow-hidden"
                >
                  <span className="text-[11px] font-mono font-semibold text-slate-700 tabular-nums">{day}</span>
                  <div className="space-y-0.5 overflow-hidden">
                    {dayEvents.slice(0, 2).map((ev) => (
                      <div
                        key={ev.id}
                        title={ev.title}
                        className={`text-[10px] truncate px-1.5 py-0.5 rounded font-medium border ${
                          ev.category === 'Examination'
                            ? 'bg-rose-50 border-rose-200 text-rose-700'
                            : ev.category === 'Holiday'
                              ? 'bg-amber-50 border-amber-200 text-amber-700'
                              : ev.category === 'Announcement'
                                ? 'bg-violet-50 border-violet-200 text-[#5b46f6]'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        }`}
                      >
                        {ev.title}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Agenda List */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">Agenda &amp; Announcements</h3>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
            >
              <option value="All">All Categories</option>
              <option value="School Event">School Event</option>
              <option value="Examination">Examination</option>
              <option value="Holiday">Holiday</option>
              <option value="Announcement">Announcement</option>
            </select>
          </div>

          <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
            {filteredEvents.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500">No events scheduled.</p>
            ) : (
              filteredEvents.map((ev) => (
                <div key={ev.id} className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-semibold text-[#5b46f6]">
                      {ev.category} · <span className="font-mono text-slate-500">{ev.startDate}</span>
                    </p>
                    <p className="text-sm font-bold text-slate-900">{ev.title}</p>
                    {ev.description && <p className="text-xs text-slate-600">{ev.description}</p>}
                    {ev.location && (
                      <p className="text-xs text-slate-500 inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {ev.location}
                      </p>
                    )}
                  </div>
                  {hasRole('admin', 'school_head', 'registrar') && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(ev)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
