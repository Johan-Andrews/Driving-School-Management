import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CarFront, Gauge, Plus, RotateCcw, Trash2, Wrench } from 'lucide-react';
import {
  createFuelLog,
  createVehicle,
  deleteVehicle,
  createMaintenance,
  getFleetReports,
  listVehicles,
  reportBreakdown,
  retireVehicle,
  unretireVehicle,
} from '../api.js';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Field,
  LoadingSpinner,
  Modal,
  PageHeader,
  inputClass,
} from '../../../shared/ui/index.jsx';
import { formatRupees, formatShortDate } from '../../../shared/utils/format.js';

export default function FleetPage() {
  const [vehicles, setVehicles] = useState([]);
  const [reports, setReports] = useState({ alerts: [], runningCost: [], reliability: [] });
  const [selectedId, setSelectedId] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [fleetPage, setFleetPage] = useState(1);
  const pageSize = 5;
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [maintenance, setMaintenance] = useState({ kind: 'service', cost: '', description: '', odometerKm: '' });
  const [fuel, setFuel] = useState({ litres: '', cost: '', odometerKm: '' });
  const [showAdd, setShowAdd] = useState(false);
  const [vehicleForm, setVehicleForm] = useState({
    fleetNo: '', registrationNo: '', vehicleType: 'car', make: '', model: '',
    transmission: 'manual', fuelType: 'petrol', isDualControl: true, odometerKm: '',
  });

  useEffect(() => {
    Promise.all([listVehicles(), getFleetReports()])
      .then(([rows, reportData]) => {
        setVehicles(rows);
        setReports(reportData);
        setSelectedId(rows[0]?.id || null);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const selectedVehicle = vehicles.find((vehicle) => vehicle.id === selectedId) || null;

  const visibleVehicles = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return vehicles.filter((vehicle) =>
      !normalized ||
      vehicle.fleet_no?.toLowerCase().includes(normalized) ||
      vehicle.registration_no?.toLowerCase().includes(normalized)
    );
  }, [vehicles, query]);

  const fleetPages = Math.max(1, Math.ceil(visibleVehicles.length / pageSize));
  const pagedVehicles = visibleVehicles.slice((fleetPage - 1) * pageSize, fleetPage * pageSize);

  const counts = useMemo(() => ({
    available: vehicles.filter((vehicle) => vehicle.status === 'available').length,
    service: vehicles.filter((vehicle) => vehicle.status === 'in_service').length,
    broken: vehicles.filter((vehicle) => vehicle.status === 'broken_down').length,
  }), [vehicles]);

  async function breakDown(vehicleId) {
    try {
      await reportBreakdown(vehicleId, 'Reported through office console');
      const rows = await listVehicles();
      setVehicles(rows);
      setReports(await getFleetReports());
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitVehicle(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const created = await createVehicle({
        fleetNo: vehicleForm.fleetNo,
        registrationNo: vehicleForm.registrationNo,
        vehicleType: vehicleForm.vehicleType,
        make: vehicleForm.make || undefined,
        model: vehicleForm.model || undefined,
        transmission: vehicleForm.transmission,
        fuelType: vehicleForm.fuelType,
        isDualControl: vehicleForm.vehicleType === 'car' ? true : vehicleForm.isDualControl,
        odometerKm: vehicleForm.odometerKm ? Number(vehicleForm.odometerKm) : undefined,
      });
      setShowAdd(false);
      setVehicleForm({ fleetNo: '', registrationNo: '', vehicleType: 'car', make: '', model: '', transmission: 'manual', fuelType: 'petrol', isDualControl: true, odometerKm: '' });
      const rows = await listVehicles();
      setVehicles(rows);
      setSelectedId(created.id);
      setReports(await getFleetReports());
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function removeVehicle(hardDelete = false) {
    if (!selectedVehicle) return;
    const confirmed = hardDelete
      ? window.confirm(`Permanently delete ${selectedVehicle.fleet_no}? This only works if it has no operational history.`)
      : window.confirm(`Retire ${selectedVehicle.fleet_no}? Historical records will be preserved.`);
    if (!confirmed) return;
    setSaving(true);
    setError('');
    try {
      if (hardDelete) await deleteVehicle(selectedVehicle.id);
      else await retireVehicle(selectedVehicle.id);
      const rows = await listVehicles();
      setVehicles(rows);
      setSelectedId(rows.find((vehicle) => vehicle.status !== 'retired')?.id || null);
      setReports(await getFleetReports());
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function makeVehicleAvailable() {
    if (!selectedVehicle) return;
    setSaving(true);
    setError('');
    try {
      const updatedVehicle = await unretireVehicle(selectedVehicle.id);
      setVehicles((rows) => rows.map((vehicle) =>
        vehicle.id === updatedVehicle.id ? updatedVehicle : vehicle
      ));
      const rows = await listVehicles();
      setVehicles(rows);
      setSelectedId(selectedVehicle.id);
      setReports(await getFleetReports());
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function submitMaintenance(event) {
    event.preventDefault();
    if (!selectedVehicle) return;
    setSaving(true);
    setError('');
    try {
      await createMaintenance(selectedVehicle.id, {
        kind: maintenance.kind,
        status: 'done',
        performedOn: new Date().toISOString().slice(0, 10),
        odometerKm: maintenance.odometerKm ? Number(maintenance.odometerKm) : undefined,
        costPaise: maintenance.cost ? Math.round(Number(maintenance.cost) * 100) : undefined,
        description: maintenance.description || undefined,
      });
      setMaintenance({ kind: 'service', cost: '', description: '', odometerKm: '' });
      setReports(await getFleetReports());
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function submitFuel(event) {
    event.preventDefault();
    if (!selectedVehicle) return;
    setSaving(true);
    setError('');
    try {
      await createFuelLog(selectedVehicle.id, {
        filledAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
        litres: Number(fuel.litres),
        costPaise: Math.round(Number(fuel.cost) * 100),
        odometerKm: fuel.odometerKm ? Number(fuel.odometerKm) : undefined,
      });
      setFuel({ litres: '', cost: '', odometerKm: '' });
      setReports(await getFleetReports());
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Fleet operations"
        subtitle="Vehicle readiness, maintenance, fuel spend, papers and breakdown status."
        actions={<Button onClick={() => setShowAdd(true)}><Plus className="h-4 w-4" /> Add vehicle</Button>}
      />

      <ErrorBanner error={error} />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <div className="flex items-center justify-between">
            <div><p className="text-xs font-semibold uppercase text-[#666666]">Available</p><p className="mt-1 text-2xl font-extrabold">{counts.available}</p></div>
            <div className="rounded-full bg-[#E9F7EF] p-3 text-[#1D6F42]"><CarFront className="h-5 w-5" /></div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <div><p className="text-xs font-semibold uppercase text-[#666666]">In service</p><p className="mt-1 text-2xl font-extrabold">{counts.service}</p></div>
            <div className="rounded-full bg-[#FCE6DC] p-3 text-[#C81035]"><Wrench className="h-5 w-5" /></div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <div><p className="text-xs font-semibold uppercase text-[#666666]">Breakdowns</p><p className="mt-1 text-2xl font-extrabold text-[#C81035]">{counts.broken}</p></div>
            <div className="rounded-full bg-[#FDE8EC] p-3 text-[#A30C2A]"><AlertTriangle className="h-5 w-5" /></div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <div><p className="text-xs font-semibold uppercase text-[#666666]">Alerts</p><p className="mt-1 text-2xl font-extrabold">{reports.alerts.length}</p></div>
            <div className="rounded-full bg-[#FCE6DC] p-3 text-[#9A3412]"><Gauge className="h-5 w-5" /></div>
          </div>
        </Card>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading fleet..." />
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(260px,.72fr)_minmax(0,1.28fr)]">
          <Card className="p-3 sm:p-3">
            <div className="px-2 pb-3 pt-1">
              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setFleetPage(1);
                }}
                placeholder="Search fleet number or registration"
                className={inputClass}
              />
            </div>
            <div className="space-y-1">
              {pagedVehicles.map((vehicle) => (
                <button
                  key={vehicle.id}
                  type="button"
                  onClick={() => setSelectedId(vehicle.id)}
                  className={`flex w-full items-center justify-between rounded-2xl px-3 py-3 text-left transition ${selectedId === vehicle.id ? 'bg-[#171717] text-white' : 'hover:bg-[#FFF3EC]'}`}
                >
                  <div>
                    <p className="font-bold">{vehicle.fleet_no}</p>
                    <p className={`mt-0.5 text-xs ${selectedId === vehicle.id ? 'text-white/70' : 'text-[#666666]'}`}>
                      {vehicle.registration_no} • {vehicle.vehicle_type}
                    </p>
                  </div>
                  <Badge color={vehicle.status === 'available' ? 'emerald' : vehicle.status === 'broken_down' ? 'red' : 'amber'}>
                    {vehicle.status.replace('_', ' ')}
                  </Badge>
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-[#F2E9E5] px-2 pt-3">
              <span className="text-xs font-semibold text-[#666666]">
                {visibleVehicles.length === 0 ? '0 of 0' : `${fleetPage} of ${fleetPages}`}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={fleetPage <= 1} onClick={() => setFleetPage((page) => Math.max(1, page - 1))}>Previous</Button>
                <Button size="sm" variant="secondary" disabled={fleetPage >= fleetPages} onClick={() => setFleetPage((page) => Math.min(fleetPages, page + 1))}>Next</Button>
              </div>
            </div>
          </Card>

          <div className="space-y-5">
            {selectedVehicle ? (
              <>
                <Card>
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <CarFront className="h-6 w-6 text-[#C81035]" />
                        <h2 className="text-xl font-extrabold text-[#171717]">{selectedVehicle.fleet_no}</h2>
                      </div>
                      <p className="mt-1 text-sm text-[#666666]">
                        {selectedVehicle.make || '—'} {selectedVehicle.model || ''} • {selectedVehicle.registration_no}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {selectedVehicle.status !== 'broken_down' && selectedVehicle.status !== 'retired' && (
                        <Button variant="danger" onClick={() => breakDown(selectedVehicle.id)}>
                          <AlertTriangle className="h-4 w-4" /> Report breakdown
                        </Button>
                      )}
                      {selectedVehicle.status === 'retired' && (
                        <>
                          <Button variant="secondary" onClick={makeVehicleAvailable} disabled={saving}>
                            <RotateCcw className="h-4 w-4" /> Unretire
                          </Button>
                          <Button variant="outline" onClick={() => removeVehicle(true)} disabled={saving}>
                            <Trash2 className="h-4 w-4" /> Delete
                          </Button>
                        </>
                      )}
                      {selectedVehicle.status !== 'retired' && (
                        <>
                          <Button variant="outline" onClick={() => removeVehicle(false)} disabled={saving}>Retire</Button>
                          <Button variant="outline" onClick={() => removeVehicle(true)} disabled={saving}>
                            <Trash2 className="h-4 w-4" /> Delete
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#F2E9E5] pt-4 sm:grid-cols-4">
                    <div><p className="text-xs text-[#666666]">Type</p><p className="mt-1 font-bold capitalize">{selectedVehicle.vehicle_type}</p></div>
                    <div><p className="text-xs text-[#666666]">Fuel</p><p className="mt-1 font-bold capitalize">{selectedVehicle.fuel_type || '—'}</p></div>
                    <div><p className="text-xs text-[#666666]">Odometer</p><p className="mt-1 font-bold">{selectedVehicle.odometer_km ? `${selectedVehicle.odometer_km.toLocaleString()} km` : '—'}</p></div>
                    <div><p className="text-xs text-[#666666]">Status</p><p className="mt-1 font-bold capitalize">{selectedVehicle.status.replace('_', ' ')}</p></div>
                  </div>
                </Card>

                <Card className="p-0 sm:p-0">
                  <div className="flex overflow-x-auto border-b border-[#F2E9E5] px-3">
                    {[
                      ['overview', 'Overview'],
                      ['maintenance', 'Maintenance'],
                      ['fuel', 'Fuel'],
                      ['alerts', 'Alerts'],
                    ].map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setActiveTab(id)}
                        className={`whitespace-nowrap px-4 py-3 text-sm font-semibold transition ${activeTab === id ? 'border-b-2 border-[#C81035] text-[#C81035]' : 'text-[#666666] hover:text-[#171717]'}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="p-5">
                    {activeTab === 'overview' && (
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="rounded-2xl border border-[#F2E9E5] p-4">
                          <p className="text-xs font-semibold uppercase text-[#666666]">Running cost</p>
                          <p className="mt-2 text-2xl font-extrabold">
                            {formatRupees(reports.runningCost.filter((row) => row.vehicle_id === selectedVehicle.id).reduce((sum, row) => sum + Number(row.amount_paise || 0), 0))}
                          </p>
                        </div>
                        <div className="rounded-2xl border border-[#F2E9E5] p-4">
                          <p className="text-xs font-semibold uppercase text-[#666666]">Reliability</p>
                          <p className="mt-2 text-2xl font-extrabold">
                            {reports.reliability.find((row) => row.vehicle_id === selectedVehicle.id)?.breakdowns_90d || 0} breakdowns / 90d
                          </p>
                        </div>
                      </div>
                    )}

                    {activeTab === 'maintenance' && (
                      <form onSubmit={submitMaintenance} className="grid gap-3 sm:grid-cols-2">
                        <Field label="Maintenance type">
                          <select value={maintenance.kind} onChange={(event) => setMaintenance((value) => ({ ...value, kind: event.target.value }))} className={inputClass}>
                            <option value="service">Service</option>
                            <option value="repair">Repair</option>
                            <option value="tyres">Tyres</option>
                            <option value="inspection">Inspection</option>
                            <option value="other">Other</option>
                          </select>
                        </Field>
                        <Field label="Cost (₹)"><input type="number" min="0" step="0.01" value={maintenance.cost} onChange={(event) => setMaintenance((value) => ({ ...value, cost: event.target.value }))} className={inputClass} /></Field>
                        <Field label="Odometer (km)"><input type="number" min="0" value={maintenance.odometerKm} onChange={(event) => setMaintenance((value) => ({ ...value, odometerKm: event.target.value }))} className={inputClass} /></Field>
                        <Field label="Description"><input value={maintenance.description} onChange={(event) => setMaintenance((value) => ({ ...value, description: event.target.value }))} className={inputClass} /></Field>
                        <div className="sm:col-span-2"><Button type="submit" disabled={saving}>Save maintenance</Button></div>
                      </form>
                    )}

                    {activeTab === 'fuel' && (
                      <form onSubmit={submitFuel} className="grid gap-3 sm:grid-cols-3">
                        <Field label="Litres"><input type="number" min="0.1" step="0.1" required value={fuel.litres} onChange={(event) => setFuel((value) => ({ ...value, litres: event.target.value }))} className={inputClass} /></Field>
                        <Field label="Cost (₹)"><input type="number" min="0" step="0.01" required value={fuel.cost} onChange={(event) => setFuel((value) => ({ ...value, cost: event.target.value }))} className={inputClass} /></Field>
                        <Field label="Odometer (km)"><input type="number" min="0" value={fuel.odometerKm} onChange={(event) => setFuel((value) => ({ ...value, odometerKm: event.target.value }))} className={inputClass} /></Field>
                        <div className="sm:col-span-3"><Button type="submit" disabled={saving}>Save fuel log</Button></div>
                      </form>
                    )}

                    {activeTab === 'alerts' && (
                      reports.alerts.filter((alert) => alert.vehicle_id === selectedVehicle.id).length === 0 ? (
                        <EmptyState title="No active alerts" description="Vehicle papers and service schedules are currently clear." />
                      ) : (
                        <div className="space-y-2">
                          {reports.alerts.filter((alert) => alert.vehicle_id === selectedVehicle.id).map((alert, index) => (
                            <div key={`${alert.item}-${index}`} className="flex items-center justify-between rounded-xl border border-[#F2E9E5] px-4 py-3">
                              <span className="font-semibold capitalize">{alert.item.replace(':', ' ')}</span>
                              <Badge color="amber">Due {formatShortDate(alert.due_on)}</Badge>
                            </div>
                          ))}
                        </div>
                      )
                    )}
                  </div>
                </Card>
              </>
            ) : (
              <EmptyState title="No vehicle selected" description="Choose a vehicle from the fleet list." />
            )}
          </div>
        </div>
      )}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Add vehicle" maxWidth="max-w-2xl">
        <form onSubmit={submitVehicle} className="grid gap-3 sm:grid-cols-2">
          <Field label="Fleet number" required>
            <input required value={vehicleForm.fleetNo} onChange={(event) => setVehicleForm((value) => ({ ...value, fleetNo: event.target.value }))} placeholder="Car 8" className={inputClass} />
          </Field>
          <Field label="Registration number" required>
            <input required value={vehicleForm.registrationNo} onChange={(event) => setVehicleForm((value) => ({ ...value, registrationNo: event.target.value }))} placeholder="MH12AB0008" className={inputClass} />
          </Field>
          <Field label="Vehicle type" required>
            <select value={vehicleForm.vehicleType} onChange={(event) => setVehicleForm((value) => ({ ...value, vehicleType: event.target.value }))} className={inputClass}>
              <option value="car">Car</option>
              <option value="scooter">Scooter</option>
            </select>
          </Field>
          <Field label="Fuel type">
            <select value={vehicleForm.fuelType} onChange={(event) => setVehicleForm((value) => ({ ...value, fuelType: event.target.value }))} className={inputClass}>
              <option value="petrol">Petrol</option>
              <option value="diesel">Diesel</option>
              <option value="cng">CNG</option>
              <option value="electric">Electric</option>
            </select>
          </Field>
          <Field label="Make">
            <input value={vehicleForm.make} onChange={(event) => setVehicleForm((value) => ({ ...value, make: event.target.value }))} placeholder="Maruti" className={inputClass} />
          </Field>
          <Field label="Model">
            <input value={vehicleForm.model} onChange={(event) => setVehicleForm((value) => ({ ...value, model: event.target.value }))} placeholder="Swift" className={inputClass} />
          </Field>
          <Field label="Transmission">
            <select value={vehicleForm.transmission} onChange={(event) => setVehicleForm((value) => ({ ...value, transmission: event.target.value }))} className={inputClass}>
              <option value="manual">Manual</option>
              <option value="automatic">Automatic</option>
            </select>
          </Field>
          <Field label="Odometer (km)">
            <input type="number" min="0" value={vehicleForm.odometerKm} onChange={(event) => setVehicleForm((value) => ({ ...value, odometerKm: event.target.value }))} className={inputClass} />
          </Field>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}><Plus className="h-4 w-4" /> Add vehicle</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
