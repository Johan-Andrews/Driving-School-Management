import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckSquare, Monitor, Plus, Users } from 'lucide-react';
import { useAuth } from '../../../app/auth/AuthContext.jsx';
import { formatDateIST } from '../../../shared/utils/format.js';
import {
  createClassSession,
  createSimulator,
  fetchClassDetail,
  fetchClasses,
  fetchSchedulingMeta,
  fetchSimulators,
  markClassAttendance,
  toggleSimulator,
} from '../api.js';

function todayIstDate() {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

function istDateToUtcSql(dateStr, hhmm) {
  const ms = Date.parse(`${dateStr}T${hhmm}:00Z`) - 330 * 60 * 1000;
  return new Date(ms).toISOString().replace('T', ' ').slice(0, 19);
}

export function ClassesAndSimPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'owner' || user?.role === 'office_staff';
  const isStaff = isAdmin || user?.role === 'instructor';
  const qc = useQueryClient();

  const [simName, setSimName] = useState('');
  const [selectedClassId, setSelectedClassId] = useState(null);
  const [classForm, setClassForm] = useState({
    title: '',
    vehicleType: 'car',
    date: todayIstDate(),
    startTime: '10:00',
    endTime: '11:00',
    room: 'Room A',
    capacity: 20,
  });
  const [banner, setBanner] = useState(null);

  const metaQ = useQuery({ queryKey: ['scheduling-meta'], queryFn: fetchSchedulingMeta });
  const simsQ = useQuery({ queryKey: ['simulators'], queryFn: fetchSimulators });
  const classesQ = useQuery({ queryKey: ['class-sessions'], queryFn: fetchClasses });
  const detailQ = useQuery({
    queryKey: ['class-detail', selectedClassId],
    queryFn: () => fetchClassDetail(selectedClassId),
    enabled: Boolean(selectedClassId && isStaff),
  });

  const addSimMut = useMutation({
    mutationFn: () => createSimulator({ name: simName }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['simulators'] });
      setSimName('');
      setBanner({ type: 'ok', text: 'Simulator station added.' });
    },
    onError: (err) => setBanner({ type: 'error', text: err.message }),
  });

  const toggleSimMut = useMutation({
    mutationFn: ({ id, isActive }) => toggleSimulator(id, isActive),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['simulators'] }),
    onError: (err) => setBanner({ type: 'error', text: err.message }),
  });

  const createClassMut = useMutation({
    mutationFn: () =>
      createClassSession({
        title: classForm.title,
        vehicleType: classForm.vehicleType || null,
        startAt: istDateToUtcSql(classForm.date, classForm.startTime),
        endAt: istDateToUtcSql(classForm.date, classForm.endTime),
        room: classForm.room || null,
        capacity: Number(classForm.capacity),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['class-sessions'] });
      setClassForm((f) => ({ ...f, title: '' }));
      setBanner({ type: 'ok', text: 'Group theory class scheduled.' });
    },
    onError: (err) => setBanner({ type: 'error', text: err.message }),
  });

  const attendanceMut = useMutation({
    mutationFn: ({ sessionId, learnerId, attended }) =>
      markClassAttendance(sessionId, [{ learnerId, attended }]),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['class-detail', selectedClassId] });
      qc.invalidateQueries({ queryKey: ['class-sessions'] });
    },
    onError: (err) => setBanner({ type: 'error', text: err.message }),
  });

  const learners = metaQ.data?.learners || [];
  const attendanceMap = new Map(
    (detailQ.data?.attendance || []).map((a) => [a.learner_id, Boolean(a.attended)])
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#171717]">Group Theory Classes & Simulators</h1>
        <p className="text-sm text-[#666666]">Manage road-signs/theory sessions, attendance, and simulator stations.</p>
      </div>

      {banner && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-2.5 text-sm ${
            banner.type === 'error' ? 'border-[#F3C5CE] bg-[#FDE8EC] text-[#A30C2A]' : 'border-[#B7E4C7] bg-[#E9F7EF] text-[#1D6F42]'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="font-semibold">×</button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Group Theory Classes */}
        <div className="space-y-4 lg:col-span-2">
          <div className="rounded-2xl bg-white p-5 edrive-card-shadow space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
              <Users className="h-4 w-4 text-[#C81035]" /> Theory Class Sessions
            </div>

            {isAdmin && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  createClassMut.mutate();
                }}
                className="grid gap-2 rounded-lg bg-[#FFFDFC] p-3 sm:grid-cols-4"
              >
                <input
                  required
                  placeholder="Class title (e.g. Road Signs)"
                  value={classForm.title}
                  onChange={(e) => setClassForm((f) => ({ ...f, title: e.target.value }))}
                  className="rounded-lg border border-[#E6DCD7] bg-white px-3 py-2 text-sm sm:col-span-2"
                />
                <input
                  type="date"
                  value={classForm.date}
                  onChange={(e) => setClassForm((f) => ({ ...f, date: e.target.value }))}
                  className="rounded-lg border border-[#E6DCD7] bg-white px-3 py-2 text-sm"
                />
                <input
                  placeholder="Room"
                  value={classForm.room}
                  onChange={(e) => setClassForm((f) => ({ ...f, room: e.target.value }))}
                  className="rounded-lg border border-[#E6DCD7] bg-white px-3 py-2 text-sm"
                />
                <input
                  type="time"
                  value={classForm.startTime}
                  onChange={(e) => setClassForm((f) => ({ ...f, startTime: e.target.value }))}
                  className="rounded-lg border border-[#E6DCD7] bg-white px-3 py-2 text-sm"
                />
                <input
                  type="time"
                  value={classForm.endTime}
                  onChange={(e) => setClassForm((f) => ({ ...f, endTime: e.target.value }))}
                  className="rounded-lg border border-[#E6DCD7] bg-white px-3 py-2 text-sm"
                />
                <select
                  value={classForm.vehicleType}
                  onChange={(e) => setClassForm((f) => ({ ...f, vehicleType: e.target.value }))}
                  className="rounded-lg border border-[#E6DCD7] bg-white px-3 py-2 text-sm"
                >
                  <option value="car">Car</option>
                  <option value="scooter">Scooter</option>
                  <option value="">Both</option>
                </select>
                <button
                  type="submit"
                  disabled={createClassMut.isPending}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#C81035] px-3 py-2 text-sm font-medium text-white hover:bg-[#A30C2A]"
                >
                  <Plus className="h-4 w-4" /> Schedule
                </button>
              </form>
            )}

            <div className="divide-y divide-[#F5ECE8]">
              {(classesQ.data || []).map((c) => (
                <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <div>
                    <div className="font-semibold text-[#171717]">{c.title}</div>
                    <div className="text-xs text-[#666666]">
                      {formatDateIST(c.start_at)} · {c.room || 'TBD'} · Attended {c.attended_count}/{c.capacity}
                    </div>
                  </div>
                  {isStaff && (
                    <button
                      type="button"
                      onClick={() => setSelectedClassId(c.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E6DCD7] px-3 py-1.5 text-xs font-medium text-[#555555] hover:bg-[#FFFDFC]"
                    >
                      <CheckSquare className="h-3.5 w-3.5" /> Attendance
                    </button>
                  )}
                </div>
              ))}
              {(classesQ.data || []).length === 0 && (
                <p className="py-3 text-sm text-[#888888]">No theory classes scheduled yet.</p>
              )}
            </div>
          </div>

          {selectedClassId && detailQ.data && isStaff && (
            <div className="rounded-2xl border border-[#F3C5CE] bg-white p-5 edrive-card-shadow space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-[#171717]">Attendance — {detailQ.data.title}</h2>
                <button type="button" onClick={() => setSelectedClassId(null)} className="text-xs text-[#666666] hover:text-[#171717]">
                  Close
                </button>
              </div>
              <div className="divide-y divide-[#F5ECE8]">
                {learners.map((lr) => {
                  const isPresent = attendanceMap.get(lr.id) === true;
                  return (
                    <div key={lr.id} className="flex items-center justify-between py-2 text-sm">
                      <span>{lr.full_name} <span className="text-xs text-[#888888]">({lr.phone})</span></span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => attendanceMut.mutate({ sessionId: selectedClassId, learnerId: lr.id, attended: true })}
                          className={`rounded px-2.5 py-1 text-xs font-medium ${
                            isPresent ? 'bg-[#1D6F42] text-white' : 'border border-[#E6DCD7] text-[#666666]'
                          }`}
                        >
                          Present
                        </button>
                        <button
                          type="button"
                          onClick={() => attendanceMut.mutate({ sessionId: selectedClassId, learnerId: lr.id, attended: false })}
                          className={`rounded px-2.5 py-1 text-xs font-medium ${
                            attendanceMap.has(lr.id) && !isPresent ? 'bg-[#A30C2A] text-white' : 'border border-[#E6DCD7] text-[#666666]'
                          }`}
                        >
                          Absent
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Simulator Stations */}
        <div className="rounded-2xl bg-white p-5 edrive-card-shadow space-y-4 h-fit">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
            <Monitor className="h-4 w-4 text-[#C81035]" /> Simulator Stations
          </div>

          {isAdmin && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!simName.trim()) return;
                addSimMut.mutate();
              }}
              className="flex gap-2"
            >
              <input
                placeholder="e.g. Sim 1"
                value={simName}
                onChange={(e) => setSimName(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-[#E6DCD7] px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={addSimMut.isPending}
                className="rounded-lg bg-[#C81035] px-3 py-2 text-sm font-medium text-white hover:bg-[#A30C2A]"
              >
                Add
              </button>
            </form>
          )}

          <div className="space-y-2">
            {(simsQ.data || []).map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-lg bg-[#FFFDFC] px-3 py-2 text-sm">
                <span className="font-medium text-[#171717]">{s.name}</span>
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => toggleSimMut.mutate({ id: s.id, isActive: !s.is_active })}
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      s.is_active ? 'bg-[#E9F7EF] text-[#1D6F42]' : 'bg-[#F3EFED] text-[#666666]'
                    }`}
                  >
                    {s.is_active ? 'Active' : 'Off'}
                  </button>
                ) : (
                  <span className="text-xs text-[#666666]">{s.is_active ? 'Available' : 'Offline'}</span>
                )}
              </div>
            ))}
            {(simsQ.data || []).length === 0 && (
              <p className="text-sm text-[#888888]">No simulator stations added yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

