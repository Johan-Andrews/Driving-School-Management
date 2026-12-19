-- Member A: support selecting multiple desired vehicle types (e.g. 'car,scooter')
ALTER TABLE learners ADD COLUMN wants_vehicles TEXT;
UPDATE learners SET wants_vehicles = wants_vehicle WHERE wants_vehicle IS NOT NULL AND wants_vehicles IS NULL;
