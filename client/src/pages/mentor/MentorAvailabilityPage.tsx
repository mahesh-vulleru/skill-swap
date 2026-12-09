import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  List,
  LayoutGrid,
  Save,
  Ban,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { Header } from '../../components/layout/Header';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { SkeletonRow } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';

interface AvailabilitySlot {
  _id?: string;
  dayOfWeek: number; // 0 = Sun .. 6 = Sat
  startTime: string;
  endTime: string;
  recurring: boolean;
}

interface BookedSession {
  _id: string;
  skill: string;
  topic: string;
  date: string;
  time: string;
  durationMinutes?: number;
  status: string;
  learner?: { name?: string };
}

const WEEK_DAYS = [
  { dayOfWeek: 1, label: 'Monday', short: 'Mon' },
  { dayOfWeek: 2, label: 'Tuesday', short: 'Tue' },
  { dayOfWeek: 3, label: 'Wednesday', short: 'Wed' },
  { dayOfWeek: 4, label: 'Thursday', short: 'Thu' },
  { dayOfWeek: 5, label: 'Friday', short: 'Fri' },
  { dayOfWeek: 6, label: 'Saturday', short: 'Sat' },
  { dayOfWeek: 0, label: 'Sunday', short: 'Sun' },
];

const getMondayOfWeek = (ref: Date): Date => {
  const d = new Date(ref);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
};

const toIsoDate = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const MentorAvailabilityPage: React.FC = () => {
  const toast = useToast();

  const [timezone, setTimezone] = useState('UTC');
  const [duration, setDuration] = useState(60);
  const [buffer, setBuffer] = useState(15);
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [unavailableDates, setUnavailableDates] = useState<string[]>([]);
  const [bookedSessions, setBookedSessions] = useState<BookedSession[]>([]);

  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [weekStart, setWeekStart] = useState<Date>(() => getMondayOfWeek(new Date()));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add slot form
  const [newDay, setNewDay] = useState<number>(1);
  const [newStart, setNewStart] = useState('09:00');
  const [newEnd, setNewEnd] = useState('12:00');
  const [newRecurring, setNewRecurring] = useState(true);
  const [newUnavailableDate, setNewUnavailableDate] = useState('');

  const loadAvailability = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/mentor/availability');
      if (res.data?.success && res.data.availability) {
        const av = res.data.availability;
        setTimezone(av.timezone || 'UTC');
        setDuration(Number(av.sessionDurationMinutes) || 60);
        setBuffer(Number(av.bufferMinutes) ?? 15);
        setSlots(Array.isArray(av.slots) ? av.slots : []);
        setUnavailableDates(Array.isArray(av.unavailableDates) ? av.unavailableDates : []);
        setBookedSessions(Array.isArray(res.data.bookedSessions) ? res.data.bookedSessions : []);
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Unable to load availability.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAvailability();
  }, [loadAvailability]);

  const weekDates = useMemo(() => {
    return WEEK_DAYS.map((wd, idx) => {
      const d = new Date(weekStart);
      d.setDate(d.getDate() + idx);
      return {
        ...wd,
        isoDate: toIsoDate(d),
        displayDate: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        isToday: toIsoDate(d) === toIsoDate(new Date()),
      };
    });
  }, [weekStart]);

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (newStart >= newEnd) {
      toast.error('Start time must be earlier than end time.');
      return;
    }
    setSlots((prev) => [
      ...prev,
      { dayOfWeek: newDay, startTime: newStart, endTime: newEnd, recurring: newRecurring },
    ]);
  };

  const handleRemoveSlot = (index: number) => {
    setSlots((prev) => prev.filter((_, i) => i !== index));
  };

  const handleToggleUnavailable = (isoDate: string) => {
    if (!isoDate) return;
    setUnavailableDates((prev) =>
      prev.includes(isoDate) ? prev.filter((d) => d !== isoDate) : [...prev, isoDate]
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await api.put('/mentor/availability', {
        timezone,
        sessionDurationMinutes: duration,
        bufferMinutes: buffer,
        slots,
        unavailableDates,
      });
      if (res.data?.success) {
        toast.success('Availability schedule saved.', 'Saved');
        void loadAvailability();
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to save availability.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF6EF] flex flex-col">
      <Header
        title="Smart Availability Manager"
        subtitle="Configure weekly recurring hours, session duration, breaks, and blocked dates"
      />

      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Breadcrumbs
            items={[
              { label: 'Mentor Hub', href: '/mentor/dashboard' },
              { label: 'Smart Availability' },
            ]}
          />
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={viewMode === 'calendar' ? 'primary' : 'outline'}
              leftIcon={<LayoutGrid className="w-3.5 h-3.5" />}
              onClick={() => setViewMode('calendar')}
            >
              Calendar
            </Button>
            <Button
              size="sm"
              variant={viewMode === 'list' ? 'primary' : 'outline'}
              leftIcon={<List className="w-3.5 h-3.5" />}
              onClick={() => setViewMode('list')}
            >
              List
            </Button>
            <Button
              size="sm"
              variant="primary"
              isLoading={saving}
              leftIcon={<Save className="w-3.5 h-3.5" />}
              onClick={handleSave}
            >
              Save Schedule
            </Button>
          </div>
        </div>

        {error && (
          <Card className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between">
            <span className="flex items-center gap-2"><AlertCircle className="w-4 h-4" /> {error}</span>
            <Button size="sm" variant="outline" onClick={() => void loadAvailability()} leftIcon={<RefreshCw className="w-3.5 h-3.5" />}>
              Retry
            </Button>
          </Card>
        )}

        {/* Settings Strip */}
        <Card className="p-5 bg-white grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Input
            label="Timezone (IANA)"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            placeholder="UTC, America/New_York, Asia/Kolkata"
          />
          <Select
            label="Session Duration"
            value={String(duration)}
            onChange={(e) => setDuration(Number(e.target.value))}
            options={[
              { value: '30', label: '30 minutes' },
              { value: '45', label: '45 minutes' },
              { value: '60', label: '60 minutes' },
              { value: '90', label: '90 minutes' },
            ]}
          />
          <Select
            label="Break Between Sessions"
            value={String(buffer)}
            onChange={(e) => setBuffer(Number(e.target.value))}
            options={[
              { value: '0', label: 'No break' },
              { value: '10', label: '10 minutes' },
              { value: '15', label: '15 minutes' },
              { value: '30', label: '30 minutes' },
            ]}
          />
        </Card>

        {/* Add Slot & Block Date */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-5 bg-white">
            <h3 className="text-sm font-bold text-stone-900 mb-3 flex items-center gap-2">
              <Clock className="w-4 h-4 text-orange-600" /> Add Availability Slot
            </h3>
            <form onSubmit={handleAddSlot} className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
              <Select
                label="Day"
                value={String(newDay)}
                onChange={(e) => setNewDay(Number(e.target.value))}
                options={WEEK_DAYS.map((d) => ({ value: String(d.dayOfWeek), label: d.label }))}
              />
              <Input label="Start" type="time" value={newStart} onChange={(e) => setNewStart(e.target.value)} />
              <Input label="End" type="time" value={newEnd} onChange={(e) => setNewEnd(e.target.value)} />
              <Button type="submit" size="sm" variant="primary" leftIcon={<Plus className="w-3.5 h-3.5" />}>
                Add Slot
              </Button>
            </form>
            <label className="mt-3 inline-flex items-center gap-2 text-xs text-stone-600 cursor-pointer">
              <input
                type="checkbox"
                checked={newRecurring}
                onChange={(e) => setNewRecurring(e.target.checked)}
              />
              Recurring weekly schedule
            </label>
          </Card>

          <Card className="p-5 bg-white">
            <h3 className="text-sm font-bold text-stone-900 mb-3 flex items-center gap-2">
              <Ban className="w-4 h-4 text-rose-600" /> Unavailable Dates
            </h3>
            <div className="flex gap-2 items-end">
              <div className="flex-1">
                <Input
                  label="Block Specific Date"
                  type="date"
                  value={newUnavailableDate}
                  onChange={(e) => setNewUnavailableDate(e.target.value)}
                />
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  if (newUnavailableDate) {
                    handleToggleUnavailable(newUnavailableDate);
                    setNewUnavailableDate('');
                  }
                }}
              >
                Block Date
              </Button>
            </div>
            <div className="flex flex-wrap gap-2 mt-3">
              {unavailableDates.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => handleToggleUnavailable(d)}
                  className="px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-100"
                >
                  {d} ×
                </button>
              ))}
            </div>
          </Card>
        </div>

        {/* Weekly Calendar or List View */}
        <Card className="p-6 bg-white">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-orange-600" /> Weekly Schedule (Mon–Sun)
            </h3>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const prev = new Date(weekStart);
                  prev.setDate(prev.getDate() - 7);
                  setWeekStart(prev);
                }}
                leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
              >
                Prev
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setWeekStart(getMondayOfWeek(new Date()))}
              >
                Today
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const next = new Date(weekStart);
                  next.setDate(next.getDate() + 7);
                  setWeekStart(next);
                }}
                rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
              >
                Next
              </Button>
            </div>
          </div>

          {loading ? (
            <div className="space-y-3"><SkeletonRow /><SkeletonRow /></div>
          ) : viewMode === 'calendar' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
              {weekDates.map((wd) => {
                const daySlots = slots
                  .map((s, idx) => ({ ...s, idx }))
                  .filter((s) => s.dayOfWeek === wd.dayOfWeek);
                const isBlocked = unavailableDates.includes(wd.isoDate);
                const dayBooked = bookedSessions.filter((b) => b.date === wd.isoDate);

                return (
                  <div
                    key={wd.isoDate}
                    className={`p-3 rounded-xl border min-h-[160px] flex flex-col gap-2 ${
                      wd.isToday
                        ? 'border-orange-400 bg-orange-50/40'
                        : isBlocked
                          ? 'border-rose-200 bg-rose-50/40'
                          : 'border-stone-200/80 bg-[#FAF6EF]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between border-b border-stone-200/60 pb-1.5">
                      <div>
                        <p className="text-xs font-bold text-stone-900">{wd.short}</p>
                        <p className="text-[10px] text-stone-500">{wd.displayDate}</p>
                      </div>
                      {wd.isToday && <Badge variant="amber" size="sm">Today</Badge>}
                    </div>

                    {isBlocked ? (
                      <p className="text-[11px] font-semibold text-rose-600">Unavailable</p>
                    ) : (
                      <>
                        {daySlots.map((slot) => (
                          <div
                            key={slot.idx}
                            className="p-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 flex items-center justify-between gap-1"
                          >
                            <span className="font-semibold">{slot.startTime}–{slot.endTime}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveSlot(slot.idx)}
                              className="text-rose-500 hover:text-rose-700"
                              aria-label="Delete slot"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                        {dayBooked.map((b) => (
                          <div
                            key={b._id}
                            className="p-1.5 rounded-lg bg-forest-700 text-white text-[10px] font-medium"
                          >
                            Booked {b.time} • {b.skill}
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">
              {slots.length === 0 ? (
                <p className="text-xs text-stone-500 py-6 text-center">No availability slots configured yet.</p>
              ) : (
                slots.map((slot, idx) => {
                  const dayLabel = WEEK_DAYS.find((d) => d.dayOfWeek === slot.dayOfWeek)?.label || 'Day';
                  return (
                    <div
                      key={idx}
                      className="p-3 rounded-xl border border-stone-200/80 bg-[#FAF6EF]/50 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <Badge variant="forest" size="sm">{dayLabel}</Badge>
                        <span className="font-bold text-stone-900">{slot.startTime} – {slot.endTime}</span>
                        <span className="text-stone-500">{slot.recurring ? 'Weekly' : 'One-time'}</span>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleRemoveSlot(idx)}
                        leftIcon={<Trash2 className="w-3.5 h-3.5 text-rose-600" />}
                      >
                        Remove
                      </Button>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
