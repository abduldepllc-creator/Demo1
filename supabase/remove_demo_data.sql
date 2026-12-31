-- Removes only the demo products, categories, slides, popups and code added by seed.sql.
-- Your own products, your own categories and all orders stay.
-- A demo category is kept if one of your own products or categories uses it.

begin;

delete from public.products where id in (
  '79de3877-a323-4528-89db-c978aaad88ba',
  'b86bd00b-a3da-4e42-8fd8-68070aa872d8',
  'bc18506c-22f8-4bbd-8f2b-cf19cfc19f79',
  'b8786395-a8fc-4a6f-88bf-710d4fa3ef7e',
  '1ba39069-a91b-4fde-8121-971b873f2e71',
  'df3078eb-22f8-4d5e-8b87-4f143d670db4',
  '3d3a6c3c-2c93-4400-8509-54585d8b327f',
  'a1c3eb96-725c-4e73-8398-036473a40aeb',
  '2cfaf2d6-4ba1-49af-82bf-2c4a2512811d',
  '91413fc6-46c5-4141-80d0-baa31ff7473b',
  '5a8968d6-e265-4516-83bd-b35ab6e46b2d',
  '6603dc40-0713-4787-811f-4ecc37eedfe4',
  'f3036e8a-0430-4124-8f17-03ba29650077',
  '9e71fc0a-c829-40d0-82dd-e6e3c4696981',
  '3ae60455-7dec-4ded-8abc-123f340adfbb',
  'fd3d41fe-d961-4bc0-8962-9633061be0c1',
  'c7b12b47-9de0-4b1f-8949-6d3acbb1c19c',
  '6171a2d3-6db6-4788-8d06-ed4f07fc619b',
  '1358bc0f-479c-4721-821a-0d6c719a7f2f',
  '6af4a5a2-9bd5-472d-8ff0-a6023713f96f',
  'e3e88a91-6e8d-47b7-8abc-dc63d57bdd6d',
  'fc95feb5-c8b4-4821-8fbf-187048aa4ce5',
  '07981405-7a70-4616-8940-a3b03bd6b113',
  'e3641824-1f80-4710-8ed3-a827840cd8c3',
  '256690f4-12e7-413a-80aa-0a7f7910fe22',
  '30f0a8cc-45b0-449c-8d3d-ceaf7680cac8',
  'bb44752e-c3e8-43f4-86d4-4e218887a9fe',
  '7348e00a-9e7e-42fb-8380-3ddd422094ad',
  'f3a4cdbb-459c-478b-8009-a374e8411f68',
  '84ceedb3-9f7e-4355-82cc-69e4e672d5e6',
  'a4fd2b09-a3a6-4339-809b-7b3829fd8ad0',
  'be42252c-6e64-480d-8177-4692c8c1ae96',
  'd5dc0234-2c94-4825-8aa5-927f9b4a6d71',
  '300c5ca2-692f-4994-804b-f460cf3d88d3',
  '9a4abedf-83f1-4db9-8561-9c126ba9b262',
  '9a232c5f-b41f-4403-8724-8fdd3e0dd33c',
  '8d5c94fd-bf18-42e7-84f8-64caf6b6e6e0',
  '2a56c169-6ed1-4937-8172-cfddc4fa8d7a',
  '25554ae8-816e-420c-88ce-7febbd35e848',
  '2617bbff-852d-4a57-8adc-9470b18127c8',
  'c3f79bf2-8ea9-4542-87fd-0bb73628958c',
  'dbe0e774-df4c-4fac-88e2-eb6aec4ab631',
  '86741946-1903-4596-8fca-13e69a20491d',
  'e8fa31fb-32cb-472b-8c70-97cb2a5a5752',
  'c0cd360a-51c7-46ff-8009-cf8947266520',
  '9a5fa3b6-0943-4158-81c5-c954e12158d8',
  '0ef086a2-b981-4486-8a03-2abe18c1e7a3',
  '60693d20-7a37-4938-88a9-e532b5ff71c4',
  '6b264d14-a6cf-4dce-8dad-c11f6ae34ee2',
  '8ab59149-cf40-4364-8075-b4238a90890c',
  '02e3c82e-b620-42ca-881f-be9c3836110b',
  '4d5efa4a-06fb-494e-8d8a-996e9bd99d07',
  '723dbea7-56ae-4954-8054-4a3aee3a1c18',
  'a14f4b82-44c4-46ec-88dc-ae42a5551748',
  '58092157-9437-46d8-8b06-7c6baa08f39e',
  '0744691c-7012-4a61-8670-f2df78fd7049',
  '7f527b85-fbfc-4842-863c-29d4e7a3ecac',
  '788ac865-b7b7-4473-807e-17d39aa4f5a9',
  '3209ad54-42ea-47bb-8851-f2a02bbd760b',
  'c0ee97d6-1204-497b-8973-5f60e8773264',
  'd905d714-7fa5-4073-8843-ab6a199aa2fa'
);

delete from public.categories c where id in (
  '2c070257-2064-4d1f-8711-8b8eb7fe032f',
  '57b91dd0-4144-4049-84ba-4b1a781d8ce5',
  'e3e44947-f11b-4b47-8aa1-bf1674cdf5be',
  '7970b3a8-2197-4291-8b5d-1275decd62f6',
  'a8414b18-4b2a-4f08-80d2-522cf041f45a',
  'cfc0361f-1edc-498c-8b80-5a09d1dcbd03',
  '7d3f6d2d-2405-4ef3-8e8b-c08540637b1f',
  'f2c9f018-d6ee-483c-8c31-9e8548bf71ce',
  '21029aa3-7d79-4de2-8bfe-31305f9fb31b',
  'e2b6339f-7321-42fc-8990-96c7abc3e420',
  'ff56bfbb-b714-4aaa-876a-01a54a0c78d9'
)
and not exists (select 1 from public.products p where p.category_id = c.id)
and not exists (select 1 from public.categories s where s.parent_id = c.id);

delete from public.categories c where id in (
  'd77b33e6-0dd9-4b17-8855-e78c0deef051',
  'a15f0c07-525a-4117-8462-91619b048328',
  '87790276-1b2b-4ad2-8838-970d504bcd5d',
  '8a551d43-5168-49a0-8fcb-4f85b3c9527c',
  '7ebfb2c6-be5b-440e-8796-efb32982e4dc',
  '8b2b2076-36cf-48a1-84f1-b8dc36a2ec0e',
  'ffaa2e3f-a787-459d-8a0e-8fc581a49d72'
)
and not exists (select 1 from public.products p where p.category_id = c.id)
and not exists (select 1 from public.categories s where s.parent_id = c.id);

delete from public.popups where id in ('00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-00000000a002');
delete from public.banners where id in ('00000000-0000-4000-8000-00000000b001', '00000000-0000-4000-8000-00000000b002');
delete from public.coupons where id = '00000000-0000-4000-8000-00000000c001';
-- The demo announcements mention the demo code. Write your own under Settings.
update public.store_settings set announcements = '{}' where 'Use code WELCOME10 for 10% off your first order' = any (announcements);

commit;
