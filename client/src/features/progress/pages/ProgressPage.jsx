import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, CheckCircle2, Lock, NotebookPen, Star } from 'lucide-react';
import { useAuth } from '../../../app/auth/AuthContext.jsx';
import { formatDateIST } from '../../../shared/utils/format.js';
import {
  fetchAccessibleLearners,
  fetchLearnerProgress,
  fetchPendingNotes,
  fetchSkills,
  saveLessonNote,
} from '../api.js';

function RatingButtons({ value, onChange }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          className={`h-9 w-9 rounded-lg text-sm font-bold transition active:scale-95 ${
            value === n
              ? 'bg-[#C81035] text-white shadow-sm'
              : 'border border-[#E6DCD7] bg-white text-[#555555] hover:bg-[#FFFDFC]'
          }`}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

export function ProgressPage() {
  const { user } = useAuth();
  const isStaff = ['owner', 'office_staff', 'instructor'].includes(user?.role);
  const qc = useQueryClient();

  const [selectedLearnerId, setSelectedLearnerId] = useState('');
  const [selectedLessonId, setSelectedLessonId] = useState('');
  const [learnerQuery, setLearnerQuery] = useState('');
  const [learnerPage, setLearnerPage] = useState(1);
  const [lessonQuery, setLessonQuery] = useState('');
  const [lessonPage, setLessonPage] = useState(1);
  const listPageSize = 5;
  const [noteForm, setNoteForm] = useState({
    summary: '',
    overallRating: 4,
    homework: '',
    privateNote: '',
    markCompleted: true,
    scores: {},
  });
  const [banner, setBanner] = useState(null);

  const learnersQ = useQuery({ queryKey: ['progress-learners'], queryFn: fetchAccessibleLearners });
  const learners = learnersQ.data || [];
  const activeLearnerId = selectedLearnerId || (learners[0] ? String(learners[0].id) : '');

  const progressQ = useQuery({
    queryKey: ['learner-progress', activeLearnerId],
    queryFn: () => fetchLearnerProgress(activeLearnerId),
    enabled: Boolean(activeLearnerId),
  });

  const pendingQ = useQuery({
    queryKey: ['progress-pending-notes'],
    queryFn: fetchPendingNotes,
    enabled: isStaff,
  });

  const pendingLessons = pendingQ.data || [];
  const activeLesson = pendingLessons.find((l) => String(l.id) === selectedLessonId) || null;
  const skillsQ = useQuery({
    queryKey: ['progress-skills', activeLesson?.vehicle_type || 'car'],
    queryFn: () => fetchSkills(activeLesson?.vehicle_type || undefined),
    enabled: isStaff,
  });

  const saveMut = useMutation({
    mutationFn: () => {
      const skillScores = Object.entries(noteForm.scores)
        .filter(([, rating]) => rating >= 1 && rating <= 5)
        .map(([skillId, rating]) => ({ skillId: Number(skillId), rating }));
      return saveLessonNote(Number(selectedLessonId), {
        summary: noteForm.summary || undefined,
        overallRating: noteForm.overallRating,
        homework: noteForm.homework || undefined,
        privateNote: noteForm.privateNote || undefined,
        markCompleted: noteForm.markCompleted,
        skillScores,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['progress-pending-notes'] });
      qc.invalidateQueries({ queryKey: ['learner-progress'] });
      qc.invalidateQueries({ queryKey: ['daily-board'] });
      setSelectedLessonId('');
      setNoteForm({ summary: '', overallRating: 4, homework: '', privateNote: '', markCompleted: true, scores: {} });
      setBanner({ type: 'ok', text: 'Post-lesson note & skill scores saved.' });
    },
    onError: (err) => setBanner({ type: 'error', text: err.message }),
  });

  const progress = progressQ.data;
  const skills = skillsQ.data || [];

  const sortedLearners = useMemo(
    () => [...learners].sort((a, b) => (a.full_name || '').localeCompare(b.full_name || '')),
    [learners]
  );
  const filteredLearners = useMemo(() => {
    const normalized = learnerQuery.trim().toLowerCase();
    return sortedLearners.filter((learner) =>
      !normalized ||
      learner.full_name?.toLowerCase().includes(normalized) ||
      learner.phone?.toLowerCase().includes(normalized)
    );
  }, [sortedLearners, learnerQuery]);
  const learnerPageCount = Math.max(1, Math.ceil(filteredLearners.length / listPageSize));
  const pagedLearners = filteredLearners.slice((learnerPage - 1) * listPageSize, learnerPage * listPageSize);

  const sortedLessons = useMemo(
    () => [...pendingLessons].sort((a, b) => String(a.start_at).localeCompare(String(b.start_at))),
    [pendingLessons]
  );
  const filteredLessons = useMemo(() => {
    const normalized = lessonQuery.trim().toLowerCase();
    return sortedLessons.filter((lesson) =>
      !normalized ||
      lesson.learner_name?.toLowerCase().includes(normalized) ||
      lesson.fleet_no?.toLowerCase().includes(normalized)
    );
  }, [sortedLessons, lessonQuery]);
  const lessonPageCount = Math.max(1, Math.ceil(filteredLessons.length / listPageSize));
  const pagedLessons = filteredLessons.slice((lessonPage - 1) * listPageSize, lessonPage * listPageSize);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#171717]">Progress & Lesson Notes</h1>
          <p className="text-sm text-[#666666]">
            Skill ratings (1–5), course countdown, and homework. Private instructor notes are staff-only.
          </p>
        </div>
        {learners.length > 1 && (
          <div className="w-full max-w-sm rounded-xl border border-[#E6DCD7] bg-white p-3">
            <input
              value={learnerQuery}
              onChange={(event) => { setLearnerQuery(event.target.value); setLearnerPage(1); }}
              placeholder="Search learner name or phone"
              className="w-full rounded-lg border border-[#E6DCD7] px-3 py-2 text-sm"
            />
            <div className="mt-2 max-h-44 space-y-1 overflow-y-auto">
              {pagedLearners.map((learner) => (
                <button
                  key={learner.id}
                  type="button"
                  onClick={() => setSelectedLearnerId(String(learner.id))}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm ${String(learner.id) === activeLearnerId ? 'bg-[#171717] text-white' : 'hover:bg-[#FFF3EC]'}`}
                >
                  <span className="font-medium">{learner.full_name}</span>
                  {learner.phone && <span className="text-xs opacity-70">{learner.phone}</span>}
                </button>
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-[#F2E9E5] pt-2">
              <span className="text-xs text-[#666666]">{filteredLearners.length === 0 ? '0 of 0' : `${learnerPage} of ${learnerPageCount}`}</span>
              <div className="flex gap-1">
                <button type="button" disabled={learnerPage <= 1} onClick={() => setLearnerPage((page) => Math.max(1, page - 1))} className="rounded-lg border px-2 py-1 text-xs disabled:opacity-40">Previous</button>
                <button type="button" disabled={learnerPage >= learnerPageCount} onClick={() => setLearnerPage((page) => Math.min(learnerPageCount, page + 1))} className="rounded-lg border px-2 py-1 text-xs disabled:opacity-40">Next</button>
              </div>
            </div>
          </div>
        )}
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

      {/* Mobile-first Post-lesson Note Writer (Staff / Instructor) */}
      {isStaff && (
        <div className="rounded-2xl border border-[#F3C5CE] bg-white p-5 edrive-card-shadow space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#171717]">
            <NotebookPen className="h-4 w-4 text-[#C81035]" /> Write Post-Lesson Note
          </div>

          <div className="rounded-xl border border-[#E6DCD7] bg-[#FFFDFC] p-3">
            <input
              value={lessonQuery}
              onChange={(event) => { setLessonQuery(event.target.value); setLessonPage(1); }}
              placeholder="Search pending lesson by learner or vehicle"
              className="w-full rounded-lg border border-[#E6DCD7] px-3 py-2 text-sm"
            />
            <div className="mt-2 max-h-52 space-y-1 overflow-y-auto">
              {filteredLessons.length === 0 ? (
                <p className="px-2 py-3 text-sm text-[#888888]">No matching pending lessons.</p>
              ) : pagedLessons.map((lesson) => (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => setSelectedLessonId(String(lesson.id))}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm ${String(lesson.id) === selectedLessonId ? 'bg-[#171717] text-white' : 'hover:bg-[#FCE6DC]/60'}`}
                >
                  <span className="font-medium">{lesson.learner_name}</span>
                  <span className="text-xs opacity-70">{formatDateIST(lesson.start_at)} · {lesson.fleet_no || lesson.kind}</span>
                </button>
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-[#F2E9E5] pt-2">
              <span className="text-xs text-[#666666]">{filteredLessons.length === 0 ? '0 of 0' : `${lessonPage} of ${lessonPageCount}`}</span>
              <div className="flex gap-1">
                <button type="button" disabled={lessonPage <= 1} onClick={() => setLessonPage((page) => Math.max(1, page - 1))} className="rounded-lg border px-2 py-1 text-xs disabled:opacity-40">Previous</button>
                <button type="button" disabled={lessonPage >= lessonPageCount} onClick={() => setLessonPage((page) => Math.min(lessonPageCount, page + 1))} className="rounded-lg border px-2 py-1 text-xs disabled:opacity-40">Next</button>
              </div>
            </div>
          </div>

          {activeLesson && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMut.mutate();
              }}
              className="space-y-4 border-t border-[#F5ECE8] pt-4"
            >
              <div>
                <div className="mb-1.5 text-xs font-semibold text-[#666666]">Overall lesson rating</div>
                <RatingButtons
                  value={noteForm.overallRating}
                  onChange={(n) => setNoteForm((f) => ({ ...f, overallRating: n }))}
                />
              </div>

              <label className="block text-xs font-semibold text-[#666666]">
                What was practised (visible to learner & parent)
                <textarea
                  rows={2}
                  value={noteForm.summary}
                  onChange={(e) => setNoteForm((f) => ({ ...f, summary: e.target.value }))}
                  placeholder="e.g. Clutch control, smooth gear changes, mirror checks."
                  className="mt-1 w-full rounded-lg border border-[#E6DCD7] px-3 py-2 text-sm font-normal text-[#171717]"
                />
              </label>

              <label className="block text-xs font-semibold text-[#666666]">
                Homework / next focus
                <input
                  value={noteForm.homework}
                  onChange={(e) => setNoteForm((f) => ({ ...f, homework: e.target.value }))}
                  placeholder="e.g. Practice parallel parking cues"
                  className="mt-1 w-full rounded-lg border border-[#E6DCD7] px-3 py-2 text-sm font-normal text-[#171717]"
                />
              </label>

              <label className="block text-xs font-semibold text-[#9A3412]">
                <span className="inline-flex items-center gap-1"><Lock className="h-3.5 w-3.5" /> Private Staff Note (never shown to learner/parent)</span>
                <textarea
                  rows={2}
                  value={noteForm.privateNote}
                  onChange={(e) => setNoteForm((f) => ({ ...f, privateNote: e.target.value }))}
                  placeholder="Internal handover notes for instructors & office"
                  className="mt-1 w-full rounded-lg border border-[#F5CBB8] bg-[#FCE6DC]/35 px-3 py-2 text-sm font-normal text-[#171717]"
                />
              </label>

              <div>
                <div className="mb-2 text-xs font-semibold text-[#666666]">Rate skills (1 = needs work, 5 = test-ready)</div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {skills.map((sk) => (
                    <div key={sk.id} className="flex items-center justify-between gap-2 rounded-lg bg-[#FFFDFC] px-3 py-2">
                      <span className="text-xs font-medium text-[#171717]">{sk.name}</span>
                      <RatingButtons
                        value={noteForm.scores[sk.id] || 0}
                        onChange={(n) => setNoteForm((f) => ({ ...f, scores: { ...f.scores, [sk.id]: n } }))}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <label className="inline-flex items-center gap-2 text-sm text-[#555555]">
                  <input
                    type="checkbox"
                    checked={noteForm.markCompleted}
                    onChange={(e) => setNoteForm((f) => ({ ...f, markCompleted: e.target.checked }))}
                    className="rounded border-[#E6DCD7] text-[#C81035]"
                  />
                  Mark lesson completed
                </label>
                <button
                  type="submit"
                  disabled={saveMut.isPending}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#C81035] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#A30C2A] disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" /> Save Note
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Learner Progress View */}
      {progressQ.isLoading ? (
        <div className="p-4 text-sm text-[#666666]">Loading progress…</div>
      ) : progressQ.isError ? (
        <div className="rounded-lg bg-[#FDE8EC] p-4 text-sm text-[#A30C2A]">{progressQ.error.message}</div>
      ) : progress ? (
        <div className="space-y-6">
          {/* Course Countdown */}
          <div className="grid gap-4 sm:grid-cols-2">
            {progress.enrollments.map((en) => {
              const total = en.lessons_included || 0;
              const used = en.lessons_used || 0;
              const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
              return (
                <div key={en.enrollment_id} className="rounded-2xl bg-white p-5 edrive-card-shadow">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#171717]">{en.course_name}</span>
                    <span className="rounded-full bg-[#FDE8EC] px-2.5 py-0.5 text-xs font-medium capitalize text-[#C81035]">
                      {en.status}
                    </span>
                  </div>
                  <div className="mt-3 text-2xl font-extrabold tracking-tight text-[#171717]">
                    {used} <span className="text-base font-normal text-[#666666]">of {total || '∞'} lessons used</span>
                  </div>
                  {total > 0 && (
                    <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#F3EFED]">
                      <div className="h-full rounded-full bg-[#C81035] transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  )}
                  <div className="mt-2 flex flex-wrap gap-3 text-xs text-[#666666]">
                    <span>Remaining: {en.lessons_remaining ?? '—'}</span>
                    <span>Booked ahead: {en.lessons_booked_ahead}</span>
                    {en.extra_lessons_taken > 0 && (
                      <span className="font-medium text-[#9A3412]">Extra taken: {en.extra_lessons_taken}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Latest Skill Ratings */}
          <div className="rounded-2xl bg-white p-5 edrive-card-shadow space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
              <Award className="h-4 w-4 text-[#C81035]" /> Latest Skill Scores — {progress.learner.full_name}
            </div>
            {progress.skills.length === 0 ? (
              <p className="text-sm text-[#888888]">No skills assessed yet.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {progress.skills.map((s) => (
                  <div key={s.skill_id} className="rounded-lg border border-[#F2E9E5] bg-[#FFFDFC] p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#171717]">{s.skill_name}</span>
                      <span className="inline-flex items-center gap-0.5 rounded bg-[#C81035] px-2 py-0.5 text-xs font-bold text-white">
                        <Star className="h-3 w-3 fill-current" /> {s.rating}/5
                      </span>
                    </div>
                    {s.comment && <p className="mt-1 text-xs text-[#666666]">{s.comment}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Lesson Notes History */}
          <div className="rounded-2xl bg-white p-5 edrive-card-shadow space-y-3">
            <div className="text-sm font-semibold text-[#171717]">Lesson Notes History</div>
            {progress.lessonNotes.length === 0 ? (
              <p className="text-sm text-[#888888]">No lesson notes recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {progress.lessonNotes.map((n) => (
                  <div key={n.lesson_id} className="rounded-lg border border-[#F2E9E5] p-4 space-y-2 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-[#171717]">
                        {formatDateIST(n.start_at)} · {n.instructor_name || 'Instructor'} {n.fleet_no ? `(${n.fleet_no})` : ''}
                      </div>
                      {n.overall_rating && (
                        <span className="rounded-full bg-[#E9F7EF] px-2.5 py-0.5 text-xs font-semibold text-[#1D6F42]">
                          Rating {n.overall_rating}/5
                        </span>
                      )}
                    </div>
                    {n.summary && <p className="text-[#555555]">{n.summary}</p>}
                    {n.homework && (
                      <p className="text-xs text-[#C81035]"><span className="font-semibold">Homework:</span> {n.homework}</p>
                    )}
                    {isStaff && n.private_note && (
                      <p className="flex items-start gap-1.5 rounded bg-[#FCE6DC]/65 px-2.5 py-1.5 text-xs text-[#9A3412]">
                        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span><span className="font-semibold">Private staff note:</span> {n.private_note}</span>
                      </p>
                    )}
                    {n.skill_scores.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {n.skill_scores.map((sc) => (
                          <span key={sc.skill_id} className="rounded bg-[#F3EFED] px-2 py-0.5 text-xs text-[#555555]">
                            {sc.skill_name}: <strong>{sc.rating}/5</strong>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

