-- Responsibility: optional sample data for local development. Do not run in production.
-- The owner hash is a dummy that matches no known token, so this project cannot be opened
-- through the API. Replace it with the SHA-256 hex digest of your own token to use it.

insert into public.projects (id, title, year, focus, owner_token_hash)
values ('11111111-1111-4111-8111-111111111111', 'Sample year', 2025, 'both', repeat('0', 64));

insert into public.shared_reviews (project_id)
values ('11111111-1111-4111-8111-111111111111');

insert into public.data_sources (id, project_id, kind, format, file_name, record_count)
values (
  '22222222-2222-4222-8222-222222222222',
  '11111111-1111-4111-8111-111111111111',
  'project_log', 'csv', 'sample-projects.csv', 2
);

insert into public.normalized_records
  (project_id, data_source_id, source_row, occurred_on, title, category)
values
  ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222',
   1, '2025-03-14', 'Launched the new website', 'work'),
  ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222',
   2, '2025-09-02', 'Finished the half marathon', 'health');
