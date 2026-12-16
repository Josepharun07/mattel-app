ALTER TABLE access_roles ADD COLUMN IF NOT EXISTS level integer NOT NULL DEFAULT 20;

UPDATE access_roles SET level = 100 WHERE slug = 'super-admin';
UPDATE access_roles SET level = 80 WHERE slug = 'owner';
UPDATE access_roles SET level = 60 WHERE slug = 'admin';
UPDATE access_roles SET level = 20 WHERE slug IN ('driver', 'construction', 'agriculture');
