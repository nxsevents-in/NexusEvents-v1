import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Header } from '@/components/Header';
import { User as UserType } from '@supabase/supabase-js';
import { ArrowLeft, FileSpreadsheet, FileText, ChevronDown, Users, UserCheck, Loader2, Table2, Search, Filter, X, Calendar } from 'lucide-react';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { getEventBySlugOrId } from '@/utils/eventSlug';
import { isMultiDayEvent, getEventDayDates, getCurrentEventDay, type EventDay } from '@/utils/multiDayUtils';

const EventAttendeesSpreadsheet = () => {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();
  const [user, setUser] = useState<UserType | null>(null);
  const [eventData, setEventData] = useState<any>(null);
  const [attendees, setAttendees] = useState<any[]>([]);
  const [eventCustomFieldTitles, setEventCustomFieldTitles] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkedInGuests, setCheckedInGuests] = useState<Set<string>>(new Set());
  const [earlyCheckIns, setEarlyCheckIns] = useState<Set<string>>(new Set());
  const [checkInTimestamps, setCheckInTimestamps] = useState<Record<string, string>>({});
  const [allCheckInsData, setAllCheckInsData] = useState<any[]>([]);
  const [selectedCheckInDay, setSelectedCheckInDay] = useState<number>(1);
  const [spreadsheetSortColumn, setSpreadsheetSortColumn] = useState('registrationTime');
  const [spreadsheetSortDir, setSpreadsheetSortDir] = useState<'asc' | 'desc'>('desc');
  const [searchQuery, setSearchQuery] = useState('');
  const [columnFilters, setColumnFilters] = useState<Record<string, string>>({});
  const [filterPopoverOpen, setFilterPopoverOpen] = useState(false);
  const [newFilterColumn, setNewFilterColumn] = useState<string>('');
  const [newFilterValue, setNewFilterValue] = useState('');
  const [hiddenColumns, setHiddenColumns] = useState<Set<string>>(new Set());

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      const newUser = session?.user ?? null;
      setUser(prev => (prev?.id === newUser?.id ? prev : newUser));
      if (!session) navigate('/auth');
    });
    supabase.auth.getSession().then(({ data: { session } }) => {
      const newUser = session?.user ?? null;
      setUser(prev => (prev?.id === newUser?.id ? prev : newUser));
      if (!session) navigate('/auth');
    });
    return () => subscription.unsubscribe();
  }, [navigate]);

  useEffect(() => {
    if (!user || !eventId) return;
    const load = async () => {
      if (attendees.length === 0) {
        setLoading(true);
      }
      try {
        const { data: event, error: eventError } = await getEventBySlugOrId(eventId!);
        if (eventError || !event) {
          toast.error('Event not found');
          navigate(`/event/${eventId}/manage`);
          return;
        }
        setEventData(event);

        const { data: attendeesData, error: attendeesError } = await supabase
          .from('event_attendees')
          .select('id, user_id, created_at, ticket_id, payment_status')
          .eq('event_id', event.id);

        if (attendeesError || !attendeesData?.length) {
          setAttendees([]);
          setEventCustomFieldTitles([]);
          setLoading(false);
          return;
        }

        let profiles: any[] = [];
        if (attendeesData.length > 0) {
          const userIds = attendeesData.map(a => a.user_id);
          const { data: profilesData } = await supabase
            .from('profiles')
            .select('user_id, full_name, avatar_url, email')
            .in('user_id', userIds);

          const profileMap = new Map((profilesData || []).map(p => [p.user_id, p]));
          
          profiles = attendeesData.map(a => {
            const profile = profileMap.get(a.user_id);
            const email = (profile as any)?.email || `${(profile as any)?.full_name?.toLowerCase().replace(/\s+/g, '.')}@example.com`;
            return {
              id: a.id,
              user_id: a.user_id,
              full_name: (profile as any)?.full_name,
              avatar_url: (profile as any)?.avatar_url,
              email,
              registrationTime: a.created_at,
              ticket_id: a.ticket_id,
              payment_status: a.payment_status,
              customFields: {} as Record<string, string>,
            };
          });
        }

        const { data: customFields, error: cfError } = await (supabase as any)
          .from('event_custom_fields')
          .select('id, field_title')
          .eq('event_id', event.id)
          .order('display_order', { ascending: true });
        if (!cfError && customFields?.length) {
          setEventCustomFieldTitles(customFields.map((f: any) => f.field_title));
          const fieldIds = customFields.map((f: any) => f.id);
          const { data: responses } = await (supabase as any)
            .from('event_custom_field_responses')
            .select('user_id, field_id, response_value')
            .eq('event_id', event.id)
            .in('field_id', fieldIds);
          const fieldIdToTitle: Record<string, string> = {};
          customFields.forEach((f: any) => { fieldIdToTitle[f.id] = f.field_title; });
          const byUser: Record<string, Record<string, string>> = {};
          (responses || []).forEach((r: any) => {
            if (!byUser[r.user_id]) byUser[r.user_id] = {};
            const title = fieldIdToTitle[r.field_id];
            if (title) byUser[r.user_id][title] = r.response_value ?? '';
          });
          profiles.forEach((p: any) => {
            p.customFields = { ...(p.customFields || {}), ...(byUser[p.user_id] || {}) };
          });
        } else {
          setEventCustomFieldTitles([]);
        }

        setAttendees(profiles);

        // Auto-detect current event day
        const isMultiDay = isMultiDayEvent(event.start_date as string, event.end_date as string);
        const activeDay = isMultiDay ? getCurrentEventDay(event.start_date as string, event.end_date as string) : 1;
        setSelectedCheckInDay(activeDay);

        // Load check-ins from database
        const { data: checkInsData, error: checkInsError } = await (supabase as any)
          .from('event_check_ins')
          .select('attendee_id, user_id, checked_in_at, is_early_check_in, check_in_day')
          .eq('event_id', event.id);

        if (!checkInsError && checkInsData) {
          setAllCheckInsData(checkInsData);
          
          // Filter to the active day for display state
          const dayCheckIns = checkInsData.filter((c: any) => (c.check_in_day || 1) === activeDay);

          const checkedInEmails = new Set<string>();
          const earlyCheckInEmails = new Set<string>();
          const timestamps: Record<string, string> = {};

          dayCheckIns.forEach((checkIn: any) => {
            const attendee = profiles.find((a: any) => a.user_id === checkIn.user_id || a.id === checkIn.attendee_id);
            if (attendee) {
              checkedInEmails.add(attendee.email);
              timestamps[attendee.email] = checkIn.checked_in_at;
              if (checkIn.is_early_check_in) earlyCheckInEmails.add(attendee.email);
            }
          });

          setCheckedInGuests(checkedInEmails);
          setCheckInTimestamps(timestamps);
          setEarlyCheckIns(earlyCheckInEmails);
        } else {
          // Fallback to localStorage
          const stored = localStorage.getItem(`checkins_${event.id}`);
          if (stored) {
            try {
              const data = JSON.parse(stored);
              const ids = Array.isArray(data) ? data : data.guestIds || [];
              setCheckedInGuests(new Set(ids));
              setCheckInTimestamps(data.timestamps || {});
              setEarlyCheckIns(new Set(data.earlyCheckIns || []));
            } catch {
              setCheckedInGuests(new Set());
            }
          }
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user, eventId, navigate]);

  // Recompute check-in display state when the selected day changes
  useEffect(() => {
    if (!eventData || !allCheckInsData.length) return;

    const dayCheckIns = allCheckInsData.filter((c: any) => (c.check_in_day || 1) === selectedCheckInDay);

    const checkedInEmails = new Set<string>();
    const earlyCheckInEmails = new Set<string>();
    const timestamps: Record<string, string> = {};

    dayCheckIns.forEach((checkIn: any) => {
      const attendee = attendees.find((a: any) => a.user_id === checkIn.user_id || a.id === checkIn.attendee_id);
      if (attendee) {
        checkedInEmails.add(attendee.email);
        timestamps[attendee.email] = checkIn.checked_in_at;
        if (checkIn.is_early_check_in) {
          earlyCheckInEmails.add(attendee.email);
        }
      }
    });

    setCheckedInGuests(checkedInEmails);
    setCheckInTimestamps(timestamps);
    setEarlyCheckIns(earlyCheckInEmails);
  }, [selectedCheckInDay, allCheckInsData, eventData]);

  const isMultiDay = useMemo(() => {
    if (!eventData?.start_date || !eventData?.end_date) return false;
    return isMultiDayEvent(eventData.start_date, eventData.end_date);
  }, [eventData]);

  const eventDays = useMemo(() => {
    if (!eventData?.start_date || !eventData?.end_date) return [];
    return getEventDayDates(eventData.start_date, eventData.end_date);
  }, [eventData]);

  const isCheckInDisabled = (attendee: any) => {
    const s = attendee.payment_status;
    return s === 'pending' || s === 'rejected';
  };

  const getSpreadsheetCellValue = (attendee: any, columnId: string): string => {
    if (columnId === 'name') return (attendee.full_name ?? '').toString();
    if (columnId === 'email') return (attendee.email ?? '').toString();
    if (columnId === 'registrationTime') return attendee.registrationTime ? new Date(attendee.registrationTime).toISOString() : '';
    if (columnId === 'ticket_id') return (attendee.ticket_id ?? '').toString();
    if (columnId === 'payment_status') return (attendee.payment_status ?? '').toString();

    if (columnId === 'checkIn') {
      const email = attendee.email ?? '';
      
      // Check allCheckInsData for the selected day
      const dayCheckIn = allCheckInsData.find(
        (c) => (c.attendee_id === attendee.id || c.user_id === attendee.user_id) && (c.check_in_day || 1) === selectedCheckInDay
      );

      if (dayCheckIn) return 'Checked';
      if (earlyCheckIns.has(email)) return 'Early';
      return 'No';
    }

    if (columnId === 'daysAttended') {
      const checkInDays = allCheckInsData
        .filter((c) => c.attendee_id === attendee.id || c.user_id === attendee.user_id)
        .map((c) => c.check_in_day || 1)
        .sort((a, b) => a - b);
      
      if (checkInDays.length === 0) return 'None';

      // Map day numbers to formatted dates
      if (isMultiDay && eventData) {
        const dayDates = getEventDayDates(eventData.start_date, eventData.end_date);
        const formattedDates = checkInDays.map(dayNum => {
          const dayInfo = dayDates.find(d => d.dayNumber === dayNum);
          if (dayInfo) {
            return new Date(dayInfo.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          }
          return `Day ${dayNum}`;
        });
        return formattedDates.join(', ');
      }
      
      return 'Checked';
    }
    const custom = attendee.customFields ?? {};
    return (custom[columnId] ?? '').toString();
  };

  const SPREADSHEET_COLUMNS = useMemo(() => {
    const cols = [
      { id: 'name', label: 'Name' },
      { id: 'email', label: 'Email' },
      { id: 'registrationTime', label: 'Registration' },
      { id: 'ticket_id', label: 'Ticket ID' },
      { id: 'payment_status', label: 'Payment' },
    ];

    const label = isMultiDay ? `Check-in (Day ${selectedCheckInDay})` : 'Check-in';
    cols.push({ id: 'checkIn', label });

    if (isMultiDay) {
      cols.push({ id: 'daysAttended', label: 'Attendance' });
    }

    cols.push(...eventCustomFieldTitles.map(t => ({ id: t, label: t })));
    return cols;
  }, [eventData, eventCustomFieldTitles, isMultiDay, selectedCheckInDay]);

  const visibleColumnIds = useMemo(
    () =>
      SPREADSHEET_COLUMNS
        .map((c) => c.id)
        // Name and Email are always visible, even if present in hiddenColumns
        .filter((id) => !hiddenColumns.has(id) || id === 'name' || id === 'email'),
    [SPREADSHEET_COLUMNS, hiddenColumns]
  );

  const spreadsheetRows = useMemo(() => {
    let rows = [...attendees];
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      const columnIds = ['name', 'email', 'registrationTime', 'ticket_id', 'payment_status', 'checkIn', ...eventCustomFieldTitles]
        .filter(id => !hiddenColumns.has(id));
      rows = rows.filter((row) =>
        columnIds.some((colId) => getSpreadsheetCellValue(row, colId).toLowerCase().includes(q))
      );
    }
    const filterEntries = Object.entries(columnFilters)
      .filter(([colId, v]) => !hiddenColumns.has(colId) && (v ?? '').trim() !== '');
    if (filterEntries.length > 0) {
      rows = rows.filter((row) =>
        filterEntries.every(([colId, val]) =>
          getSpreadsheetCellValue(row, colId).toLowerCase().includes(val.trim().toLowerCase())
        )
      );
    }
    const col = hiddenColumns.has(spreadsheetSortColumn)
      ? visibleColumnIds[0] ?? 'registrationTime'
      : spreadsheetSortColumn;
    const dir = spreadsheetSortDir;
    rows.sort((a, b) => {
      const va = getSpreadsheetCellValue(a, col);
      const vb = getSpreadsheetCellValue(b, col);
      const cmp = va < vb ? -1 : va > vb ? 1 : 0;
      return dir === 'asc' ? cmp : -cmp;
    });
    return rows;
  }, [attendees, searchQuery, columnFilters, spreadsheetSortColumn, spreadsheetSortDir, eventCustomFieldTitles, checkedInGuests, earlyCheckIns, hiddenColumns, visibleColumnIds]);

  const addColumnFilter = () => {
    if (!newFilterColumn.trim()) return;
    setColumnFilters((prev) => ({ ...prev, [newFilterColumn]: newFilterValue.trim() }));
    setNewFilterColumn('');
    setNewFilterValue('');
    setFilterPopoverOpen(false);
  };

  const removeColumnFilter = (columnId: string) => {
    setColumnFilters((prev) => {
      const next = { ...prev };
      delete next[columnId];
      return next;
    });
  };

  const getColumnLabel = (columnId: string) =>
    SPREADSHEET_COLUMNS.find((c) => c.id === columnId)?.label ?? columnId;

  const handleSpreadsheetSort = (columnId: string) => {
    if (hiddenColumns.has(columnId)) return;
    if (spreadsheetSortColumn === columnId) {
      setSpreadsheetSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSpreadsheetSortColumn(columnId);
      setSpreadsheetSortDir(columnId === 'name' || columnId === 'email' ? 'asc' : 'desc');
    }
  };

  const handleCheckIn = async (email: string) => {
    const attendee = attendees.find(a => a.email === email);
    if (!attendee || !eventData) return;

    const timestamp = new Date().toISOString();
    
    // Check if already checked in for the selected day (prevent duplicates)
    const { data: existingCheckIn } = await (supabase as any)
      .from('event_check_ins')
      .select('id')
      .eq('event_id', eventData.id)
      .eq('attendee_id', attendee.id)
      .eq('check_in_day', selectedCheckInDay)
      .maybeSingle();

    if (existingCheckIn) {
      const dayLabel = isMultiDay ? ` for Day ${selectedCheckInDay}` : '';
      toast.info(`Guest is already checked in${dayLabel}`);
      return;
    }

    // Save to database
    const { error: dbError } = await (supabase as any)
      .from('event_check_ins')
      .insert({
        event_id: eventData.id,
        attendee_id: attendee.id,
        user_id: attendee.user_id,
        checked_in_by: user.id,
        checked_in_at: timestamp,
        check_in_method: 'manual',
        check_in_day: selectedCheckInDay
      });

    if (dbError) {
      if ((dbError as any).code === '23505') {
        const dayLabel = isMultiDay ? ` for Day ${selectedCheckInDay}` : '';
        toast.info(`Guest is already checked in${dayLabel}`);
      } else {
        toast.error('Check-in failed');
      }
      return;
    }

    setAllCheckInsData(prev => [...prev, {
      id: attendee.id, // Fallback ID if needed, but the actual insert would have the real ID
      attendee_id: attendee.id,
      user_id: attendee.user_id,
      checked_in_at: timestamp,
      check_in_day: selectedCheckInDay
    }]);

    toast.success('Checked in');
  };

  const handleCheckOut = async (email: string) => {
    const attendee = attendees.find(a => a.email === email);
    if (!attendee || !eventData) return;

    const { error: dbError } = await (supabase as any)
      .from('event_check_ins')
      .delete()
      .eq('event_id', eventData.id)
      .eq('attendee_id', attendee.id)
      .eq('check_in_day', selectedCheckInDay);

    if (dbError) {
      toast.error('Check-out failed');
      return;
    }

    setAllCheckInsData(prev => 
      prev.filter(c => !(c.attendee_id === attendee.id && (c.check_in_day || 1) === selectedCheckInDay))
    );

    toast.success('Checked out');
  };

  const downloadAttendeeList = async (format: 'csv' | 'xlsx') => {
    if (!eventData || !eventId) return;
    try {
      // Build headers and rows from visible columns only
      const headers = visibleColumnIds.map((colId) => getColumnLabel(colId));

      const rows = attendees.map((a) =>
        visibleColumnIds.map((colId) => {
          if (colId === 'registrationTime') {
            return a.registrationTime ? new Date(a.registrationTime).toLocaleString() : 'N/A';
          }
          const raw = getSpreadsheetCellValue(a, colId);
          return raw || 'N/A';
        })
      );
      const fileName = `attendees-${eventData.title?.replace(/[^a-z0-9]/gi, '_') || 'event'}-${new Date().toISOString().split('T')[0]}`;
      if (format === 'csv') {
        const csv = [headers, ...rows].map(row => row.map(c => `"${c}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `${fileName}.csv`;
        link.click();
        URL.revokeObjectURL(link.href);
      } else {
        const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Attendees');
        XLSX.writeFile(wb, `${fileName}.xlsx`);
      }
      toast.success(`Downloaded as ${format.toUpperCase()}`);
    } catch {
      toast.error('Download failed');
    }
  };

  if (!user) return null;

  const checkedInCount = attendees.filter((a) => checkedInGuests.has(a.email ?? '')).length;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100/80 dark:from-slate-950 dark:to-slate-900">
      {/* Header is now rendered globally in App.tsx */}
      <main className="max-w-[98vw] mx-auto pt-16 lg:pt-20 px-4 sm:px-6 pb-10">
        {/* Toolbar card */}
        <div className="mb-6 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-white/90 dark:bg-slate-800/90 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-white/80 dark:supports-[backdrop-filter]:bg-slate-800/80 p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex flex-col gap-3 flex-1 min-w-0">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate(`/event/${eventData?.slug || eventData?.id || eventId}/manage`)}
                className="gap-1.5 self-start text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700/50 rounded-lg"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to event
              </Button>
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 dark:bg-emerald-400/10 text-emerald-600 dark:text-emerald-400">
                  <Table2 className="w-4 h-4" />
                </div>
                <h1 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100 break-words">
                  {eventData?.title ? `${eventData.title}` : 'Attendees'}
                </h1>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {isMultiDay && (
                <div className="flex items-center gap-2 mr-2">
                  <Select 
                    value={selectedCheckInDay.toString()} 
                    onValueChange={(val) => setSelectedCheckInDay(parseInt(val, 10))}
                  >
                    <SelectTrigger className="w-40 h-9 rounded-lg border-slate-200 dark:border-slate-600">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Day {selectedCheckInDay}</span>
                      </div>
                    </SelectTrigger>
                    <SelectContent>
                      {eventDays.map((day) => (
                        <SelectItem key={day.dayNumber} value={day.dayNumber.toString()}>
                          {day.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2 rounded-lg border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 hover:border-slate-300 dark:hover:bg-slate-700 dark:hover:border-slate-500 text-slate-800 dark:text-slate-100 hover:text-slate-900 dark:hover:text-slate-50"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    Download
                    <ChevronDown className="w-4 h-4 opacity-60" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="w-48 rounded-xl border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/95 shadow-xl p-1.5"
                >
                  <DropdownMenuItem
                    disabled
                    className="text-[11px] uppercase tracking-wide text-slate-400 dark:text-slate-500 cursor-default px-3 py-1.5"
                  >
                    Export Data
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    onClick={() => downloadAttendeeList('csv')} 
                    className="rounded-lg flex items-center gap-2 cursor-pointer py-2.5 px-3 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                  >
                    <FileText className="w-4 h-4 text-gray-500" />
                    <span className="text-[13px] font-medium text-slate-700 dark:text-slate-300">CSV</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    onClick={() => downloadAttendeeList('xlsx')} 
                    className="rounded-lg flex items-center gap-2 cursor-pointer py-2.5 px-3 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-gray-500" />
                    <span className="text-[13px] font-medium text-slate-700 dark:text-slate-300">Excel</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
          {!loading && (
            <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                <Users className="w-4 h-4" />
                <span className="font-medium text-slate-700 dark:text-slate-300">{attendees.length}</span>
                attendees
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                <UserCheck className="w-4 h-4" />
                <span className="font-medium text-emerald-600 dark:text-emerald-400">{checkedInCount}</span>
                {isMultiDay ? `checked in (Day ${selectedCheckInDay})` : 'checked in'}
              </span>
            </div>
          )}
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-white/80 dark:bg-slate-800/80 text-black">
            <Loader2 className="w-8 h-8 animate-spin mb-4" />
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Loading attendees…</p>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-800/95 shadow-sm overflow-hidden">
            {/* Search + column filters */}
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-600 bg-slate-50/80 dark:bg-slate-800/80 space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search all columns…"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 dark:focus:border-emerald-400 transition-shadow"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Popover open={filterPopoverOpen} onOpenChange={setFilterPopoverOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="gap-2 rounded-lg border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 hover:border-slate-300 dark:hover:bg-slate-700 dark:hover:border-slate-500 text-slate-800 dark:text-slate-100 hover:text-slate-900 dark:hover:text-slate-50"
                      >
                        <Filter className="w-4 h-4" />
                        Add column filter
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-72 rounded-xl p-3 bg-white dark:bg-slate-900/95" align="start">
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                        Filter by a specific column (combined with search)
                      </p>
                      <Select value={newFilterColumn} onValueChange={setNewFilterColumn}>
                        <SelectTrigger className="mb-2 rounded-lg">
                          <SelectValue placeholder="Choose column…" />
                        </SelectTrigger>
                      <SelectContent>
                        {SPREADSHEET_COLUMNS.filter(
                          (c) => !hiddenColumns.has(c.id) || c.id === 'name' || c.id === 'email'
                        ).map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <input
                        type="text"
                        placeholder="Value to match…"
                        value={newFilterValue}
                        onChange={(e) => setNewFilterValue(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && addColumnFilter()}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 mb-3"
                      />
                      <Button type="button" size="sm" onClick={addColumnFilter} className="w-full rounded-lg">
                        Add filter
                      </Button>
                    </PopoverContent>
                  </Popover>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="gap-2 rounded-lg border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 hover:border-slate-300 dark:hover:bg-slate-700 dark:hover:border-slate-500 text-slate-800 dark:text-slate-100 hover:text-slate-900 dark:hover:text-slate-50"
                      >
                        <Table2 className="w-4 h-4" />
                        Columns
                        <ChevronDown className="w-4 h-4 opacity-60" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="start"
                      className="rounded-xl border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/95 max-h-72 overflow-y-auto"
                    >
                      <DropdownMenuItem
                        disabled
                        className="text-[11px] uppercase tracking-wide text-slate-400 dark:text-slate-500 cursor-default"
                      >
                        Visible columns
                      </DropdownMenuItem>
                      {SPREADSHEET_COLUMNS.map((col) => {
                        const isPinned = col.id === 'name' || col.id === 'email';
                        const isHidden = hiddenColumns.has(col.id) && !isPinned;
                        return (
                          <DropdownMenuItem
                            key={col.id}
                            onClick={(e) => {
                              e.preventDefault();
                              if (isPinned) return; // Name and Email are always visible
                              setHiddenColumns((prev) => {
                                const next = new Set(prev);
                                if (!isPinned) {
                                  if (isHidden) {
                                    next.delete(col.id);
                                  } else if (prev.size < SPREADSHEET_COLUMNS.length - 1) {
                                    // Prevent hiding all columns – always keep at least one
                                    next.add(col.id);
                                  }
                                }
                                return next;
                              });
                            }}
                            className="gap-2 rounded-lg cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 data-[highlighted]:bg-slate-100 dark:data-[highlighted]:bg-slate-700 data-[highlighted]:text-slate-900 dark:data-[highlighted]:text-slate-50"
                          >
                            <span
                              className={
                                'inline-flex h-4 w-4 items-center justify-center rounded border text-[10px] transition-colors ' +
                                (isPinned
                                  ? 'border-slate-500 dark:border-slate-500 bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-default'
                                  : isHidden
                                    ? 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-transparent'
                                    : 'border-emerald-500 dark:border-emerald-400 bg-emerald-500 dark:bg-emerald-500 text-white')
                              }
                            >
                              ✓
                            </span>
                            <span
                              className={
                                'text-xs ' +
                                (isPinned
                                  ? 'text-slate-500 dark:text-slate-500 cursor-default'
                                  : 'text-slate-700 dark:text-slate-200')
                              }
                            >
                              {col.label}
                            </span>
                          </DropdownMenuItem>
                        );
                      })}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                {(searchQuery.trim() || Object.keys(columnFilters).length > 0) && (
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {spreadsheetRows.length} of {attendees.length} rows
                  </span>
                )}
              </div>
              {Object.keys(columnFilters).filter((k) => columnFilters[k]?.trim()).length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {Object.entries(columnFilters)
                    .filter(([, v]) => (v ?? '').trim() !== '')
                    .map(([colId, val]) => (
                      <span
                        key={colId}
                        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 dark:bg-emerald-400/10 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 text-xs font-medium"
                      >
                        {getColumnLabel(colId)}: {String(val).slice(0, 20)}
                        {String(val).length > 20 ? '…' : ''}
                        <button
                          type="button"
                          onClick={() => removeColumnFilter(colId)}
                          className="rounded-full p-0.5 hover:bg-emerald-500/20 dark:hover:bg-emerald-400/20"
                          aria-label="Remove filter"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                </div>
              )}
            </div>
                <div className="overflow-x-auto overflow-y-auto" style={{ maxHeight: '72vh' }}>
              <table className="w-full border-collapse text-sm" style={{ minWidth: 'max-content', tableLayout: 'auto' }}>
                <colgroup>
                  <col style={{ minWidth: 140 }} />
                  <col style={{ minWidth: 180 }} />
                  <col style={{ minWidth: 140 }} />
                  <col style={{ minWidth: 100 }} />
                  <col style={{ minWidth: 90 }} />
                  <col style={{ minWidth: 90 }} />
                  {eventCustomFieldTitles.map((title) => <col key={title} style={{ minWidth: 120 }} />)}
                  <col style={{ width: 120 }} />
                </colgroup>
                <thead className="sticky top-0 z-20 bg-slate-50 dark:bg-slate-800/95 shadow-[0_1px_0_0_rgba(0,0,0,0.06)] dark:shadow-[0_1px_0_0_rgba(255,255,255,0.06)]">
                  <tr>
                    {SPREADSHEET_COLUMNS.filter(
                      (col) => !hiddenColumns.has(col.id) || col.id === 'name' || col.id === 'email'
                    ).map((col) => (
                      <th
                        key={col.id}
                        className="text-left px-4 py-3 border-b border-slate-200 dark:border-slate-600 whitespace-nowrap"
                      >
                        <button
                          type="button"
                          onClick={() => handleSpreadsheetSort(col.id)}
                          className="font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-slate-100 flex items-center gap-1.5 transition-colors rounded px-1 -mx-1"
                        >
                          {col.label}
                          {spreadsheetSortColumn === col.id && (
                            <span className="text-slate-400 dark:text-slate-500 text-xs">
                              {spreadsheetSortDir === 'asc' ? '↑' : '↓'}
                            </span>
                          )}
                        </button>
                      </th>
                    ))}
                    <th className="text-left px-4 py-3 border-b border-slate-200 dark:border-slate-600 whitespace-nowrap font-semibold text-slate-700 dark:text-slate-200">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {spreadsheetRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={visibleColumnIds.length + 1}
                        className="px-6 py-16 text-center"
                      >
                        <div className="flex flex-col items-center gap-3 text-slate-500 dark:text-slate-400">
                          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-700">
                            <Users className="w-6 h-6" />
                          </div>
                          <p className="text-sm font-medium">No attendees yet</p>
                          <p className="text-xs max-w-[240px]">Registrations will appear here when people sign up.</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    spreadsheetRows.map((attendee, index) => {
                      const isCheckedIn = checkedInGuests.has(attendee.email ?? '');
                      return (
                        <tr
                          key={attendee.user_id ?? index}
                          className={`border-b border-slate-100 dark:border-slate-700/80 transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-700/30 ${index % 2 === 1 ? 'bg-slate-50/50 dark:bg-slate-800/30' : ''
                            }`}
                        >
                          {SPREADSHEET_COLUMNS.filter(
                            (col) => !hiddenColumns.has(col.id) || col.id === 'name' || col.id === 'email'
                          ).map((col) => {
                            const raw = getSpreadsheetCellValue(attendee, col.id);
                            const display =
                              col.id === 'registrationTime' && raw
                                ? new Date(raw).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })
                                : col.id === 'payment_status'
                                  ? raw || '—'
                                  : raw || '—';
                            return (
                              <td
                                key={col.id}
                                className="px-4 py-2.5 border-r border-slate-100 dark:border-slate-700/80 last:border-r-0 whitespace-nowrap max-w-[220px] truncate text-slate-700 dark:text-slate-300"
                                title={String(display)}
                              >
                                {display}
                              </td>
                            );
                          })}
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            <Button
                              size="sm"
                              variant={isCheckedIn ? 'outline' : 'default'}
                              disabled={isCheckInDisabled(attendee)}
                              onClick={() =>
                                isCheckedIn ? handleCheckOut(attendee.email) : handleCheckIn(attendee.email)
                              }
                              className={`text-xs min-w-[72px] rounded-lg transition-all ${isCheckedIn
                                ? 'border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-400'
                                : 'bg-emerald-600 hover:bg-emerald-700 text-white border-0'
                                }`}
                            >
                              {isCheckedIn ? 'Check out' : 'Check in'}
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default EventAttendeesSpreadsheet;
