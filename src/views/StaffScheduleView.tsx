import { CheckCircle2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../context/StoreContext';

type DeptFilter = 'all' | 'Dining Room' | 'Kitchen';

const ZONE_OPTIONS = [
  'Courtyard',
  'Main Dining',
  'Tandoor Counter',
  'Tandoor & Grill',
  'Curry & Handi',
  'Mithai',
];

export function StaffScheduleView() {
  const { staff, updateStaffAssignment } = useStore();
  const [deptFilter, setDeptFilter] = useState<DeptFilter>('all');
  const [selectedId, setSelectedId] = useState<string>(staff[0]?.id ?? 'aarav');

  const selected = staff.find((m) => m.id === selectedId) ?? staff[0];
  const [zoneInput, setZoneInput] = useState<string>(selected.zone);
  const [statusInput, setStatusInput] = useState<'On Shift' | 'On Break'>(selected.status);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    setZoneInput(selected.zone);
    setStatusInput(selected.status);
    setToast(null);
  }, [selected.id]);

  const filtered = useMemo(() => {
    if (deptFilter === 'all') return staff;
    return staff.filter((m) => m.department === deptFilter);
  }, [staff, deptFilter]);

  const onDutyCount = staff.filter((m) => m.status === 'On Shift').length;
  const activeServers = staff.filter((m) => m.department === 'Dining Room' && m.status === 'On Shift').length;
  const kitchenLeads = staff.filter((m) => m.department === 'Kitchen').length;

  const zoneLead = (zoneName: string) =>
    staff.find((m) => m.zone === zoneName)?.name ?? 'Unassigned';

  const handleSave = () => {
    updateStaffAssignment(selected.id, zoneInput, statusInput);
    setToast(`${selected.name} assigned to ${zoneInput} (${statusInput}).`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
      {/* Header & KPIs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-headline text-3xl font-semibold text-light-on-surface">
            Staff &amp; Shift Schedule
          </h1>
          <span className="text-sm text-light-on-surface-variant">
            Saffron &amp; Tandoor · Dinner Service · Monday, Dec 28
          </span>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <div className="rounded-[18px] bg-light-surface-container-lowest px-4 py-2.5 shadow-sm border border-light-outline-variant/40 flex flex-col">
            <span className="text-xs font-semibold text-light-on-surface-variant">On Duty</span>
            <span className="font-mono text-base font-semibold text-light-on-surface tabular-nums">
              {onDutyCount} / {staff.length} staff
            </span>
          </div>
          <div className="rounded-[18px] bg-light-surface-container-lowest px-4 py-2.5 shadow-sm border border-light-outline-variant/40 flex flex-col">
            <span className="text-xs font-semibold text-light-on-surface-variant">Dining Servers</span>
            <span className="font-mono text-base font-semibold text-light-on-surface tabular-nums">
              {activeServers} active
            </span>
          </div>
          <div className="rounded-[18px] bg-light-surface-container-lowest px-4 py-2.5 shadow-sm border border-light-outline-variant/40 flex flex-col">
            <span className="text-xs font-semibold text-light-on-surface-variant">Kitchen Leads</span>
            <span className="font-mono text-base font-semibold text-light-on-surface tabular-nums">
              {kitchenLeads} stations
            </span>
          </div>
          <div className="rounded-[18px] bg-light-surface-container-lowest px-4 py-2.5 shadow-sm border border-light-outline-variant/40 flex flex-col">
            <span className="text-xs font-semibold text-light-on-surface-variant">Coverage</span>
            <span className="font-mono text-base font-semibold text-light-secondary tabular-nums">
              {Math.round((onDutyCount / staff.length) * 100)}%
            </span>
          </div>
        </div>
      </div>

      {/* 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section aria-label="Staff roster" className="lg:col-span-8 flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by department">
            {([
              { id: 'all', label: `All Staff (${staff.length})` },
              { id: 'Dining Room', label: 'Dining Room' },
              { id: 'Kitchen', label: 'Kitchen' },
            ] as { id: DeptFilter; label: string }[]).map((dept) => (
              <button
                key={dept.id}
                type="button"
                onClick={() => setDeptFilter(dept.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  deptFilter === dept.id
                    ? 'bg-light-primary text-light-on-primary shadow-sm'
                    : 'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                }`}
              >
                {dept.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2.5">
            {filtered.map((member) => {
              const isSelected = member.id === selected.id;
              const avatarClass =
                member.avatarTone === 'primary'
                  ? 'bg-light-primary text-light-on-primary'
                  : member.avatarTone === 'container'
                  ? 'bg-light-primary-container text-light-on-primary'
                  : 'bg-light-surface-container text-light-on-surface';
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setSelectedId(member.id)}
                  className={`w-full text-left rounded-[20px] bg-light-surface-container-lowest p-4 shadow-sm flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 transition-all ${
                    isSelected
                      ? 'border-2 border-light-primary'
                      : 'border border-light-outline-variant/40 hover:bg-light-surface-container-low'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-full flex items-center justify-center text-sm font-semibold shrink-0 ${avatarClass}`}
                    >
                      {member.initials}
                    </div>
                    <div className="min-w-0 flex flex-col">
                      <span className="text-base font-semibold text-light-on-surface">
                        {member.name}
                      </span>
                      <span className="text-sm text-light-on-surface-variant truncate">
                        {member.role} · {member.zone}
                        {member.tablesLabel ? ` (${member.tablesLabel})` : ''}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-xs text-light-on-surface-variant tabular-nums">
                      {member.shift}
                    </span>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap ${
                        member.status === 'On Shift'
                          ? 'bg-light-secondary-container text-light-on-secondary-container'
                          : 'bg-light-surface-container text-light-on-surface'
                      }`}
                    >
                      {member.status}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Inspector & Zone Coverage */}
        <aside aria-label="Shift assignment inspector" className="lg:col-span-4 flex flex-col gap-4">
          <div className="rounded-[20px] bg-light-surface-container-lowest p-6 shadow-md border border-light-outline-variant/40 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-headline text-2xl font-semibold text-light-on-surface">
                  {selected.name}
                </h2>
                <span className="text-xs font-semibold text-light-on-surface-variant">
                  {selected.role} · {selected.department}
                </span>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold shrink-0 ${
                  selected.status === 'On Shift'
                    ? 'bg-light-secondary-container text-light-on-secondary-container'
                    : 'bg-light-surface-container text-light-on-surface'
                }`}
              >
                {selected.status}
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="insp-zone-select"
                className="text-xs font-semibold text-light-on-surface-variant"
              >
                Assigned Zone / Station
              </label>
              <select
                id="insp-zone-select"
                value={zoneInput}
                onChange={(e) => setZoneInput(e.target.value)}
                className="w-full rounded-xl bg-light-surface-container-low border border-light-outline-variant/60 px-3 py-2 text-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary"
              >
                {ZONE_OPTIONS.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-light-on-surface-variant">Shift Status</span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['On Shift', 'On Break'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusInput(st)}
                    className={`rounded-full py-1.5 text-xs font-semibold transition-colors ${
                      statusInput === st
                        ? 'bg-light-primary text-light-on-primary shadow-sm'
                        : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleSave}
              className="w-full inline-flex items-center justify-center rounded-full bg-light-primary text-light-on-primary px-6 py-3 text-sm font-semibold shadow-sm hover:bg-light-primary-container transition-colors"
            >
              Update Assignment
            </button>

            {toast && (
              <div className="rounded-xl bg-light-secondary-container text-light-on-secondary-container px-3.5 py-2 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="text-xs font-semibold">{toast}</span>
              </div>
            )}
          </div>

          <div className="rounded-[20px] bg-light-surface-container-lowest p-6 shadow-sm border border-light-outline-variant/40 flex flex-col gap-2.5">
            <h2 className="text-lg font-semibold text-light-on-surface">Dinner Zone Coverage</h2>
            {(['Courtyard', 'Main Dining', 'Tandoor Counter'] as const).map((zoneName) => (
              <div
                key={zoneName}
                className="flex items-center justify-between py-1.5 border-b border-light-outline-variant/30 text-sm"
              >
                <span className="text-light-on-surface-variant">{zoneName}</span>
                <span className="text-xs font-semibold text-light-on-surface">
                  {zoneLead(zoneName)}
                </span>
              </div>
            ))}
            <div className="flex items-center justify-between py-1.5 text-sm">
              <span className="text-light-on-surface-variant">Kitchen Expo</span>
              <span className="text-xs font-semibold text-light-secondary">
                {kitchenLeads} Station Leads
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
