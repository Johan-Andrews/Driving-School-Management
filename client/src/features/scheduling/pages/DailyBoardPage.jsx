import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Car, CheckCircle2, History, UserX } from 'lucide-react';
import { useAuth } from '../../../app/auth/AuthContext.jsx';
import { formatDateIST } from '../../../shared/utils/format.js';
import {
  fetchChangeLog,
  fetchDailyBoard,
  markInstructorSick,
  reassignVehicle,
  updateLessonStatus,
} from '../api.js';

function todayIstDate() {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

function istDateToUtcSql(dateStr, hhmm) {
  const ms = Date.parse(`${dateStr}T${hhmm}:00Z`) - 330 * 60 * 1000;
  return new Date(ms).toISOString().replace('T', ' ').slice(0, 19);
}

export function DailyBoardPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'owner' || user?.role === 'office_staff';
  const qc = useQueryClient();

  const [date, setDate] = useState(todayIstDate());
  const [breakdownVehicleId, setBreakdownVehicleId] = useState('');
  const [banner, setBanner] = useState(null);

  const boardQ = useQuery({ queryKey: ['daily-board', date], queryFn: () => fetchDailyBoard(date) });
  const logsQ = useQuery({ queryKey: ['scheduling-changelog'], queryFn: () => fetchChangeLog() });

  const sickMut = useMutation({
    mutationFn: (instructorId) =>
      markInstructorSick(instructorId, {
        from: istDateToUtcSql(date, '00:00'),
        to: istDateToUtcSql(date, '23:59'),
        reason: `Sick on ${date} (7 AM board)`,
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['daily-board'] });
      qc.invalidateQueries({ queryKey: ['scheduling-changelog'] });
      setBanner({
        type: 'ok',
        text: `Instructor marked sick. Reassigned ${res.moved.length} lesson(s); ${res.unassigned.length} unassigned.`,
      });
    },
    onError: (err) => setBanner({ type: 'error', text: err.message }),
  });

  const vehicleMut = useMutation({
    mutationFn: (vehicleId) =>
      reassignVehicle(Number(vehicleId), {
        from: istDateToUtcSql(date, '00:00'),
        to: istDateToUtcSql(date, '23:59'),
        reason: `Breakdown reassignment on ${date}`,
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['daily-board'] });
      qc.invalidateQueries({ queryKey: ['scheduling-changelog'] });
      setBanner({
        type: 'ok',
        text: `Reassigned ${res.moved.length} lesson(s) to replacement vehicles; ${res.unassigned.length} need manual review.`,
      });
    },
    onError: (err) => setBanner({ type: 'error', text: err.message }),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }) => updateLessonStatus(id, status),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['daily-board'] });
      if (res.extraCharge?.invoice_no) {
        setBanner({
          type: 'ok',
          text: `Lesson updated. Extra lesson billed to invoice ${res.extraCharge.invoice_no}.`,
        });
      }
    },
    onError: (err) => setBanner({ type: 'error', text: err.message }),
  });

  const board = boardQ.data;
  const instructors = board?.instructors || [];
  const lessons = board?.lessons || [];
  const vehicles = board?.vehicles || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#171717]">Daily Board (7 AM Rush)</h1>
          <p className="text-sm text-[#666666]">Instructor × schedule view, at-risk alerts, one-click sick & breakdown reassignment.</p>
        </div>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="rounded-lg border border-[#E6DCD7] bg-white px-3 py-2 text-sm font-medium text-[#171717]"
        />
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

      {boardQ.isLoading ? (
        <div className="p-4 text-sm text-[#666666]">Loading daily board…</div>
      ) : boardQ.isError ? (
        <div className="rounded-lg bg-[#FDE8EC] p-4 text-sm text-[#A30C2A]">{boardQ.error.message}</div>
      ) : (
        <>
          {/* Summary KPI row */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-white p-4 edrive-card-shadow">
              <div className="text-xs font-medium text-[#666666]">Total Lessons</div>
              <div className="mt-1 text-2xl font-extrabold tracking-tight text-[#171717]">{lessons.length}</div>
            </div>
            <div className="rounded-2xl bg-white p-4 edrive-card-shadow">
              <div className="text-xs font-medium text-[#666666]">Active Instructors</div>
              <div className="mt-1 text-2xl font-extrabold tracking-tight text-[#171717]">{instructors.length}</div>
            </div>
            <div className={`rounded-xl border p-4 ${board.atRiskCount > 0 ? 'border-[#F3C5CE] bg-[#FDE8EC]' : 'border-[#F2E9E5] bg-white'}`}>
              <div className="text-xs font-medium text-[#666666]">At-Risk</div>
              <div className={`mt-1 text-2xl font-extrabold tracking-tight ${board.atRiskCount > 0 ? 'text-[#A30C2A]' : 'text-[#171717]'}`}>
                {board.atRiskCount}
              </div>
            </div>
            <div className="rounded-2xl bg-white p-4 edrive-card-shadow">
              <div className="text-xs font-medium text-[#666666]">Unassigned</div>
              <div className="mt-1 text-2xl font-extrabold tracking-tight text-[#171717]">{board.unassignedCount}</div>
            </div>
          </div>

          {/* Quick breakdown reassignment bar */}
          {isAdmin && vehicles.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#F5CBB8] bg-[#FCE6DC]/65 p-3 text-sm">
              <Car className="h-4 w-4 text-[#9A3412]" />
              <span className="font-medium text-[#9A3412]">Vehicle breakdown reassignment:</span>
              <select
                value={breakdownVehicleId}
                onChange={(e) => setBreakdownVehicleId(e.target.value)}
                className="rounded-lg border border-[#F5CBB8] bg-white px-2.5 py-1.5 text-sm"
              >
                <option value="">Select vehicle…</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>{v.fleet_no} ({v.vehicle_type})</option>
                ))}
              </select>
              <button
                type="button"
                disabled={!breakdownVehicleId || vehicleMut.isPending}
                onClick={() => vehicleMut.mutate(breakdownVehicleId)}
                className="rounded-lg bg-[#C81035] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#A30C2A] disabled:opacity-50"
              >
                Reassign Today&apos;s Lessons
              </button>
            </div>
          )}

          {/* Instructor Columns */}
          <div className="grid gap-4 md:grid-cols-2">
            {instructors.map((inst) => {
              const instLessons = lessons.filter((l) => l.instructor_id === inst.id);
              const isOff = inst.timeOff.length > 0;
              return (
                <div key={inst.id} className="rounded-2xl bg-white p-4 edrive-card-shadow space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-[#171717]">{inst.full_name}</div>
                      <div className="text-xs text-[#666666]">
                        {inst.shifts.length > 0
                          ? inst.shifts.map((s) => `${s.start_time.slice(0, 5)}–${s.end_time.slice(0, 5)}`).join(', ')
                          : 'Off shift today'}
                        {isOff && <span className="ml-2 font-semibold text-[#C81035]">· ON LEAVE/SICK</span>}
                      </div>
                    </div>
                    {isAdmin && !isOff && (
                      <button
                        type="button"
                        onClick={() => sickMut.mutate(inst.id)}
                        disabled={sickMut.isPending}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#F5CBB8] bg-[#FCE6DC]/65 px-2.5 py-1 text-xs font-medium text-[#9A3412] hover:bg-[#FCE6DC]"
                      >
                        <UserX className="h-3.5 w-3.5" /> Sick
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {instLessons.length === 0 ? (
                      <p className="rounded-lg bg-[#FFFDFC] px-3 py-2 text-xs text-[#888888]">No lessons scheduled.</p>
                    ) : (
                      instLessons.map((l) => (
                        <div
                          key={l.id}
                          className={`rounded-lg border p-3 text-sm ${
                            l.atRisk ? 'border-[#F3C5CE] bg-[#FDE8EC]' : 'border-[#F2E9E5] bg-[#FFFDFC]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="font-semibold text-[#171717]">
                              {l.startTimeIST}–{l.endTimeIST} · {l.learner_name}
                            </div>
                            <span className="rounded bg-white px-2 py-0.5 text-xs font-medium capitalize text-[#555555] border border-[#F2E9E5]">
                              {l.status.replace('_', ' ')}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#666666]">
                            <span>{l.fleet_no || l.simulator_name || 'No vehicle'}</span>
                            <span className="capitalize">· {l.kind.replace('_', ' ')}</span>
                            {l.lessons_included != null && (
                              <span className="text-[#C81035]">· {l.lessons_used}/{l.lessons_included}</span>
                            )}
                            {l.is_extra === 1 && <span className="rounded bg-[#FCE6DC] px-1.5 text-[#9A3412]">Extra</span>}
                          </div>
                          {l.atRisk && (
                            <div className="mt-1.5 flex items-center gap-1 text-xs font-medium text-[#A30C2A]">
                              <AlertTriangle className="h-3.5 w-3.5" /> {l.riskFlags.join(', ')}
                            </div>
                          )}
                          {['scheduled', 'confirmed', 'in_progress'].includes(l.status) && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => statusMut.mutate({ id: l.id, status: 'completed' })}
                                className="inline-flex items-center gap-1 rounded bg-[#1D6F42] px-2 py-1 text-xs font-medium text-white hover:bg-[#155734]"
                              >
                                <CheckCircle2 className="h-3 w-3" /> Complete
                              </button>
                              <button
                                type="button"
                                onClick={() => statusMut.mutate({ id: l.id, status: 'no_show' })}
                                className="rounded border border-[#F3C5CE] bg-white px-2 py-1 text-xs font-medium text-[#A30C2A] hover:bg-[#FDE8EC]"
                              >
                                No-show
                              </button>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Change log */}
          <div className="rounded-2xl bg-white p-5 edrive-card-shadow space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
              <History className="h-4 w-4 text-[#C81035]" /> Recent Lesson Changes
            </div>
            {(logsQ.data || []).length === 0 ? (
              <p className="text-sm text-[#888888]">No reschedules, swaps, or cancellations logged yet.</p>
            ) : (
              <div className="divide-y divide-[#F5ECE8] text-xs">
                {logsQ.data.slice(0, 12).map((log) => (
                  <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div>
                      <span className="font-semibold capitalize text-[#171717]">{log.change_type.replace('_', ' ')}</span>
                      <span className="ml-2 text-[#666666]">Lesson #{log.lesson_id} ({log.learner_name})</span>
                      {log.reason && <span className="ml-2 text-[#666666]">— {log.reason}</span>}
                    </div>
                    <span className="text-[#888888]">{formatDateIST(log.changed_at)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

