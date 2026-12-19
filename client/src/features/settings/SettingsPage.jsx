import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Save } from 'lucide-react';
import { createCourse, fetchAdminCourses, fetchSettings, updateCourse, updateSetting } from './api.js';
import {
  Badge,
  Button,
  Card,
  ErrorBanner,
  Field,
  LoadingSpinner,
  Modal,
  PageHeader,
  inputClass,
} from '../../shared/ui/index.jsx';
import { formatRupees } from '../../shared/utils/format.js';

export function SettingsPage() {
  const qc = useQueryClient();
  const [drafts, setDrafts] = useState({});
  const [savedKey, setSavedKey] = useState('');
  const [showCourseModal, setShowCourseModal] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [cForm, setCForm] = useState({
    code: '',
    name: '',
    vehicleType: 'car',
    pricing: 'package',
    priceRupees: '',
    lessonsIncluded: '20',
    lessonMinutes: '45',
    extraLessonRupees: '450',
    isActive: true,
  });
  const [modalError, setModalError] = useState('');

  const { data: settings = [], isLoading: loadingSettings, error: errSettings } = useQuery({
    queryKey: ['settings'],
    queryFn: fetchSettings,
  });
  const { data: courses = [], isLoading: loadingCourses, error: errCourses } = useQuery({
    queryKey: ['admin-courses'],
    queryFn: fetchAdminCourses,
  });

  const settingMut = useMutation({
    mutationFn: ({ key, value, description }) => updateSetting(key, { value, description }),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ['settings'] });
      setSavedKey(vars.key);
      setTimeout(() => setSavedKey(''), 2000);
    },
  });

  const courseMut = useMutation({
    mutationFn: (payload) =>
      editingCourse ? updateCourse(editingCourse.id, payload) : createCourse(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-courses'] });
      qc.invalidateQueries({ queryKey: ['public-courses'] });
      setShowCourseModal(false);
      setEditingCourse(null);
      setModalError('');
    },
    onError: (err) => setModalError(err.message),
  });

  function openNewCourse() {
    setEditingCourse(null);
    setCForm({
      code: '',
      name: '',
      vehicleType: 'car',
      pricing: 'package',
      priceRupees: '',
      lessonsIncluded: '20',
      lessonMinutes: '45',
      extraLessonRupees: '450',
      isActive: true,
    });
    setModalError('');
    setShowCourseModal(true);
  }

  function openEditCourse(c) {
    setEditingCourse(c);
    setCForm({
      code: c.code,
      name: c.name,
      vehicleType: c.vehicle_type,
      pricing: c.pricing,
      priceRupees: String(c.price_paise / 100),
      lessonsIncluded: c.lessons_included != null ? String(c.lessons_included) : '',
      lessonMinutes: String(c.lesson_minutes),
      extraLessonRupees: c.extra_lesson_price_paise != null ? String(c.extra_lesson_price_paise / 100) : '',
      isActive: Boolean(c.is_active),
    });
    setModalError('');
    setShowCourseModal(true);
  }

  function submitCourse(e) {
    e.preventDefault();
    courseMut.mutate({
      code: cForm.code,
      name: cForm.name,
      vehicleType: cForm.vehicleType,
      pricing: cForm.pricing,
      pricePaise: Math.round(Number(cForm.priceRupees || 0) * 100),
      lessonsIncluded: cForm.pricing === 'per_lesson' || !cForm.lessonsIncluded ? null : Number(cForm.lessonsIncluded),
      lessonMinutes: Number(cForm.lessonMinutes),
      extraLessonPricePaise: cForm.extraLessonRupees ? Math.round(Number(cForm.extraLessonRupees) * 100) : null,
      isActive: cForm.isActive,
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="School Settings & Courses"
        subtitle="Business rules and pricing (changes apply to new enrollments only)."
      />

      <ErrorBanner error={errSettings || errCourses || settingMut.error} />

      <Card>
        <h2 className="mb-3 text-base font-semibold text-[#171717]">Business Rule Settings</h2>
        {loadingSettings ? (
          <LoadingSpinner />
        ) : (
          <div className="space-y-3">
            {settings.map((s) => {
              const value = drafts[s.key] !== undefined ? drafts[s.key] : s.value;
              return (
                <div key={s.key} className="grid gap-2 border-b border-[#F5ECE8] pb-3 last:border-b-0 sm:grid-cols-12 sm:items-center">
                  <div className="sm:col-span-5">
                    <div className="font-mono text-xs font-semibold text-[#171717]">{s.key}</div>
                    {s.description && <div className="text-xs text-[#666666]">{s.description}</div>}
                  </div>
                  <div className="sm:col-span-5">
                    <input
                      type="text"
                      value={value}
                      onChange={(e) => setDrafts((d) => ({ ...d, [s.key]: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2 sm:col-span-2">
                    <Button
                      size="sm"
                      variant={savedKey === s.key ? 'secondary' : 'primary'}
                      onClick={() => settingMut.mutate({ key: s.key, value, description: s.description })}
                    >
                      <Save className="h-3.5 w-3.5" />
                      {savedKey === s.key ? 'Saved' : 'Save'}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#171717]">Courses & Pricing</h2>
          <Button size="sm" onClick={openNewCourse}>
            <Plus className="h-3.5 w-3.5" /> Add Course
          </Button>
        </div>
        {loadingCourses ? (
          <LoadingSpinner />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="border-b border-[#F2E9E5] bg-[#FFFDFC] text-xs font-semibold uppercase text-[#666666]">
                <tr>
                  <th className="px-3 py-2.5">Course</th>
                  <th className="px-3 py-2.5">Vehicle</th>
                  <th className="px-3 py-2.5">Price</th>
                  <th className="px-3 py-2.5">Structure</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5ECE8]">
                {courses.map((c) => (
                  <tr key={c.id}>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-[#171717]">{c.name}</div>
                      <div className="font-mono text-xs text-[#666666]">{c.code}</div>
                    </td>
                    <td className="px-3 py-2.5 capitalize text-[#666666]">{c.vehicle_type}</td>
                    <td className="px-3 py-2.5 font-medium text-[#171717]">{formatRupees(c.price_paise)}</td>
                    <td className="px-3 py-2.5 text-xs text-[#666666]">
                      {c.lessons_included ? `${c.lessons_included} × ${c.lesson_minutes} min` : `Per ${c.lesson_minutes} min`}
                      {c.extra_lesson_price_paise != null ? ` (Extra: ${formatRupees(c.extra_lesson_price_paise)})` : ''}
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge color={c.is_active ? 'emerald' : 'slate'}>{c.is_active ? 'Active' : 'Inactive'}</Badge>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Button size="sm" variant="secondary" onClick={() => openEditCourse(c)}>
                        Edit
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={showCourseModal} onClose={() => setShowCourseModal(false)} title={editingCourse ? 'Edit Course' : 'Add Course'}>
        <ErrorBanner error={modalError} />
        <form onSubmit={submitCourse} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Code" required>
              <input
                type="text"
                required
                value={cForm.code}
                onChange={(e) => setCForm((f) => ({ ...f, code: e.target.value }))}
                className={inputClass}
              />
            </Field>
            <Field label="Name" required>
              <input
                type="text"
                required
                value={cForm.name}
                onChange={(e) => setCForm((f) => ({ ...f, name: e.target.value }))}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Vehicle Type">
              <select
                value={cForm.vehicleType}
                onChange={(e) => setCForm((f) => ({ ...f, vehicleType: e.target.value }))}
                className={inputClass}
              >
                <option value="car">Car</option>
                <option value="scooter">Scooter</option>
              </select>
            </Field>
            <Field label="Pricing Mode">
              <select
                value={cForm.pricing}
                onChange={(e) => setCForm((f) => ({ ...f, pricing: e.target.value }))}
                className={inputClass}
              >
                <option value="package">Package</option>
                <option value="per_lesson">Per lesson</option>
              </select>
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Price (Rs)" required>
              <input
                type="number"
                required
                min="0"
                step="1"
                value={cForm.priceRupees}
                onChange={(e) => setCForm((f) => ({ ...f, priceRupees: e.target.value }))}
                className={inputClass}
              />
            </Field>
            <Field label="Lesson Min" required>
              <input
                type="number"
                required
                min="15"
                step="15"
                value={cForm.lessonMinutes}
                onChange={(e) => setCForm((f) => ({ ...f, lessonMinutes: e.target.value }))}
                className={inputClass}
              />
            </Field>
            <Field label="Lessons Included">
              <input
                type="number"
                min="1"
                disabled={cForm.pricing === 'per_lesson'}
                value={cForm.lessonsIncluded}
                onChange={(e) => setCForm((f) => ({ ...f, lessonsIncluded: e.target.value }))}
                className={inputClass}
              />
            </Field>
          </div>
          <Field label="Extra Lesson Price (Rs)">
            <input
              type="number"
              min="0"
              value={cForm.extraLessonRupees}
              onChange={(e) => setCForm((f) => ({ ...f, extraLessonRupees: e.target.value }))}
              className={inputClass}
            />
          </Field>
          <label className="inline-flex items-center gap-2 text-sm text-[#171717]">
            <input
              type="checkbox"
              checked={cForm.isActive}
              onChange={(e) => setCForm((f) => ({ ...f, isActive: e.target.checked }))}
            />
            Active (available for new enrollments)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setShowCourseModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={courseMut.isPending}>
              {courseMut.isPending ? 'Saving...' : 'Save Course'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
