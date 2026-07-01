-- =============================================================
--  Migración 0003: pasar torneos YA EXISTENTES a los códigos fijos
--  (ADMIN / CAPITAN01, CAPITAN02...). Opcional: solo hace falta si
--  ya habías creado torneos antes de este cambio.
-- =============================================================

update secrets set admin_token = 'ADMIN';

update team_secrets ts
set draft_token = 'CAPITAN' || lpad(t.draft_order::text, 2, '0')
from teams t
where t.id = ts.team_id;
