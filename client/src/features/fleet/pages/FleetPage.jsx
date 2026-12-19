import { useEffect, useState } from 'react';
import { listVehicles, reportBreakdown } from '../api.js';

export default function FleetPage() {
  const [vehicles, setVehicles] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    listVehicles().then(setVehicles).catch((err) => setError(err.message));
  }, []);

  async function breakDown(vehicleId) {
    try {
      await reportBreakdown(vehicleId, 'Reported through office console');
      setVehicles(await listVehicles());
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main>
      <h1>Fleet</h1>
      {error && <p role="alert">{error}</p>}
      <div>
        {vehicles.map((vehicle) => (
          <article key={vehicle.id}>
            <strong>{vehicle.fleet_no}</strong> - {vehicle.status}
            {vehicle.status !== 'broken_down' && (
              <button type="button" onClick={() => breakDown(vehicle.id)}>Report breakdown</button>
            )}
          </article>
        ))}
      </div>
    </main>
  );
}
