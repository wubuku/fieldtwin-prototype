-- Wave 31: grant fieldtwin_app runtime privileges on all tables/sequences created after V6_1,
-- so ordinary tenant requests can execute under the non-superuser RLS role.
GRANT USAGE ON SCHEMA public TO fieldtwin_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO fieldtwin_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO fieldtwin_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO fieldtwin_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO fieldtwin_app;
