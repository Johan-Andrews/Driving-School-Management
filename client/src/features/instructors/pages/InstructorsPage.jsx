import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CalendarOff, CheckCircle2, Clock, Plus, Trash2, UserPlus, XCircle } from 'lucide-react';
import { useAuth } from '../../../app/auth/AuthContext.jsx';
import { formatDateIST } from '../../../shared/utils/format.js';
import {
  addShift,
  createInstructor,
  createTimeOff,
  deleteShift,
  fetchInstructors,
  fetchTimeOff,
  fetchUnlinkedUsers,
  markInstructorSick,
  updateInstructor,
  updateTimeOffStatus,
} from '../api.js';

const WEEKDAYS = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 7, label: 'Sun' },
];

function todayIstDate() {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

function istDateToUtcSql(dateStr, hhmm) {
  const ms = Date.parse(`${dateStr}T${hhmm}:00Z`) - 330 * 60 * 1000;
  return new Date(ms).toISOString().replace('T', ' ').slice(0, 19);
}

export function InstructorsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'owner' || user?.role === 'office_staff';
  const qc = useQueryClient();

  const [selectedId, setSelectedId] = useState(null);
  const [banner, setBanner] = useState(null);
  const [shiftForm, setShiftForm] = useState({ weekday: 1, startTime: '06:00', endTime: '14:00', label: 'Morning' });
  const [leaveForm, setLeaveForm] = useState({
    kind: 'leave',
    date: todayIstDate(),
    startTime: '06:00',
    endTime: '20:00',
    reason: '',
  });
  const [createMode, setCreateMode] = useState('new');
  const [newInstForm, setNewInstForm] = useState({
    userId: '',
    fullName: '',
    phone: '',
    email: '',
    password: '',
    employeeCode: '',
    gender: 'female',
    vehicleTypes: ['car'],
    licenceNumber: '',
  });

  const instructorsQ = useQuery({ queryKey: ['instructors'], queryFn: () => fetchInstructors() });
  const unlinkedQ = useQuery({ queryKey: ['instructors-unlinked'], queryFn: fetchUnlinkedUsers, enabled: isAdmin });
  const timeOffQ = useQuery({
    queryKey: ['instructors-time-off'],
    queryFn: () => fetchTimeOff(),
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 5000,
  });

  const instructors = instructorsQ.data || [];
  const activeInstructor =
    instructors.find((i) => i.id === selectedId) ||
    (user?.role === 'instructor' ? instructors.find((i) => i.user_id === user.id) : instructors[0]) ||
    null;

  const showError = (err) => setBanner({ type: 'error', text: err.message });
  const showOk = (text) => setBanner({ type: 'ok', text });

  const addShiftMut = useMutation({
    mutationFn: () => addShift(activeInstructor.id, shiftForm),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['instructors'] });
      showOk('Shift added.');
    },
    onError: showError,
  });

  const delShiftMut = useMutation({
    mutationFn: (shiftId) => deleteShift(activeInstructor.id, shiftId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['instructors'] });
      showOk('Shift removed.');
    },
    onError: showError,
  });

  const toggleCertMut = useMutation({
    mutationFn: ({ id, vehicleTypes }) => updateInstructor(id, { vehicleTypes }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['instructors'] });
      showOk('Certifications updated.');
    },
    onError: showError,
  });

  const timeOffMut = useMutation({
    mutationFn: () =>
      createTimeOff(activeInstructor.id, {
        kind: leaveForm.kind,
        startAt: istDateToUtcSql(leaveForm.date, leaveForm.startTime),
        endAt: istDateToUtcSql(leaveForm.date, leaveForm.endTime),
        reason: leaveForm.reason || undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['instructors-time-off'] });
      setLeaveForm((f) => ({ ...f, reason: '' }));
      showOk('Time off recorded.');
    },
    onError: showError,
  });

  const decideTimeOffMut = useMutation({
    mutationFn: ({ id, status }) => updateTimeOffStatus(id, { status }),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['instructors-time-off'] });
      qc.invalidateQueries({ queryKey: ['daily-board'] });
      showOk(vars.status === 'approved' ? 'Request accepted.' : 'Request rejected.');
    },
    onError: showError,
  });

  const sickReassignMut = useMutation({
    mutationFn: (inst) =>
      markInstructorSick(inst.id, {
        from: istDateToUtcSql(todayIstDate(), '00:00'),
        to: istDateToUtcSql(todayIstDate(), '23:59'),
        reason: 'Instructor called in sick',
      }),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['instructors-time-off'] });
      qc.invalidateQueries({ queryKey: ['daily-board'] });
      showOk(`Sick leave logged. Moved ${data.moved.length} lesson(s); ${data.unassigned.length} need manual reassignment.`);
    },
    onError: showError,
  });

  const createInstMut = useMutation({
    mutationFn: () => {
      if (createMode === 'link') {
        return createInstructor({
          userId: Number(newInstForm.userId),
          employeeCode: newInstForm.employeeCode || undefined,
          gender: newInstForm.gender,
          vehicleTypes: newInstForm.vehicleTypes,
          licenceNumber: newInstForm.licenceNumber || undefined,
        });
      }
      return createInstructor({
        fullName: newInstForm.fullName,
        phone: newInstForm.phone,
        email: newInstForm.email || undefined,
        password: newInstForm.password,
        employeeCode: newInstForm.employeeCode || undefined,
        gender: newInstForm.gender,
        vehicleTypes: newInstForm.vehicleTypes,
        licenceNumber: newInstForm.licenceNumber || undefined,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['instructors'] });
      qc.invalidateQueries({ queryKey: ['instructors-unlinked'] });
      setNewInstForm({
        userId: '',
        fullName: '',
        phone: '',
        email: '',
        password: '',
        employeeCode: '',
        gender: 'female',
        vehicleTypes: ['car'],
        licenceNumber: '',
      });
      showOk(createMode === 'link' ? 'Instructor profile linked.' : 'Instructor account & profile created.');
    },
    onError: showError,
  });

  if (instructorsQ.isLoading) return <div className="p-6 text-sm text-[#666666]">Loading instructors…</div>;
  if (instructorsQ.isError) return <div className="rounded-lg bg-[#FDE8EC] p-4 text-sm text-[#A30C2A]">{instructorsQ.error.message}</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#171717]">Instructors & Shifts</h1>
          <p className="text-sm text-[#666666]">Vehicle certifications, weekly shifts (IST 06:00–20:00), leave & sick-day cover.</p>
        </div>
      </div>

      {banner && (
        <div
          className={`flex items-center justify-between rounded-lg px-4 py-2.5 text-sm ${
            banner.type === 'error' ? 'bg-[#FDE8EC] text-[#A30C2A] border border-[#F3C5CE]' : 'bg-[#E9F7EF] text-[#1D6F42] border border-[#B7E4C7]'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="font-semibold">×</button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3">
          {instructors.map((inst) => (
            <button
              key={inst.id}
              type="button"
              onClick={() => setSelectedId(inst.id)}
              className={`w-full rounded-xl border p-4 text-left transition ${
                activeInstructor?.id === inst.id
                  ? 'border-[#C81035] bg-[#FDE8EC]/60 ring-1 ring-[#C81035]'
                  : 'border-[#F2E9E5] bg-white hover:border-[#E6DCD7]'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-semibold text-[#171717]">{inst.full_name}</div>
                  <div className="text-xs text-[#666666]">
                    {inst.employee_code || 'No code'} · {inst.gender} · {inst.phone}
                  </div>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    inst.is_active ? 'bg-[#E9F7EF] text-[#1D6F42]' : 'bg-[#F3EFED] text-[#666666]'
                  }`}
                >
                  {inst.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {inst.vehicle_types.map((vt) => (
                  <span key={vt} className="rounded bg-[#F3EFED] px-2 py-0.5 text-xs font-medium capitalize text-[#555555]">
                    {vt}
                  </span>
                ))}
                <span className="rounded bg-[#FDE8EC] px-2 py-0.5 text-xs text-[#C81035]">
                  {inst.shifts.length} shifts
                </span>
              </div>
            </button>
          ))}

          {isAdmin && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createInstMut.mutate();
              }}
              className="rounded-2xl bg-white p-4 edrive-card-shadow space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
                  <UserPlus className="h-4 w-4 text-[#C81035]" /> Add Instructor
                </div>
                {unlinkedQ.data && unlinkedQ.data.length > 0 && (
                  <div className="inline-flex rounded-md border border-[#F2E9E5] bg-[#FFFDFC] p-0.5 text-[11px] font-medium">
                    <button
                      type="button"
                      onClick={() => setCreateMode('new')}
                      className={`rounded px-2 py-0.5 ${createMode === 'new' ? 'bg-white text-[#C81035] shadow-xs' : 'text-[#666666]'}`}
                    >
                      New
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreateMode('link')}
                      className={`rounded px-2 py-0.5 ${createMode === 'link' ? 'bg-white text-[#C81035] shadow-xs' : 'text-[#666666]'}`}
                    >
                      Link
                    </button>
                  </div>
                )}
              </div>

              {createMode === 'link' && unlinkedQ.data && unlinkedQ.data.length > 0 ? (
                <select
                  required
                  value={newInstForm.userId}
                  onChange={(e) => setNewInstForm((f) => ({ ...f, userId: e.target.value }))}
                  className="w-full rounded-lg border border-[#E6DCD7] px-3 py-2 text-sm"
                >
                  <option value="">Select unlinked instructor user…</option>
                  {unlinkedQ.data.map((u) => (
                    <option key={u.id} value={u.id}>{u.full_name} ({u.phone})</option>
                  ))}
                </select>
              ) : (
                <div className="space-y-2">
                  <input
                    required
                    placeholder="Full name"
                    value={newInstForm.fullName}
                    onChange={(e) => setNewInstForm((f) => ({ ...f, fullName: e.target.value }))}
                    className="w-full rounded-lg border border-[#E6DCD7] px-3 py-1.5 text-sm"
                  />
                  <input
                    required
                    placeholder="Phone number"
                    value={newInstForm.phone}
                    onChange={(e) => setNewInstForm((f) => ({ ...f, phone: e.target.value }))}
                    className="w-full rounded-lg border border-[#E6DCD7] px-3 py-1.5 text-sm"
                  />
                  <input
                    type="email"
                    placeholder="Email (optional)"
                    value={newInstForm.email}
                    onChange={(e) => setNewInstForm((f) => ({ ...f, email: e.target.value }))}
                    className="w-full rounded-lg border border-[#E6DCD7] px-3 py-1.5 text-sm"
                  />
                  <input
                    required
                    type="password"
                    minLength={6}
                    placeholder="Initial password (min 6 chars)"
                    value={newInstForm.password}
                    onChange={(e) => setNewInstForm((f) => ({ ...f, password: e.target.value }))}
                    className="w-full rounded-lg border border-[#E6DCD7] px-3 py-1.5 text-sm"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="Code (INST-03)"
                  value={newInstForm.employeeCode}
                  onChange={(e) => setNewInstForm((f) => ({ ...f, employeeCode: e.target.value }))}
                  className="rounded-lg border border-[#E6DCD7] px-3 py-1.5 text-sm"
                />
                <select
                  value={newInstForm.gender}
                  onChange={(e) => setNewInstForm((f) => ({ ...f, gender: e.target.value }))}
                  className="rounded-lg border border-[#E6DCD7] px-3 py-1.5 text-sm"
                >
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={createInstMut.isPending}
                className="w-full rounded-lg bg-[#C81035] px-3 py-2 text-sm font-medium text-white hover:bg-[#A30C2A] disabled:opacity-60"
              >
                Create Profile
              </button>
            </form>
          )}
        </div>

        <div className="space-y-6 lg:col-span-2">
          {activeInstructor && (
            <>
              <div className="rounded-2xl bg-white p-5 edrive-card-shadow space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-[#171717]">{activeInstructor.full_name}</h2>
                    <p className="text-xs text-[#666666]">
                      Licence: {activeInstructor.licence_number || '—'} · Expires: {activeInstructor.licence_expires_on || '—'}
                    </p>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => sickReassignMut.mutate(activeInstructor)}
                      disabled={sickReassignMut.isPending}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#C81035] px-3 py-2 text-xs font-semibold text-white hover:bg-[#A30C2A] disabled:opacity-60"
                    >
                      <AlertTriangle className="h-4 w-4" /> Mark Sick Today & Reassign
                    </button>
                  )}
                </div>

                {isAdmin && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-[#F5ECE8] pt-3">
                    <span className="text-xs font-medium text-[#666666]">Certified vehicle types:</span>
                    {['car', 'scooter'].map((vt) => {
                      const has = activeInstructor.vehicle_types.includes(vt);
                      return (
                        <button
                          key={vt}
                          type="button"
                          onClick={() => {
                            const next = has
                              ? activeInstructor.vehicle_types.filter((x) => x !== vt)
                              : [...activeInstructor.vehicle_types, vt];
                            if (next.length === 0) return;
                            toggleCertMut.mutate({ id: activeInstructor.id, vehicleTypes: next });
                          }}
                          className={`rounded-full px-3 py-1 text-xs font-medium capitalize border transition ${
                            has ? 'border-[#C81035] bg-[#C81035] text-white' : 'border-[#E6DCD7] bg-white text-[#666666]'
                          }`}
                        >
                          {vt}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="border-t border-[#F5ECE8] pt-4">
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#171717]">
                    <Clock className="h-4 w-4 text-[#C81035]" /> Weekly Shifts (IST)
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {activeInstructor.shifts.map((s) => (
                      <div key={s.id} className="flex items-center justify-between rounded-lg bg-[#FFFDFC] px-3 py-2 text-sm">
                        <div>
                          <span className="font-medium text-[#171717]">
                            {WEEKDAYS.find((w) => w.value === s.weekday)?.label}
                          </span>{' '}
                          <span className="text-[#666666]">
                            {s.start_time.slice(0, 5)}–{s.end_time.slice(0, 5)}
                          </span>
                          {s.label && <span className="ml-2 text-xs text-[#888888]">{s.label}</span>}
                        </div>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => delShiftMut.mutate(s.id)}
                            className="text-[#888888] hover:text-[#C81035]"
                            aria-label="Delete shift"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                    {activeInstructor.shifts.length === 0 && (
                      <p className="text-sm text-[#888888]">No shifts configured yet.</p>
                    )}
                  </div>

                  {isAdmin && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        addShiftMut.mutate();
                      }}
                      className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5"
                    >
                      <select
                        value={shiftForm.weekday}
                        onChange={(e) => setShiftForm((f) => ({ ...f, weekday: Number(e.target.value) }))}
                        className="rounded-lg border border-[#E6DCD7] px-2.5 py-2 text-sm"
                      >
                        {WEEKDAYS.map((w) => (
                          <option key={w.value} value={w.value}>{w.label}</option>
                        ))}
                      </select>
                      <input
                        type="time"
                        value={shiftForm.startTime}
                        onChange={(e) => setShiftForm((f) => ({ ...f, startTime: e.target.value }))}
                        className="rounded-lg border border-[#E6DCD7] px-2.5 py-2 text-sm"
                      />
                      <input
                        type="time"
                        value={shiftForm.endTime}
                        onChange={(e) => setShiftForm((f) => ({ ...f, endTime: e.target.value }))}
                        className="rounded-lg border border-[#E6DCD7] px-2.5 py-2 text-sm"
                      />
                      <input
                        placeholder="Label"
                        value={shiftForm.label}
                        onChange={(e) => setShiftForm((f) => ({ ...f, label: e.target.value }))}
                        className="rounded-lg border border-[#E6DCD7] px-2.5 py-2 text-sm"
                      />
                      <button
                        type="submit"
                        disabled={addShiftMut.isPending}
                        className="col-span-2 inline-flex items-center justify-center gap-1 rounded-lg bg-[#C81035] px-3 py-2 text-sm font-medium text-white hover:bg-[#A30C2A] sm:col-span-1"
                      >
                        <Plus className="h-4 w-4" /> Add
                      </button>
                    </form>
                  )}
                </div>
              </div>

              <div className="rounded-2xl bg-white p-5 edrive-card-shadow space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
                  <CalendarOff className="h-4 w-4 text-[#C81035]" /> Leave & Sick Days
                </div>

                {user?.role === 'instructor' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      timeOffMut.mutate();
                    }}
                    className="grid gap-2 sm:grid-cols-5"
                  >
                    <select
                      value={leaveForm.kind}
                      onChange={(e) => setLeaveForm((f) => ({ ...f, kind: e.target.value }))}
                      className="rounded-lg border border-[#E6DCD7] px-2.5 py-2 text-sm"
                    >
                      <option value="leave">Leave</option>
                      <option value="sick">Sick</option>
                      <option value="training">Training</option>
                      <option value="other">Other</option>
                    </select>
                    <input
                      type="date"
                      value={leaveForm.date}
                      onChange={(e) => setLeaveForm((f) => ({ ...f, date: e.target.value }))}
                      className="rounded-lg border border-[#E6DCD7] px-2.5 py-2 text-sm"
                    />
                    <input
                      type="time"
                      value={leaveForm.startTime}
                      onChange={(e) => setLeaveForm((f) => ({ ...f, startTime: e.target.value }))}
                      className="rounded-lg border border-[#E6DCD7] px-2.5 py-2 text-sm"
                    />
                    <input
                      type="time"
                      value={leaveForm.endTime}
                      onChange={(e) => setLeaveForm((f) => ({ ...f, endTime: e.target.value }))}
                      className="rounded-lg border border-[#E6DCD7] px-2.5 py-2 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={timeOffMut.isPending}
                      className="rounded-lg bg-[#171717] px-3 py-2 text-sm font-medium text-white hover:bg-[#A30C2A]"
                    >
                      Submit
                    </button>
                    <input
                      placeholder="Reason (optional)"
                      value={leaveForm.reason}
                      onChange={(e) => setLeaveForm((f) => ({ ...f, reason: e.target.value }))}
                      className="rounded-lg border border-[#E6DCD7] px-3 py-2 text-sm sm:col-span-5"
                    />
                  </form>
                )}

                <div className="divide-y divide-[#F5ECE8]">
                  {(timeOffQ.data || []).map((t) => (
                    <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                      <div>
                        <span className="font-medium text-[#171717]">{t.instructor_name}</span>
                        <span className="ml-2 rounded bg-[#F3EFED] px-1.5 py-0.5 text-xs capitalize text-[#666666]">{t.kind}</span>
                        <div className="text-xs text-[#666666]">
                          {formatDateIST(t.start_at)} → {formatDateIST(t.end_at)} {t.reason ? `· ${t.reason}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${
                            t.status === 'approved'
                              ? 'bg-[#E9F7EF] text-[#1D6F42]'
                              : t.status === 'rejected'
                              ? 'bg-[#FDE8EC] text-[#A30C2A]'
                              : 'bg-[#FCE6DC] text-[#9A3412]'
                          }`}
                        >
                          {t.status}
                        </span>
                        {isAdmin && t.status === 'pending' && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={decideTimeOffMut.isPending}
                              onClick={() => decideTimeOffMut.mutate({ id: t.id, status: 'approved' })}
                              className="inline-flex items-center gap-1 rounded-full border border-[#B7E4C7] bg-[#E9F7EF] px-2.5 py-1 text-xs font-semibold text-[#1D6F42] transition hover:bg-[#D5F0DF] disabled:opacity-50"
                              aria-label="Accept"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Accept
                            </button>
                            <button
                              type="button"
                              disabled={decideTimeOffMut.isPending}
                              onClick={() => decideTimeOffMut.mutate({ id: t.id, status: 'rejected' })}
                              className="inline-flex items-center gap-1 rounded-full border border-[#F3C5CE] bg-[#FDE8EC] px-2.5 py-1 text-xs font-semibold text-[#A30C2A] transition hover:bg-[#F5CBB8]/60 disabled:opacity-50"
                              aria-label="Reject"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Reject
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {(timeOffQ.data || []).length === 0 && (
                    <p className="py-3 text-sm text-[#888888]">No leave or sick days recorded.</p>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

