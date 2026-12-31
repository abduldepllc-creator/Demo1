-- K&K Traders: demo catalogue (61 products). Run after the migrations.
--
-- Safe to run twice: rows that already exist are left alone.
-- When real products are ready, remove all demo data with supabase/remove_demo_data.sql.

begin;

insert into public.categories (id, parent_id, name, slug, description, image_url, sort_order) values
  ('d77b33e6-0dd9-4b17-8855-e78c0deef051', null, 'Home & Kitchen', 'home-kitchen', 'Cookware, appliances and decor for every room.', '/images/products/stainless-steel-casserole-pot-with-glass-lid.webp', 1),
  ('a15f0c07-525a-4117-8462-91619b048328', null, 'Fashion', 'fashion', 'Shirts and dresses for every day and every event.', '/images/products/blue-check-casual-shirt.webp', 2),
  ('87790276-1b2b-4ad2-8838-970d504bcd5d', null, 'Footwear', 'footwear', 'Sneakers and heels for men and women.', '/images/products/white-and-red-sneakers.webp', 3),
  ('8a551d43-5168-49a0-8fcb-4f85b3c9527c', null, 'Bags & Accessories', 'bags-accessories', 'Handbags, watches, sunglasses and jewellery.', '/images/products/navy-structured-handbag.webp', 4),
  ('7ebfb2c6-be5b-440e-8796-efb32982e4dc', null, 'Beauty', 'beauty', 'Everyday make-up essentials.', '/images/products/classic-red-lipstick.webp', 5),
  ('8b2b2076-36cf-48a1-84f1-b8dc36a2ec0e', null, 'Sports', 'sports', 'Cricket, football, racket sports and more.', '/images/products/classic-football.webp', 6),
  ('ffaa2e3f-a787-459d-8a0e-8fc581a49d72', null, 'Mobile Accessories', 'mobile-accessories', 'Stands, lights and tools for your phone.', '/images/products/phone-tripod.webp', 7),
  ('2c070257-2064-4d1f-8711-8b8eb7fe032f', 'd77b33e6-0dd9-4b17-8855-e78c0deef051', 'Cookware & Tools', 'cookware', 'Pots, pans and everyday kitchen tools.', '/images/products/non-stick-frying-pan.webp', 1),
  ('57b91dd0-4144-4049-84ba-4b1a781d8ce5', 'd77b33e6-0dd9-4b17-8855-e78c0deef051', 'Appliances', 'appliances', 'Small appliances that save time in the kitchen.', '/images/products/countertop-blender.webp', 2),
  ('e3e44947-f11b-4b47-8aa1-bf1674cdf5be', 'd77b33e6-0dd9-4b17-8855-e78c0deef051', 'Home Decor', 'home-decor', 'Lamps, planters and pieces that finish a room.', '/images/products/classic-table-lamp.webp', 3),
  ('7970b3a8-2197-4291-8b5d-1275decd62f6', 'a15f0c07-525a-4117-8462-91619b048328', 'Men''s Shirts', 'mens-shirts', 'Casual and smart shirts for men.', '/images/products/red-buffalo-plaid-shirt.webp', 1),
  ('a8414b18-4b2a-4f08-80d2-522cf041f45a', 'a15f0c07-525a-4117-8462-91619b048328', 'Women''s Dresses', 'womens-dresses', 'Dresses from everyday cotton to evening wear.', '/images/products/teal-tiered-party-dress.webp', 2),
  ('cfc0361f-1edc-498c-8b80-5a09d1dcbd03', '8a551d43-5168-49a0-8fcb-4f85b3c9527c', 'Bags', 'bags', 'Handbags and backpacks.', '/images/products/white-mini-backpack.webp', 1),
  ('7d3f6d2d-2405-4ef3-8e8b-c08540637b1f', '8a551d43-5168-49a0-8fcb-4f85b3c9527c', 'Watches', 'watches', 'Classic watches for men and women.', '/images/products/gold-tone-bracelet-watch.webp', 2),
  ('f2c9f018-d6ee-483c-8c31-9e8548bf71ce', '8a551d43-5168-49a0-8fcb-4f85b3c9527c', 'Sunglasses', 'sunglasses', 'Frames for the Lahore sun.', '/images/products/aviator-gradient-sunglasses.webp', 3),
  ('21029aa3-7d79-4de2-8bfe-31305f9fb31b', '8a551d43-5168-49a0-8fcb-4f85b3c9527c', 'Jewellery', 'jewellery', 'Earrings to finish an outfit.', '/images/products/tropical-leaf-earrings.webp', 4),
  ('e2b6339f-7321-42fc-8990-96c7abc3e420', '8b2b2076-36cf-48a1-84f1-b8dc36a2ec0e', 'Cricket', 'cricket', 'Bats, balls and protective gear.', '/images/products/cricket-bat.webp', 1),
  ('ff56bfbb-b714-4aaa-876a-01a54a0c78d9', '8b2b2076-36cf-48a1-84f1-b8dc36a2ec0e', 'Ball & Racket Sports', 'ball-racket-sports', 'Football, volleyball, tennis and badminton.', '/images/products/tennis-racket.webp', 2)
on conflict do nothing;

insert into public.products (id, category_id, name, slug, short_description, description, price, compare_at_price, specs, keywords, is_featured, created_at) values
  ('79de3877-a323-4528-89db-c978aaad88ba', '2c070257-2064-4d1f-8711-8b8eb7fe032f', 'Stainless Steel Casserole Pot with Glass Lid', 'stainless-steel-casserole-pot-with-glass-lid', 'A 5-litre pot for daily salan, daal and rice, with a see-through lid.', 'A 5-litre pot for daily salan, daal and rice, with a see-through lid.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 4850, 5990, '{"Material":"Stainless steel","Capacity":"5 litres","Lid":"Tempered glass"}', 'handi pateela degchi cooking pot', true, now() - interval '0 hours'),
  ('b86bd00b-a3da-4e42-8fd8-68070aa872d8', '2c070257-2064-4d1f-8711-8b8eb7fe032f', 'Non-Stick Frying Pan', 'non-stick-frying-pan', 'Quick eggs, parathas and shallow frying with little oil.', 'Quick eggs, parathas and shallow frying with little oil.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 2450, 2990, '{"Material":"Aluminium, non-stick coating","Handle":"Stay-cool"}', 'tawa pan fry', false, now() - interval '17 hours'),
  ('bc18506c-22f8-4bbd-8f2b-cf19cfc19f79', '2c070257-2064-4d1f-8711-8b8eb7fe032f', 'Carbon Steel Wok', 'carbon-steel-wok', 'High-heat wok with wooden handles for karahi and stir-fry.', 'High-heat wok with wooden handles for karahi and stir-fry.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 3650, null, '{"Material":"Carbon steel","Diameter":"32 cm","Handles":"Wood"}', 'karahi kadai stir fry', true, now() - interval '34 hours'),
  ('b8786395-a8fc-4a6f-88bf-710d4fa3ef7e', '2c070257-2064-4d1f-8711-8b8eb7fe032f', 'Wooden Chopping Board', 'wooden-chopping-board', 'A solid board that is gentle on knives.', 'A solid board that is gentle on knives.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 1350, 1750, '{"Material":"Natural wood","Size":"38 x 24 cm"}', 'cutting board', false, now() - interval '51 hours'),
  ('1ba39069-a91b-4fde-8121-971b873f2e71', '2c070257-2064-4d1f-8711-8b8eb7fe032f', '4-Sided Steel Grater', '4-sided-steel-grater', 'Coarse, fine, slice and zest in one tool.', 'Coarse, fine, slice and zest in one tool.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 950, null, '{"Material":"Stainless steel","Height":"24 cm"}', 'kaddukash cheese vegetable grater', false, now() - interval '7 hours'),
  ('df3078eb-22f8-4d5e-8b87-4f143d670db4', '2c070257-2064-4d1f-8711-8b8eb7fe032f', 'Citrus Squeezer with Bowl', 'citrus-squeezer-with-bowl', 'Fresh lemon and orange juice without the seeds.', 'Fresh lemon and orange juice without the seeds.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 690, 890, '{"Material":"Steel bowl, plastic top"}', 'lemon orange juicer nimbu', false, now() - interval '24 hours'),
  ('3d3a6c3c-2c93-4400-8509-54585d8b327f', '2c070257-2064-4d1f-8711-8b8eb7fe032f', '3-Tier Steel Tiffin Lunch Box', '3-tier-steel-tiffin-lunch-box', 'Three leak-resistant tiers that keep salan and roti apart.', 'Three leak-resistant tiers that keep salan and roti apart.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 2250, 2800, '{"Material":"Stainless steel","Tiers":"3"}', 'tiffin carrier dabba lunchbox', true, now() - interval '41 hours'),
  ('a1c3eb96-725c-4e73-8398-036473a40aeb', '2c070257-2064-4d1f-8711-8b8eb7fe032f', '4-Jar Spice Rack', '4-jar-spice-rack', 'Four glass shakers on a compact stand.', 'Four glass shakers on a compact stand.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 1890, null, '{"Material":"Glass and steel","Jars":"4"}', 'masala dani salt pepper', false, now() - interval '58 hours'),
  ('2cfaf2d6-4ba1-49af-82bf-2c4a2512811d', '2c070257-2064-4d1f-8711-8b8eb7fe032f', 'Bamboo Spatula', 'bamboo-spatula', 'Safe on non-stick pans and light in the hand.', 'Safe on non-stick pans and light in the hand.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 350, null, '{"Material":"Bamboo","Length":"30 cm"}', 'spoon turner chamcha', false, now() - interval '14 hours'),
  ('91413fc6-46c5-4141-80d0-baa31ff7473b', '2c070257-2064-4d1f-8711-8b8eb7fe032f', 'Matte Black Mug', 'matte-black-mug', 'Lightweight mug for chai at home or outdoors.', 'Lightweight mug for chai at home or outdoors.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 790, 990, '{"Material":"Aluminium","Capacity":"350 ml"}', 'cup chai tea coffee', false, now() - interval '31 hours'),
  ('5a8968d6-e265-4516-83bd-b35ab6e46b2d', '2c070257-2064-4d1f-8711-8b8eb7fe032f', 'Mug Tree Stand', 'mug-tree-stand', 'Holds up to eight mugs and clears the counter.', 'Holds up to eight mugs and clears the counter.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 1650, null, '{"Material":"Powder-coated iron","Hooks":"8"}', 'cup holder stand', false, now() - interval '48 hours'),
  ('6603dc40-0713-4787-811f-4ecc37eedfe4', '57b91dd0-4144-4049-84ba-4b1a781d8ce5', 'Countertop Blender', 'countertop-blender', 'Smoothies, lassi and chutneys in seconds.', 'Smoothies, lassi and chutneys in seconds.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 8990, 10990, '{"Power":"600 W","Jar":"1.5 litres","Speeds":"5"}', 'juicer mixer grinder machine', true, now() - interval '4 hours'),
  ('f3036e8a-0430-4124-8f17-03ba29650077', '57b91dd0-4144-4049-84ba-4b1a781d8ce5', 'Hand Blender', 'hand-blender', 'Blend soups and shakes right in the pot.', 'Blend soups and shakes right in the pot.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 4490, 5490, '{"Power":"400 W","Shaft":"Stainless steel"}', 'stick mixer beater', false, now() - interval '21 hours'),
  ('9e71fc0a-c829-40d0-82dd-e6e3c4696981', '57b91dd0-4144-4049-84ba-4b1a781d8ce5', '20L Microwave Oven', '20l-microwave-oven', 'Simple dial controls for reheating and defrosting.', 'Simple dial controls for reheating and defrosting.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 22500, 24990, '{"Capacity":"20 litres","Power":"700 W","Controls":"Dial"}', 'oven heating', false, now() - interval '38 hours'),
  ('3ae60455-7dec-4ded-8abc-123f340adfbb', '57b91dd0-4144-4049-84ba-4b1a781d8ce5', '4-Zone Electric Cooktop', '4-zone-electric-cooktop', 'A flat glass cooktop that wipes clean.', 'A flat glass cooktop that wipes clean.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 31500, null, '{"Zones":"4","Surface":"Ceramic glass"}', 'stove chulha hob', false, now() - interval '55 hours'),
  ('fd3d41fe-d961-4bc0-8962-9633061be0c1', 'e3e44947-f11b-4b47-8aa1-bf1674cdf5be', 'Classic Table Lamp', 'classic-table-lamp', 'Warm fabric shade on a sculpted base.', 'Warm fabric shade on a sculpted base.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 5250, 6500, '{"Height":"55 cm","Bulb":"E27, not included"}', 'light lighting', true, now() - interval '11 hours'),
  ('c7b12b47-9de0-4b1f-8949-6d3acbb1c19c', 'e3e44947-f11b-4b47-8aa1-bf1674cdf5be', 'Indoor Plant with Black Pot', 'indoor-plant-with-black-pot', 'Greenery for a shelf or desk that needs no watering.', 'Greenery for a shelf or desk that needs no watering.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 1950, null, '{"Type":"Artificial","Height":"35 cm"}', 'artificial planter gamla', false, now() - interval '28 hours'),
  ('6171a2d3-6db6-4788-8d06-ed4f07fc619b', 'e3e44947-f11b-4b47-8aa1-bf1674cdf5be', 'Plant on Metal Stand', 'plant-on-metal-stand', 'A tall accent for an empty corner.', 'A tall accent for an empty corner.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 3450, 3990, '{"Type":"Artificial","Height":"95 cm","Stand":"Iron"}', 'artificial planter gamla', false, now() - interval '45 hours'),
  ('1358bc0f-479c-4721-821a-0d6c719a7f2f', 'e3e44947-f11b-4b47-8aa1-bf1674cdf5be', 'Family Tree Photo Frame', 'family-tree-photo-frame', 'Ten frames on one wall tree for the whole family.', 'Ten frames on one wall tree for the whole family.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 3950, 4900, '{"Frames":"10","Mounting":"Wall"}', 'wall picture frame', false, now() - interval '1 hours'),
  ('6af4a5a2-9bd5-472d-8ff0-a6023713f96f', 'e3e44947-f11b-4b47-8aa1-bf1674cdf5be', 'Hanging Egg Swing Chair', 'hanging-egg-swing-chair', 'Woven swing chair with stand and cushion.', 'Woven swing chair with stand and cushion.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 38500, 44900, '{"Frame":"Powder-coated steel","Cushion":"Included","Max load":"120 kg"}', 'jhoola swing garden balcony', true, now() - interval '18 hours'),
  ('e3e88a91-6e8d-47b7-8abc-dc63d57bdd6d', '7970b3a8-2197-4291-8b5d-1275decd62f6', 'Blue Check Casual Shirt', 'blue-check-casual-shirt', 'Soft cotton check that works with jeans or chinos.', 'Soft cotton check that works with jeans or chinos.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 2690, 3290, '{"Fabric":"Cotton","Fit":"Regular","Sleeve":"Long"}', 'men gents', true, now() - interval '35 hours'),
  ('fc95feb5-c8b4-4821-8fbf-187048aa4ce5', '7970b3a8-2197-4291-8b5d-1275decd62f6', 'Red Buffalo Plaid Shirt', 'red-buffalo-plaid-shirt', 'Bold red and black plaid in a warm brushed fabric.', 'Bold red and black plaid in a warm brushed fabric.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 2790, null, '{"Fabric":"Brushed cotton","Fit":"Regular","Sleeve":"Long"}', 'men gents flannel', false, now() - interval '52 hours'),
  ('07981405-7a70-4616-8940-a3b03bd6b113', '7970b3a8-2197-4291-8b5d-1275decd62f6', 'Floral Short Sleeve Shirt', 'floral-short-sleeve-shirt', 'A light summer shirt in deep blue floral.', 'A light summer shirt in deep blue floral.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 2350, 2890, '{"Fabric":"Viscose","Fit":"Relaxed","Sleeve":"Short"}', 'men gents hawaiian', false, now() - interval '8 hours'),
  ('e3641824-1f80-4710-8ed3-a827840cd8c3', '7970b3a8-2197-4291-8b5d-1275decd62f6', 'Green Tartan Shirt', 'green-tartan-shirt', 'Muted green tartan for easy weekend wear.', 'Muted green tartan for easy weekend wear.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 2750, null, '{"Fabric":"Cotton","Fit":"Regular","Sleeve":"Long"}', 'men gents check', false, now() - interval '25 hours'),
  ('256690f4-12e7-413a-80aa-0a7f7910fe22', 'a8414b18-4b2a-4f08-80d2-522cf041f45a', 'Blue Polka Swing Dress', 'blue-polka-swing-dress', 'A full-skirted dress with a playful dot print.', 'A full-skirted dress with a playful dot print.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 3990, 4790, '{"Fabric":"Cotton blend","Length":"Knee"}', 'women ladies frock', true, now() - interval '42 hours'),
  ('30f0a8cc-45b0-449c-8d3d-ceaf7680cac8', 'a8414b18-4b2a-4f08-80d2-522cf041f45a', 'Leaf Print Maxi Dress', 'leaf-print-maxi-dress', 'Black and white leaf print in a floor-length cut.', 'Black and white leaf print in a floor-length cut.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 4850, null, '{"Fabric":"Viscose","Length":"Maxi"}', 'women ladies long', false, now() - interval '59 hours'),
  ('bb44752e-c3e8-43f4-86d4-4e218887a9fe', 'a8414b18-4b2a-4f08-80d2-522cf041f45a', 'Grey Button-Front Dress', 'grey-button-front-dress', 'A clean, sleeveless midi with a full button front.', 'A clean, sleeveless midi with a full button front.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 4290, 4990, '{"Fabric":"Linen blend","Length":"Midi"}', 'women ladies', false, now() - interval '15 hours'),
  ('7348e00a-9e7e-42fb-8380-3ddd422094ad', 'a8414b18-4b2a-4f08-80d2-522cf041f45a', 'Teal Tiered Party Dress', 'teal-tiered-party-dress', 'Tiered skirt and waist bow for weddings and parties.', 'Tiered skirt and waist bow for weddings and parties.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 5450, 6900, '{"Fabric":"Satin","Length":"Knee"}', 'women ladies frock', true, now() - interval '32 hours'),
  ('f3a4cdbb-459c-478b-8009-a374e8411f68', 'a8414b18-4b2a-4f08-80d2-522cf041f45a', 'Tartan Bow Dress', 'tartan-bow-dress', 'Monochrome tartan finished with a wide black bow.', 'Monochrome tartan finished with a wide black bow.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 4650, null, '{"Fabric":"Cotton blend","Length":"Knee"}', 'women ladies frock', false, now() - interval '49 hours'),
  ('84ceedb3-9f7e-4355-82cc-69e4e672d5e6', 'a8414b18-4b2a-4f08-80d2-522cf041f45a', 'Black Floral Evening Gown', 'black-floral-evening-gown', 'Off-shoulder gown with a colourful floral print.', 'Off-shoulder gown with a colourful floral print.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 8950, 10500, '{"Fabric":"Chiffon","Length":"Full"}', 'women ladies formal maxi', false, now() - interval '5 hours'),
  ('a4fd2b09-a3a6-4339-809b-7b3829fd8ad0', '87790276-1b2b-4ad2-8838-970d504bcd5d', 'White & Red Sneakers', 'white-and-red-sneakers', 'Low-top sneakers with red accents and a cushioned sole.', 'Low-top sneakers with red accents and a cushioned sole.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 6490, 7990, '{"Upper":"Synthetic leather","Sole":"Rubber"}', 'shoes joggers trainers men', true, now() - interval '22 hours'),
  ('be42252c-6e64-480d-8177-4692c8c1ae96', '87790276-1b2b-4ad2-8838-970d504bcd5d', 'Black Pointed Heels', 'black-pointed-heels', 'The black heel that goes with everything.', 'The black heel that goes with everything.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 4950, null, '{"Upper":"Faux leather","Heel":"8 cm"}', 'shoes women ladies pumps', false, now() - interval '39 hours'),
  ('d5dc0234-2c94-4825-8aa5-927f9b4a6d71', '87790276-1b2b-4ad2-8838-970d504bcd5d', 'Rose Gold Heels', 'rose-gold-heels', 'Metallic heels made for wedding season.', 'Metallic heels made for wedding season.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 5450, 6450, '{"Upper":"Faux leather","Heel":"9 cm"}', 'shoes women ladies pumps golden', true, now() - interval '56 hours'),
  ('300c5ca2-692f-4994-804b-f460cf3d88d3', '87790276-1b2b-4ad2-8838-970d504bcd5d', 'Red Wedge Heels', 'red-wedge-heels', 'Bright red wedges with a stable heel.', 'Bright red wedges with a stable heel.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 4650, 5290, '{"Upper":"Faux leather","Heel":"7 cm"}', 'shoes women ladies pumps', false, now() - interval '12 hours'),
  ('9a4abedf-83f1-4db9-8561-9c126ba9b262', 'cfc0361f-1edc-498c-8b80-5a09d1dcbd03', 'Navy Structured Handbag', 'navy-structured-handbag', 'Room for a tablet, a wallet and the rest of your day.', 'Room for a tablet, a wallet and the rest of your day.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 6950, 8490, '{"Material":"Faux leather","Closure":"Zip"}', 'purse women ladies', true, now() - interval '29 hours'),
  ('9a232c5f-b41f-4403-8724-8fdd3e0dd33c', 'cfc0361f-1edc-498c-8b80-5a09d1dcbd03', 'White Mini Backpack', 'white-mini-backpack', 'A neat backpack with a drawstring top and flap.', 'A neat backpack with a drawstring top and flap.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 5450, null, '{"Material":"Faux leather","Closure":"Drawstring and flap"}', 'purse women ladies', false, now() - interval '46 hours'),
  ('8d5c94fd-bf18-42e7-84f8-64caf6b6e6e0', 'cfc0361f-1edc-498c-8b80-5a09d1dcbd03', 'Black Office Handbag', 'black-office-handbag', 'A structured shape that looks right at work.', 'A structured shape that looks right at work.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 6450, 7490, '{"Material":"Faux leather","Closure":"Zip"}', 'purse women ladies', false, now() - interval '2 hours'),
  ('2a56c169-6ed1-4937-8172-cfddc4fa8d7a', '7d3f6d2d-2405-4ef3-8e8b-c08540637b1f', 'Brown Strap Chronograph Watch', 'brown-strap-chronograph-watch', 'Classic round dial on a brown leather strap.', 'Classic round dial on a brown leather strap.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 9950, 12500, '{"Movement":"Quartz","Strap":"Leather","Case":"40 mm"}', 'men gents ghari', true, now() - interval '19 hours'),
  ('25554ae8-816e-420c-88ce-7febbd35e848', '7d3f6d2d-2405-4ef3-8e8b-c08540637b1f', 'Gold-Tone Bracelet Watch', 'gold-tone-bracelet-watch', 'Deep blue dial set in a gold-tone bracelet.', 'Deep blue dial set in a gold-tone bracelet.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 8450, null, '{"Movement":"Quartz","Strap":"Stainless steel","Case":"36 mm"}', 'women ladies ghari', false, now() - interval '36 hours'),
  ('2617bbff-852d-4a57-8adc-9470b18127c8', '7d3f6d2d-2405-4ef3-8e8b-c08540637b1f', 'Silver Mesh Dress Watch', 'silver-mesh-dress-watch', 'A slim black dial for everyday and formal wear.', 'A slim black dial for everyday and formal wear.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 7950, 9450, '{"Movement":"Quartz","Strap":"Stainless steel","Case":"36 mm"}', 'women ladies ghari', false, now() - interval '53 hours'),
  ('c3f79bf2-8ea9-4542-87fd-0bb73628958c', 'f2c9f018-d6ee-483c-8c31-9e8548bf71ce', 'Tortoise Half-Rim Sunglasses', 'tortoise-half-rim-sunglasses', 'A vintage half-rim shape with dark green lenses.', 'A vintage half-rim shape with dark green lenses.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 1850, 2450, '{"Lens":"UV400","Frame":"Acetate"}', 'glasses shades goggles', false, now() - interval '9 hours'),
  ('dbe0e774-df4c-4fac-88e2-eb6aec4ab631', 'f2c9f018-d6ee-483c-8c31-9e8548bf71ce', 'Aviator Gradient Sunglasses', 'aviator-gradient-sunglasses', 'The classic aviator with a soft gradient lens.', 'The classic aviator with a soft gradient lens.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 1950, null, '{"Lens":"UV400","Frame":"Metal"}', 'glasses shades goggles pilot', true, now() - interval '26 hours'),
  ('86741946-1903-4596-8fca-13e69a20491d', 'f2c9f018-d6ee-483c-8c31-9e8548bf71ce', 'Green Lens Sunglasses', 'green-lens-sunglasses', 'Thin black frame with a clear green tint.', 'Thin black frame with a clear green tint.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 1750, 2250, '{"Lens":"UV400","Frame":"Metal"}', 'glasses shades goggles', false, now() - interval '43 hours'),
  ('e8fa31fb-32cb-472b-8c70-97cb2a5a5752', '21029aa3-7d79-4de2-8bfe-31305f9fb31b', 'Emerald Drop Earrings', 'emerald-drop-earrings', 'Green crystal drops on a gold-tone setting.', 'Green crystal drops on a gold-tone setting.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 2450, 3200, '{"Material":"Alloy and crystal","Closure":"Hook"}', 'jewelry women ladies jhumka', false, now() - interval '60 hours'),
  ('c0cd360a-51c7-46ff-8009-cf8947266520', '21029aa3-7d79-4de2-8bfe-31305f9fb31b', 'Green Check Hoop Earrings', 'green-check-hoop-earrings', 'Statement hoops in a green check pattern.', 'Statement hoops in a green check pattern.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 1250, null, '{"Material":"Acrylic","Closure":"Stud"}', 'jewelry women ladies', false, now() - interval '16 hours'),
  ('9a5fa3b6-0943-4158-81c5-c954e12158d8', '21029aa3-7d79-4de2-8bfe-31305f9fb31b', 'Tropical Leaf Earrings', 'tropical-leaf-earrings', 'Large, light leaf earrings in amber.', 'Large, light leaf earrings in amber.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 1190, 1590, '{"Material":"Acrylic","Closure":"Stud"}', 'jewelry women ladies', false, now() - interval '33 hours'),
  ('0ef086a2-b981-4486-8a03-2abe18c1e7a3', '7ebfb2c6-be5b-440e-8796-efb32982e4dc', 'Classic Red Lipstick', 'classic-red-lipstick', 'A full-coverage red with a satin finish.', 'A full-coverage red with a satin finish.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 1290, 1690, '{"Finish":"Satin","Weight":"3.5 g"}', 'makeup lips', true, now() - interval '50 hours'),
  ('60693d20-7a37-4938-88a9-e532b5ff71c4', '7ebfb2c6-be5b-440e-8796-efb32982e4dc', '12-Shade Eyeshadow Palette', '12-shade-eyeshadow-palette', 'Warm neutrals and bold reds with a built-in mirror.', 'Warm neutrals and bold reds with a built-in mirror.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 2650, 3290, '{"Shades":"12","Mirror":"Included"}', 'makeup eyes', false, now() - interval '6 hours'),
  ('6b264d14-a6cf-4dce-8dad-c11f6ae34ee2', '7ebfb2c6-be5b-440e-8796-efb32982e4dc', 'Compact Face Powder', 'compact-face-powder', 'Controls shine and fits in a small bag.', 'Controls shine and fits in a small bag.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 1450, null, '{"Finish":"Matte","Weight":"9 g"}', 'makeup foundation', false, now() - interval '23 hours'),
  ('8ab59149-cf40-4364-8075-b4238a90890c', '7ebfb2c6-be5b-440e-8796-efb32982e4dc', 'Red Nail Polish', 'red-nail-polish', 'Quick-drying gloss in a deep red.', 'Quick-drying gloss in a deep red.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 550, null, '{"Finish":"Gloss","Volume":"12 ml"}', 'makeup nails', false, now() - interval '40 hours'),
  ('02e3c82e-b620-42ca-881f-be9c3836110b', 'e2b6339f-7321-42fc-8990-96c7abc3e420', 'Cricket Bat', 'cricket-bat', 'A balanced full-size bat for club and street cricket.', 'A balanced full-size bat for club and street cricket.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 7950, 9500, '{"Size":"Full size (SH)","Blade":"Willow"}', 'batting balla', true, now() - interval '57 hours'),
  ('4d5efa4a-06fb-494e-8d8a-996e9bd99d07', 'e2b6339f-7321-42fc-8990-96c7abc3e420', 'Leather Cricket Ball', 'leather-cricket-ball', 'Hand-stitched red leather ball for match play.', 'Hand-stitched red leather ball for match play.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 1450, null, '{"Material":"Leather","Weight":"156 g"}', 'hardball gend', false, now() - interval '13 hours'),
  ('723dbea7-56ae-4954-8054-4a3aee3a1c18', 'e2b6339f-7321-42fc-8990-96c7abc3e420', 'Cricket Helmet with Grill', 'cricket-helmet-with-grill', 'Padded helmet with a steel face grill.', 'Padded helmet with a steel face grill.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 5950, 6990, '{"Shell":"ABS","Grill":"Steel","Fit":"Adjustable"}', 'batting protection', false, now() - interval '30 hours'),
  ('a14f4b82-44c4-46ec-88dc-ae42a5551748', 'e2b6339f-7321-42fc-8990-96c7abc3e420', 'Wooden Wicket Set', 'wooden-wicket-set', 'Three full-height stumps for a proper game.', 'Three full-height stumps for a proper game.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 2450, null, '{"Material":"Wood","Pieces":"3 stumps"}', 'stumps wickets', false, now() - interval '47 hours'),
  ('58092157-9437-46d8-8b06-7c6baa08f39e', 'ff56bfbb-b714-4aaa-876a-01a54a0c78d9', 'Classic Football', 'classic-football', 'The familiar black and white panel ball, size 5.', 'The familiar black and white panel ball, size 5.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 2650, 3200, '{"Size":"5","Cover":"PU"}', 'soccer ball', true, now() - interval '3 hours'),
  ('0744691c-7012-4a61-8670-f2df78fd7049', 'ff56bfbb-b714-4aaa-876a-01a54a0c78d9', 'Volleyball', 'volleyball', 'Soft-touch cover that is easy on the hands.', 'Soft-touch cover that is easy on the hands.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 2450, null, '{"Size":"5","Cover":"PU"}', 'ball', false, now() - interval '20 hours'),
  ('7f527b85-fbfc-4842-863c-29d4e7a3ecac', 'ff56bfbb-b714-4aaa-876a-01a54a0c78d9', 'Tennis Racket', 'tennis-racket', 'A light frame for beginners and regular players.', 'A light frame for beginners and regular players.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 6450, 7450, '{"Frame":"Aluminium","Weight":"270 g"}', 'racquet', false, now() - interval '37 hours'),
  ('788ac865-b7b7-4473-807e-17d39aa4f5a9', 'ff56bfbb-b714-4aaa-876a-01a54a0c78d9', 'Feather Shuttlecocks', 'feather-shuttlecocks', 'Natural feather shuttles with a steady flight.', 'Natural feather shuttles with a steady flight.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 1150, null, '{"Material":"Feather and cork"}', 'badminton shuttle', false, now() - interval '54 hours'),
  ('3209ad54-42ea-47bb-8851-f2a02bbd760b', 'ffaa2e3f-a787-459d-8a0e-8fc581a49d72', 'Ring Light with Stand', 'ring-light-with-stand', 'Even light for videos and calls, on a full-height stand.', 'Even light for videos and calls, on a full-height stand.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 4950, 6250, '{"Stand":"160 cm","Light":"3 colour modes"}', 'selfie tiktok video lamp', true, now() - interval '10 hours'),
  ('c0ee97d6-1204-497b-8973-5f60e8773264', 'ffaa2e3f-a787-459d-8a0e-8fc581a49d72', 'Phone Tripod', 'phone-tripod', 'A compact tripod with a tilting phone holder.', 'A compact tripod with a tilting phone holder.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 2250, null, '{"Fits phones":"Up to 7 inches","Legs":"Foldable"}', 'mobile holder stand', false, now() - interval '27 hours'),
  ('d905d714-7fa5-4073-8843-ab6a199aa2fa', 'ffaa2e3f-a787-459d-8a0e-8fc581a49d72', 'Extendable Selfie Stick', 'extendable-selfie-stick', 'Folds small and extends to 70 cm.', 'Folds small and extends to 70 cm.

This is a demo product. Replace this text with the real details: what is in the box, how to use it and how to care for it.', 1150, 1490, '{"Length":"Up to 70 cm","Fits phones":"Up to 7 inches"}', 'mobile monopod', false, now() - interval '44 hours')
on conflict do nothing;

insert into public.product_images (id, product_id, url, alt, sort_order) values
  ('5968084b-f598-4d78-886d-249c71ab14b1', '79de3877-a323-4528-89db-c978aaad88ba', '/images/products/stainless-steel-casserole-pot-with-glass-lid.webp', 'Stainless Steel Casserole Pot with Glass Lid', 1),
  ('0382eee2-8f83-4819-8004-b57b0d3a9449', 'b86bd00b-a3da-4e42-8fd8-68070aa872d8', '/images/products/non-stick-frying-pan.webp', 'Non-Stick Frying Pan', 1),
  ('799db763-fe00-4ac0-8b14-f1163c6305da', 'bc18506c-22f8-4bbd-8f2b-cf19cfc19f79', '/images/products/carbon-steel-wok.webp', 'Carbon Steel Wok', 1),
  ('7a1263fa-f2ba-4a8d-8541-521b4f46250e', 'b8786395-a8fc-4a6f-88bf-710d4fa3ef7e', '/images/products/wooden-chopping-board.webp', 'Wooden Chopping Board', 1),
  ('a281db13-069a-469a-825a-0cb808c05474', '1ba39069-a91b-4fde-8121-971b873f2e71', '/images/products/4-sided-steel-grater.webp', '4-Sided Steel Grater', 1),
  ('7c8ebe4f-ab18-4e12-8875-b8516db1006d', 'df3078eb-22f8-4d5e-8b87-4f143d670db4', '/images/products/citrus-squeezer-with-bowl.webp', 'Citrus Squeezer with Bowl', 1),
  ('dd44c9b7-4a4f-47e9-8fee-be6d70e9050a', '3d3a6c3c-2c93-4400-8509-54585d8b327f', '/images/products/3-tier-steel-tiffin-lunch-box.webp', '3-Tier Steel Tiffin Lunch Box', 1),
  ('77b3f9ea-f96a-4cea-8d3e-4e63e06e772d', 'a1c3eb96-725c-4e73-8398-036473a40aeb', '/images/products/4-jar-spice-rack.webp', '4-Jar Spice Rack', 1),
  ('405e0535-0a19-4274-8e27-b7b490d92957', '2cfaf2d6-4ba1-49af-82bf-2c4a2512811d', '/images/products/bamboo-spatula.webp', 'Bamboo Spatula', 1),
  ('2fc020e9-eaaf-44cf-81c6-a56736048cd9', '91413fc6-46c5-4141-80d0-baa31ff7473b', '/images/products/matte-black-mug.webp', 'Matte Black Mug', 1),
  ('e7d7726b-cc9a-4086-865c-0402d4eecadc', '91413fc6-46c5-4141-80d0-baa31ff7473b', '/images/products/matte-black-mug-2.webp', 'Matte Black Mug, view 2', 2),
  ('d3dc7afe-d220-476b-84fa-df0df8623a9c', '5a8968d6-e265-4516-83bd-b35ab6e46b2d', '/images/products/mug-tree-stand.webp', 'Mug Tree Stand', 1),
  ('a0f06d0a-efc4-4447-81ff-e360bcc21418', '5a8968d6-e265-4516-83bd-b35ab6e46b2d', '/images/products/mug-tree-stand-2.webp', 'Mug Tree Stand, view 2', 2),
  ('c8350e23-0736-4a59-88a1-6592cffd1913', '6603dc40-0713-4787-811f-4ecc37eedfe4', '/images/products/countertop-blender.webp', 'Countertop Blender', 1),
  ('fe29a9e2-0acd-42e1-88dd-718af5a23a6a', '6603dc40-0713-4787-811f-4ecc37eedfe4', '/images/products/countertop-blender-2.webp', 'Countertop Blender, view 2', 2),
  ('8443c8aa-7de7-4485-8ce4-bd9b8ca09f4d', '6603dc40-0713-4787-811f-4ecc37eedfe4', '/images/products/countertop-blender-3.webp', 'Countertop Blender, view 3', 3),
  ('8468095d-ba4c-44eb-8b45-d53b1fcea825', 'f3036e8a-0430-4124-8f17-03ba29650077', '/images/products/hand-blender.webp', 'Hand Blender', 1),
  ('7a9b4389-8e55-432f-8bcf-fc761874189a', '9e71fc0a-c829-40d0-82dd-e6e3c4696981', '/images/products/20l-microwave-oven.webp', '20L Microwave Oven', 1),
  ('ab0f214f-285b-42da-8460-ade109978f81', '9e71fc0a-c829-40d0-82dd-e6e3c4696981', '/images/products/20l-microwave-oven-2.webp', '20L Microwave Oven, view 2', 2),
  ('19c2db28-b996-4d94-8bfe-b0b775e6d1f3', '9e71fc0a-c829-40d0-82dd-e6e3c4696981', '/images/products/20l-microwave-oven-3.webp', '20L Microwave Oven, view 3', 3),
  ('3b173760-4627-4fc4-882a-fbcfdd0e81be', '3ae60455-7dec-4ded-8abc-123f340adfbb', '/images/products/4-zone-electric-cooktop.webp', '4-Zone Electric Cooktop', 1),
  ('14ef2865-542b-485a-8b9f-76e0ee141255', '3ae60455-7dec-4ded-8abc-123f340adfbb', '/images/products/4-zone-electric-cooktop-2.webp', '4-Zone Electric Cooktop, view 2', 2),
  ('f957c0de-2d81-4a31-8fb6-e0732a9f1ca9', '3ae60455-7dec-4ded-8abc-123f340adfbb', '/images/products/4-zone-electric-cooktop-3.webp', '4-Zone Electric Cooktop, view 3', 3),
  ('c183427d-24cf-4b69-879c-c1b60da51b3e', 'fd3d41fe-d961-4bc0-8962-9633061be0c1', '/images/products/classic-table-lamp.webp', 'Classic Table Lamp', 1),
  ('f012f248-5348-4d03-86c6-49293b01dfa1', 'c7b12b47-9de0-4b1f-8949-6d3acbb1c19c', '/images/products/indoor-plant-with-black-pot.webp', 'Indoor Plant with Black Pot', 1),
  ('bb8a6e73-34aa-4315-8168-45d1f7b61a7f', 'c7b12b47-9de0-4b1f-8949-6d3acbb1c19c', '/images/products/indoor-plant-with-black-pot-2.webp', 'Indoor Plant with Black Pot, view 2', 2),
  ('1100571d-ab39-46a3-85f9-6d41514dcef9', 'c7b12b47-9de0-4b1f-8949-6d3acbb1c19c', '/images/products/indoor-plant-with-black-pot-3.webp', 'Indoor Plant with Black Pot, view 3', 3),
  ('66cab718-84e8-416e-8a39-da09d67d7254', '6171a2d3-6db6-4788-8d06-ed4f07fc619b', '/images/products/plant-on-metal-stand.webp', 'Plant on Metal Stand', 1),
  ('9d959d3f-1e15-44ad-8dd5-1a3405ec5530', '6171a2d3-6db6-4788-8d06-ed4f07fc619b', '/images/products/plant-on-metal-stand-2.webp', 'Plant on Metal Stand, view 2', 2),
  ('88e92b30-6d34-48a5-8c78-640ec2170b3c', '6171a2d3-6db6-4788-8d06-ed4f07fc619b', '/images/products/plant-on-metal-stand-3.webp', 'Plant on Metal Stand, view 3', 3),
  ('364ed7a8-fa92-48a6-861e-f6518e3dba34', '1358bc0f-479c-4721-821a-0d6c719a7f2f', '/images/products/family-tree-photo-frame.webp', 'Family Tree Photo Frame', 1),
  ('8f045225-04f8-4e21-8b1b-6fbab9a82c02', '6af4a5a2-9bd5-472d-8ff0-a6023713f96f', '/images/products/hanging-egg-swing-chair.webp', 'Hanging Egg Swing Chair', 1),
  ('cc617d5b-f29e-4d85-853b-be0c498f1120', '6af4a5a2-9bd5-472d-8ff0-a6023713f96f', '/images/products/hanging-egg-swing-chair-2.webp', 'Hanging Egg Swing Chair, view 2', 2),
  ('c0f8de2a-a3f2-41d4-8a50-b10397cb2b9f', '6af4a5a2-9bd5-472d-8ff0-a6023713f96f', '/images/products/hanging-egg-swing-chair-3.webp', 'Hanging Egg Swing Chair, view 3', 3),
  ('de854e35-9bf7-446a-8140-12508994907f', 'e3e88a91-6e8d-47b7-8abc-dc63d57bdd6d', '/images/products/blue-check-casual-shirt.webp', 'Blue Check Casual Shirt', 1),
  ('cd8518a5-2e6e-4967-82a0-80df0e0c02b2', 'e3e88a91-6e8d-47b7-8abc-dc63d57bdd6d', '/images/products/blue-check-casual-shirt-2.webp', 'Blue Check Casual Shirt, view 2', 2),
  ('deebbbe1-0bb1-4cec-81b9-7d2757b145d8', 'e3e88a91-6e8d-47b7-8abc-dc63d57bdd6d', '/images/products/blue-check-casual-shirt-3.webp', 'Blue Check Casual Shirt, view 3', 3),
  ('eeaaac12-cb2d-4f18-8704-08dfe3f0079c', 'fc95feb5-c8b4-4821-8fbf-187048aa4ce5', '/images/products/red-buffalo-plaid-shirt.webp', 'Red Buffalo Plaid Shirt', 1),
  ('15053ede-039a-4801-86ec-9fcd7662d486', 'fc95feb5-c8b4-4821-8fbf-187048aa4ce5', '/images/products/red-buffalo-plaid-shirt-2.webp', 'Red Buffalo Plaid Shirt, view 2', 2),
  ('f35a3bed-6864-495a-8a48-f02cb3653e41', 'fc95feb5-c8b4-4821-8fbf-187048aa4ce5', '/images/products/red-buffalo-plaid-shirt-3.webp', 'Red Buffalo Plaid Shirt, view 3', 3),
  ('41cb1573-afd9-4e7f-8f14-0c207f8244c2', '07981405-7a70-4616-8940-a3b03bd6b113', '/images/products/floral-short-sleeve-shirt.webp', 'Floral Short Sleeve Shirt', 1),
  ('5285177c-9ae1-4097-8303-ebd6aa6f6388', '07981405-7a70-4616-8940-a3b03bd6b113', '/images/products/floral-short-sleeve-shirt-2.webp', 'Floral Short Sleeve Shirt, view 2', 2),
  ('fd46ccf3-cf25-4c33-80eb-81b53cd7f91b', '07981405-7a70-4616-8940-a3b03bd6b113', '/images/products/floral-short-sleeve-shirt-3.webp', 'Floral Short Sleeve Shirt, view 3', 3),
  ('82cf4036-de02-42d6-89dc-54b3227f9b62', 'e3641824-1f80-4710-8ed3-a827840cd8c3', '/images/products/green-tartan-shirt.webp', 'Green Tartan Shirt', 1),
  ('d91dc5be-e5e9-44c8-817a-e162b81d6c6c', 'e3641824-1f80-4710-8ed3-a827840cd8c3', '/images/products/green-tartan-shirt-2.webp', 'Green Tartan Shirt, view 2', 2),
  ('808ac48e-f31a-469a-8b67-e7f200ebf765', 'e3641824-1f80-4710-8ed3-a827840cd8c3', '/images/products/green-tartan-shirt-3.webp', 'Green Tartan Shirt, view 3', 3),
  ('1193d69d-aa84-4241-8c7d-569e00e4fe2c', '256690f4-12e7-413a-80aa-0a7f7910fe22', '/images/products/blue-polka-swing-dress.webp', 'Blue Polka Swing Dress', 1),
  ('e23d2b1c-c8e1-456a-86c2-7cde310ab721', '256690f4-12e7-413a-80aa-0a7f7910fe22', '/images/products/blue-polka-swing-dress-2.webp', 'Blue Polka Swing Dress, view 2', 2),
  ('99a47fa9-b11e-4adf-8926-5b2d5a55e065', '256690f4-12e7-413a-80aa-0a7f7910fe22', '/images/products/blue-polka-swing-dress-3.webp', 'Blue Polka Swing Dress, view 3', 3),
  ('88543fec-fd42-40ed-8806-c2b2708b278a', '30f0a8cc-45b0-449c-8d3d-ceaf7680cac8', '/images/products/leaf-print-maxi-dress.webp', 'Leaf Print Maxi Dress', 1),
  ('dfa68662-d0d9-42b5-8066-a451746f84a8', '30f0a8cc-45b0-449c-8d3d-ceaf7680cac8', '/images/products/leaf-print-maxi-dress-2.webp', 'Leaf Print Maxi Dress, view 2', 2),
  ('0eae7de1-4891-4118-8bf3-3f85a94d0f07', '30f0a8cc-45b0-449c-8d3d-ceaf7680cac8', '/images/products/leaf-print-maxi-dress-3.webp', 'Leaf Print Maxi Dress, view 3', 3),
  ('1c618fb4-3954-4ce8-8c20-d4d3b14f8c9f', 'bb44752e-c3e8-43f4-86d4-4e218887a9fe', '/images/products/grey-button-front-dress.webp', 'Grey Button-Front Dress', 1),
  ('f62fb479-88d1-4ec3-8f21-e2de5742ae91', 'bb44752e-c3e8-43f4-86d4-4e218887a9fe', '/images/products/grey-button-front-dress-2.webp', 'Grey Button-Front Dress, view 2', 2),
  ('66ebca16-daaa-41b3-8bcb-1417679afffb', 'bb44752e-c3e8-43f4-86d4-4e218887a9fe', '/images/products/grey-button-front-dress-3.webp', 'Grey Button-Front Dress, view 3', 3),
  ('4d46a8c9-461a-4e26-84ea-518acc6c749c', '7348e00a-9e7e-42fb-8380-3ddd422094ad', '/images/products/teal-tiered-party-dress.webp', 'Teal Tiered Party Dress', 1),
  ('91309ab0-588d-42e0-8e29-9439e43fc010', '7348e00a-9e7e-42fb-8380-3ddd422094ad', '/images/products/teal-tiered-party-dress-2.webp', 'Teal Tiered Party Dress, view 2', 2),
  ('2feae31d-31e8-4b09-862a-51151e3f3054', '7348e00a-9e7e-42fb-8380-3ddd422094ad', '/images/products/teal-tiered-party-dress-3.webp', 'Teal Tiered Party Dress, view 3', 3),
  ('2d04995d-676e-45f1-83a0-50ffddefe9e5', 'f3a4cdbb-459c-478b-8009-a374e8411f68', '/images/products/tartan-bow-dress.webp', 'Tartan Bow Dress', 1),
  ('5b61fa97-6840-4931-8dbc-7c9f9ff7b4b5', 'f3a4cdbb-459c-478b-8009-a374e8411f68', '/images/products/tartan-bow-dress-2.webp', 'Tartan Bow Dress, view 2', 2),
  ('8e65518e-906e-497b-8a99-ac7e8e5fcb45', 'f3a4cdbb-459c-478b-8009-a374e8411f68', '/images/products/tartan-bow-dress-3.webp', 'Tartan Bow Dress, view 3', 3),
  ('96618d0f-76c2-4316-87d0-b6a727e6fd4f', '84ceedb3-9f7e-4355-82cc-69e4e672d5e6', '/images/products/black-floral-evening-gown.webp', 'Black Floral Evening Gown', 1),
  ('b2fd3c91-64b0-45ff-802a-17f9310f3175', '84ceedb3-9f7e-4355-82cc-69e4e672d5e6', '/images/products/black-floral-evening-gown-2.webp', 'Black Floral Evening Gown, view 2', 2),
  ('a711e624-9ba2-4fc7-8cfa-941adee0e10e', '84ceedb3-9f7e-4355-82cc-69e4e672d5e6', '/images/products/black-floral-evening-gown-3.webp', 'Black Floral Evening Gown, view 3', 3),
  ('bf600712-b8a2-4010-89b2-ca7c66550cea', 'a4fd2b09-a3a6-4339-809b-7b3829fd8ad0', '/images/products/white-and-red-sneakers.webp', 'White & Red Sneakers', 1),
  ('a46f6d6b-0740-427f-8d55-1b88302fa832', 'a4fd2b09-a3a6-4339-809b-7b3829fd8ad0', '/images/products/white-and-red-sneakers-2.webp', 'White & Red Sneakers, view 2', 2),
  ('44f7328d-6cdb-45d9-869b-de98d133a039', 'a4fd2b09-a3a6-4339-809b-7b3829fd8ad0', '/images/products/white-and-red-sneakers-3.webp', 'White & Red Sneakers, view 3', 3),
  ('10df92d7-6bbb-4afb-8446-7e87751ba8f9', 'be42252c-6e64-480d-8177-4692c8c1ae96', '/images/products/black-pointed-heels.webp', 'Black Pointed Heels', 1),
  ('a0e6de0c-61ca-4a1c-83ad-5b2b2f232f9e', 'be42252c-6e64-480d-8177-4692c8c1ae96', '/images/products/black-pointed-heels-2.webp', 'Black Pointed Heels, view 2', 2),
  ('34019817-53eb-4331-8af6-616efa1c3a1b', 'be42252c-6e64-480d-8177-4692c8c1ae96', '/images/products/black-pointed-heels-3.webp', 'Black Pointed Heels, view 3', 3),
  ('bc839af1-c3ef-4f42-8f18-b5606506db5a', 'd5dc0234-2c94-4825-8aa5-927f9b4a6d71', '/images/products/rose-gold-heels.webp', 'Rose Gold Heels', 1),
  ('2e1fa54b-cfa7-4ebf-84a6-ff4a2da44cf4', 'd5dc0234-2c94-4825-8aa5-927f9b4a6d71', '/images/products/rose-gold-heels-2.webp', 'Rose Gold Heels, view 2', 2),
  ('a1d5fb7a-0aac-4d87-86be-7e94f83f0f27', 'd5dc0234-2c94-4825-8aa5-927f9b4a6d71', '/images/products/rose-gold-heels-3.webp', 'Rose Gold Heels, view 3', 3),
  ('96d35efe-b730-48ee-8536-973061c8e596', '300c5ca2-692f-4994-804b-f460cf3d88d3', '/images/products/red-wedge-heels.webp', 'Red Wedge Heels', 1),
  ('bd3d8dad-c388-46df-84ed-c8040e2c9f42', '300c5ca2-692f-4994-804b-f460cf3d88d3', '/images/products/red-wedge-heels-2.webp', 'Red Wedge Heels, view 2', 2),
  ('67c03eeb-b1fa-49b2-8543-488ece40f9a5', '300c5ca2-692f-4994-804b-f460cf3d88d3', '/images/products/red-wedge-heels-3.webp', 'Red Wedge Heels, view 3', 3),
  ('b857cb42-3a2c-4073-8666-da239f1fdb37', '9a4abedf-83f1-4db9-8561-9c126ba9b262', '/images/products/navy-structured-handbag.webp', 'Navy Structured Handbag', 1),
  ('cf8105fc-b6f1-4abd-8982-739a22a2b332', '9a4abedf-83f1-4db9-8561-9c126ba9b262', '/images/products/navy-structured-handbag-2.webp', 'Navy Structured Handbag, view 2', 2),
  ('63abb9e6-c865-408e-86bd-e50cfe3c0336', '9a4abedf-83f1-4db9-8561-9c126ba9b262', '/images/products/navy-structured-handbag-3.webp', 'Navy Structured Handbag, view 3', 3),
  ('4c53be47-4155-4c78-80b8-72fe22c75816', '9a232c5f-b41f-4403-8724-8fdd3e0dd33c', '/images/products/white-mini-backpack.webp', 'White Mini Backpack', 1),
  ('4e39915f-5bbf-4754-88e0-7d7bac79e867', '9a232c5f-b41f-4403-8724-8fdd3e0dd33c', '/images/products/white-mini-backpack-2.webp', 'White Mini Backpack, view 2', 2),
  ('1734b579-69ee-403a-8dde-3b9df58f5830', '9a232c5f-b41f-4403-8724-8fdd3e0dd33c', '/images/products/white-mini-backpack-3.webp', 'White Mini Backpack, view 3', 3),
  ('0d332379-01a5-4215-889b-f0ed2f78a149', '8d5c94fd-bf18-42e7-84f8-64caf6b6e6e0', '/images/products/black-office-handbag.webp', 'Black Office Handbag', 1),
  ('7b8304ed-be5b-4c77-8302-772e12e2a838', '8d5c94fd-bf18-42e7-84f8-64caf6b6e6e0', '/images/products/black-office-handbag-2.webp', 'Black Office Handbag, view 2', 2),
  ('e58a96ba-433b-43fa-8bfa-ddec4cda7985', '8d5c94fd-bf18-42e7-84f8-64caf6b6e6e0', '/images/products/black-office-handbag-3.webp', 'Black Office Handbag, view 3', 3),
  ('d625a0b2-c91f-4b8b-8c4f-401e5b614e26', '2a56c169-6ed1-4937-8172-cfddc4fa8d7a', '/images/products/brown-strap-chronograph-watch.webp', 'Brown Strap Chronograph Watch', 1),
  ('fa04c0a1-8c4a-4e0c-860b-0c6c06221d87', '2a56c169-6ed1-4937-8172-cfddc4fa8d7a', '/images/products/brown-strap-chronograph-watch-2.webp', 'Brown Strap Chronograph Watch, view 2', 2),
  ('f7e625fe-6583-4a32-8ca5-9e32ca3d9f0a', '2a56c169-6ed1-4937-8172-cfddc4fa8d7a', '/images/products/brown-strap-chronograph-watch-3.webp', 'Brown Strap Chronograph Watch, view 3', 3),
  ('b32e502e-f228-4dc3-8e18-b23406a764a5', '25554ae8-816e-420c-88ce-7febbd35e848', '/images/products/gold-tone-bracelet-watch.webp', 'Gold-Tone Bracelet Watch', 1),
  ('d3d517ac-0273-4949-8c50-8b5f6530a271', '25554ae8-816e-420c-88ce-7febbd35e848', '/images/products/gold-tone-bracelet-watch-2.webp', 'Gold-Tone Bracelet Watch, view 2', 2),
  ('6e5228b4-8f83-4dc7-84a0-44589d04d7b7', '25554ae8-816e-420c-88ce-7febbd35e848', '/images/products/gold-tone-bracelet-watch-3.webp', 'Gold-Tone Bracelet Watch, view 3', 3),
  ('fdb7dbc6-c3dc-40ac-85da-e14ae1bab33c', '2617bbff-852d-4a57-8adc-9470b18127c8', '/images/products/silver-mesh-dress-watch.webp', 'Silver Mesh Dress Watch', 1),
  ('dc1f61ac-86ab-48ce-81d4-7fae76034a82', '2617bbff-852d-4a57-8adc-9470b18127c8', '/images/products/silver-mesh-dress-watch-2.webp', 'Silver Mesh Dress Watch, view 2', 2),
  ('17f4687f-f673-4f0d-80da-0066fe25dfcf', '2617bbff-852d-4a57-8adc-9470b18127c8', '/images/products/silver-mesh-dress-watch-3.webp', 'Silver Mesh Dress Watch, view 3', 3),
  ('bf55b6d1-e652-4b4e-8843-1c3417d2df61', 'c3f79bf2-8ea9-4542-87fd-0bb73628958c', '/images/products/tortoise-half-rim-sunglasses.webp', 'Tortoise Half-Rim Sunglasses', 1),
  ('a9440ec2-a929-4ada-8d0b-895bdcca8e1c', 'c3f79bf2-8ea9-4542-87fd-0bb73628958c', '/images/products/tortoise-half-rim-sunglasses-2.webp', 'Tortoise Half-Rim Sunglasses, view 2', 2),
  ('f4e9d0d4-95d1-457e-833f-e806c6ff1521', 'c3f79bf2-8ea9-4542-87fd-0bb73628958c', '/images/products/tortoise-half-rim-sunglasses-3.webp', 'Tortoise Half-Rim Sunglasses, view 3', 3),
  ('0040ecee-88c0-45eb-8a1a-dee6b1a56971', 'dbe0e774-df4c-4fac-88e2-eb6aec4ab631', '/images/products/aviator-gradient-sunglasses.webp', 'Aviator Gradient Sunglasses', 1),
  ('c52f4c3a-61f0-4403-8010-33e754379e0b', 'dbe0e774-df4c-4fac-88e2-eb6aec4ab631', '/images/products/aviator-gradient-sunglasses-2.webp', 'Aviator Gradient Sunglasses, view 2', 2),
  ('f97ecf3c-4efc-4811-821f-a5a10dc7e1f1', 'dbe0e774-df4c-4fac-88e2-eb6aec4ab631', '/images/products/aviator-gradient-sunglasses-3.webp', 'Aviator Gradient Sunglasses, view 3', 3),
  ('d636d7c6-c6a4-4335-83de-f62a17c9d4fe', '86741946-1903-4596-8fca-13e69a20491d', '/images/products/green-lens-sunglasses.webp', 'Green Lens Sunglasses', 1),
  ('b2ef3e1b-eaae-4598-8c3d-2c90514474ce', '86741946-1903-4596-8fca-13e69a20491d', '/images/products/green-lens-sunglasses-2.webp', 'Green Lens Sunglasses, view 2', 2),
  ('45ab592b-fcf3-4810-8a17-967ec4debdfc', '86741946-1903-4596-8fca-13e69a20491d', '/images/products/green-lens-sunglasses-3.webp', 'Green Lens Sunglasses, view 3', 3),
  ('f4339b5a-77c8-451e-81b3-bbab4b9ac0d6', 'e8fa31fb-32cb-472b-8c70-97cb2a5a5752', '/images/products/emerald-drop-earrings.webp', 'Emerald Drop Earrings', 1),
  ('2a624793-d253-427f-8afb-b91ecae7561b', 'e8fa31fb-32cb-472b-8c70-97cb2a5a5752', '/images/products/emerald-drop-earrings-2.webp', 'Emerald Drop Earrings, view 2', 2),
  ('a4b74701-48ff-44b3-845a-4d4bf54c9715', 'e8fa31fb-32cb-472b-8c70-97cb2a5a5752', '/images/products/emerald-drop-earrings-3.webp', 'Emerald Drop Earrings, view 3', 3),
  ('047dca2c-c3cc-4161-8c8e-5788b42dc1fb', 'c0cd360a-51c7-46ff-8009-cf8947266520', '/images/products/green-check-hoop-earrings.webp', 'Green Check Hoop Earrings', 1),
  ('4df1ed61-5dd6-4380-85cc-657823edd7f4', 'c0cd360a-51c7-46ff-8009-cf8947266520', '/images/products/green-check-hoop-earrings-2.webp', 'Green Check Hoop Earrings, view 2', 2),
  ('315aa5e5-1bf5-431b-8e41-208bb3cc3ad7', 'c0cd360a-51c7-46ff-8009-cf8947266520', '/images/products/green-check-hoop-earrings-3.webp', 'Green Check Hoop Earrings, view 3', 3),
  ('ed0f9170-2152-4094-866b-373e9305a6e9', '9a5fa3b6-0943-4158-81c5-c954e12158d8', '/images/products/tropical-leaf-earrings.webp', 'Tropical Leaf Earrings', 1),
  ('c8331d14-c3f1-4b74-8ded-d19ef06cfdd2', '9a5fa3b6-0943-4158-81c5-c954e12158d8', '/images/products/tropical-leaf-earrings-2.webp', 'Tropical Leaf Earrings, view 2', 2),
  ('dc391828-aeb3-47f1-83c6-c185e3160e35', '9a5fa3b6-0943-4158-81c5-c954e12158d8', '/images/products/tropical-leaf-earrings-3.webp', 'Tropical Leaf Earrings, view 3', 3),
  ('c21add92-546f-4069-8b88-ecd0fcf984f5', '0ef086a2-b981-4486-8a03-2abe18c1e7a3', '/images/products/classic-red-lipstick.webp', 'Classic Red Lipstick', 1),
  ('06d3e61c-2554-4a59-86c0-c4e13887359a', '60693d20-7a37-4938-88a9-e532b5ff71c4', '/images/products/12-shade-eyeshadow-palette.webp', '12-Shade Eyeshadow Palette', 1),
  ('bbc3683f-5a81-4e38-87f2-c17c7b5d74c8', '6b264d14-a6cf-4dce-8dad-c11f6ae34ee2', '/images/products/compact-face-powder.webp', 'Compact Face Powder', 1),
  ('04302f77-ddf6-46d2-89b9-58609ab76bfe', '8ab59149-cf40-4364-8075-b4238a90890c', '/images/products/red-nail-polish.webp', 'Red Nail Polish', 1),
  ('ca37d22a-b5ec-4cd9-8c77-2afd397565f0', '02e3c82e-b620-42ca-881f-be9c3836110b', '/images/products/cricket-bat.webp', 'Cricket Bat', 1),
  ('8bd16e35-fde9-411f-8b00-fe9b3652ff71', '4d5efa4a-06fb-494e-8d8a-996e9bd99d07', '/images/products/leather-cricket-ball.webp', 'Leather Cricket Ball', 1),
  ('e5201a86-6627-423c-8b6b-5646fe5286d6', '723dbea7-56ae-4954-8054-4a3aee3a1c18', '/images/products/cricket-helmet-with-grill.webp', 'Cricket Helmet with Grill', 1),
  ('dd5fcbaa-f249-444b-8ee0-2257a661ce22', '723dbea7-56ae-4954-8054-4a3aee3a1c18', '/images/products/cricket-helmet-with-grill-2.webp', 'Cricket Helmet with Grill, view 2', 2),
  ('783e1f87-b51a-4991-88bb-19524f945c13', '723dbea7-56ae-4954-8054-4a3aee3a1c18', '/images/products/cricket-helmet-with-grill-3.webp', 'Cricket Helmet with Grill, view 3', 3),
  ('47768655-ecb7-498d-8ac0-ba2054548163', 'a14f4b82-44c4-46ec-88dc-ae42a5551748', '/images/products/wooden-wicket-set.webp', 'Wooden Wicket Set', 1),
  ('6e4211ec-2c0c-463d-8c74-132e66735872', '58092157-9437-46d8-8b06-7c6baa08f39e', '/images/products/classic-football.webp', 'Classic Football', 1),
  ('fad521f7-00b0-40e9-89f1-760d8e8b15d1', '0744691c-7012-4a61-8670-f2df78fd7049', '/images/products/volleyball.webp', 'Volleyball', 1),
  ('b5a231f5-d6ab-4931-8aac-f90720526fef', '7f527b85-fbfc-4842-863c-29d4e7a3ecac', '/images/products/tennis-racket.webp', 'Tennis Racket', 1),
  ('7491b799-2330-4e53-840e-8a65562d6cec', '788ac865-b7b7-4473-807e-17d39aa4f5a9', '/images/products/feather-shuttlecocks.webp', 'Feather Shuttlecocks', 1),
  ('60b278ef-9a93-43ef-8f3a-2e2abcf28dc3', '3209ad54-42ea-47bb-8851-f2a02bbd760b', '/images/products/ring-light-with-stand.webp', 'Ring Light with Stand', 1),
  ('bd721ddc-2623-44db-8c10-a1b5ebe4beee', 'c0ee97d6-1204-497b-8973-5f60e8773264', '/images/products/phone-tripod.webp', 'Phone Tripod', 1),
  ('ec05a35f-cde2-4f2a-8509-7fd7feac54ec', 'c0ee97d6-1204-497b-8973-5f60e8773264', '/images/products/phone-tripod-2.webp', 'Phone Tripod, view 2', 2),
  ('9973c099-0abb-4c6a-8ca2-c61cc84c55de', 'd905d714-7fa5-4073-8843-ab6a199aa2fa', '/images/products/extendable-selfie-stick.webp', 'Extendable Selfie Stick', 1)
on conflict do nothing;

insert into public.product_variants (id, product_id, sku, options, price, stock, sort_order) values
  ('443e89d0-9ade-4dfa-8f87-3ab94c451f41', '79de3877-a323-4528-89db-c978aaad88ba', 'KK-071', '{}', null, 3, 1),
  ('5ad1b022-0c34-4aeb-878f-a4ee6a03c354', 'b86bd00b-a3da-4e42-8fd8-68070aa872d8', 'KK-068-24CM', '{"Size":"24 cm"}', null, 10, 1),
  ('e77667f3-1345-4b69-8985-12becbd6946a', 'b86bd00b-a3da-4e42-8fd8-68070aa872d8', 'KK-068-28CM', '{"Size":"28 cm"}', 2950, 15, 2),
  ('39e8ae2d-5397-46ff-8069-8b7d89afb2d4', 'bc18506c-22f8-4bbd-8f2b-cf19cfc19f79', 'KK-052', '{}', null, 17, 1),
  ('5a2adb15-0df2-43b2-833d-8806b8f674b3', 'b8786395-a8fc-4a6f-88bf-710d4fa3ef7e', 'KK-053', '{}', null, 24, 1),
  ('d64a01d4-fda9-4d2a-8318-71444a8cd247', '1ba39069-a91b-4fde-8121-971b873f2e71', 'KK-060', '{}', null, 8, 1),
  ('e63a6164-5da0-4549-83bb-a67356e4e0be', 'df3078eb-22f8-4d5e-8b87-4f143d670db4', 'KK-054', '{}', null, 15, 1),
  ('539d7edb-bfb4-4a75-8f37-c9cf0d8c05b8', '3d3a6c3c-2c93-4400-8509-54585d8b327f', 'KK-065', '{}', null, 22, 1),
  ('27122ebc-e7c0-4273-82ba-9f846a3c280c', 'a1c3eb96-725c-4e73-8398-036473a40aeb', 'KK-073', '{}', null, 6, 1),
  ('4609ff79-953a-4316-8e72-25a9bc5c4d00', '2cfaf2d6-4ba1-49af-82bf-2c4a2512811d', 'KK-048', '{}', null, 13, 1),
  ('ac4faf49-51ee-4b4b-8777-4b0618638430', '91413fc6-46c5-4141-80d0-baa31ff7473b', 'KK-049', '{}', null, 20, 1),
  ('f068312a-4956-4cf4-81d3-c629eaa572d7', '5a8968d6-e265-4516-83bd-b35ab6e46b2d', 'KK-067', '{}', null, 4, 1),
  ('a1470836-dd84-4314-83b6-8b385192c10f', '6603dc40-0713-4787-811f-4ecc37eedfe4', 'KK-051', '{}', null, 11, 1),
  ('2919357c-5e4f-4c9d-8d66-77ad93ce7697', 'f3036e8a-0430-4124-8f17-03ba29650077', 'KK-061', '{}', null, 18, 1),
  ('5427906a-6870-4601-81e8-f88eb6ea1561', '9e71fc0a-c829-40d0-82dd-e6e3c4696981', 'KK-066', '{}', null, 25, 1),
  ('a2a388ef-2c93-4cfc-87cb-145704725565', '3ae60455-7dec-4ded-8abc-123f340adfbb', 'KK-056', '{}', null, 9, 1),
  ('78ad2585-7c70-4008-86f1-d4b6fb7a9f1c', 'fd3d41fe-d961-4bc0-8962-9633061be0c1', 'KK-047', '{}', null, 16, 1),
  ('bf44ce81-d959-4a72-891d-010189c00ee0', 'c7b12b47-9de0-4b1f-8949-6d3acbb1c19c', 'KK-046', '{}', null, 23, 1),
  ('8190b56a-68a1-4277-8722-dfb9c39dbd1a', '6171a2d3-6db6-4788-8d06-ed4f07fc619b', 'KK-045', '{}', null, 7, 1),
  ('5d594de9-9a87-4500-8693-d38943156305', '1358bc0f-479c-4721-821a-0d6c719a7f2f', 'KK-044', '{}', null, 14, 1),
  ('875ae44c-5e54-4bfc-8bf4-74bd09070915', '6af4a5a2-9bd5-472d-8ff0-a6023713f96f', 'KK-043', '{}', null, 21, 1),
  ('913d72c1-fe87-41fe-8685-26a780b2f142', 'e3e88a91-6e8d-47b7-8abc-dc63d57bdd6d', 'KK-083-S', '{"Size":"S"}', null, 5, 1),
  ('f88d6c88-820d-4330-8e0e-3b3cbdea9148', 'e3e88a91-6e8d-47b7-8abc-dc63d57bdd6d', 'KK-083-M', '{"Size":"M"}', null, 10, 2),
  ('c6070064-4eb0-4bb5-8126-bfc1db4dd70b', 'e3e88a91-6e8d-47b7-8abc-dc63d57bdd6d', 'KK-083-L', '{"Size":"L"}', null, 15, 3),
  ('7aac6c3f-49a6-4f91-83f1-8abf2d68c17c', 'e3e88a91-6e8d-47b7-8abc-dc63d57bdd6d', 'KK-083-XL', '{"Size":"XL"}', null, 20, 4),
  ('aafda044-8168-4f30-835f-7a8cb814ec10', 'fc95feb5-c8b4-4821-8fbf-187048aa4ce5', 'KK-085-S', '{"Size":"S"}', null, 12, 1),
  ('11dfaaea-ede0-4b45-8281-f46f4035a62c', 'fc95feb5-c8b4-4821-8fbf-187048aa4ce5', 'KK-085-M', '{"Size":"M"}', null, 17, 2),
  ('47c615cb-2aad-4a8b-8fc5-a7435686e9ed', 'fc95feb5-c8b4-4821-8fbf-187048aa4ce5', 'KK-085-L', '{"Size":"L"}', null, 22, 3),
  ('b0da3b7f-3968-4460-8d7f-d216e58a0a43', 'fc95feb5-c8b4-4821-8fbf-187048aa4ce5', 'KK-085-XL', '{"Size":"XL"}', null, 0, 4),
  ('844479a1-28e1-4cb3-8cf0-611b66cb3295', '07981405-7a70-4616-8940-a3b03bd6b113', 'KK-086-S', '{"Size":"S"}', null, 19, 1),
  ('3ed1a5bf-ceeb-485d-851f-24f3c1e4f3d4', '07981405-7a70-4616-8940-a3b03bd6b113', 'KK-086-M', '{"Size":"M"}', null, 24, 2),
  ('8ebe3bc1-2567-4d82-8764-15428c5290ae', '07981405-7a70-4616-8940-a3b03bd6b113', 'KK-086-L', '{"Size":"L"}', null, 6, 3),
  ('ef9b8258-e631-4d4d-857e-f173567c523b', '07981405-7a70-4616-8940-a3b03bd6b113', 'KK-086-XL', '{"Size":"XL"}', null, 11, 4),
  ('1a9e2578-8340-411b-82cc-15ccfbce8903', 'e3641824-1f80-4710-8ed3-a827840cd8c3', 'KK-087-S', '{"Size":"S"}', null, 3, 1),
  ('d25c7029-26fa-48a9-89fc-b6707429e2b1', 'e3641824-1f80-4710-8ed3-a827840cd8c3', 'KK-087-M', '{"Size":"M"}', null, 8, 2),
  ('45591088-1caf-44f7-8be6-ce4c99cca1df', 'e3641824-1f80-4710-8ed3-a827840cd8c3', 'KK-087-L', '{"Size":"L"}', null, 13, 3),
  ('354d0e20-f3d9-442e-8b42-8194ae150c2a', 'e3641824-1f80-4710-8ed3-a827840cd8c3', 'KK-087-XL', '{"Size":"XL"}', null, 18, 4),
  ('f5dbe22a-6562-4dfa-8581-911bc0bb4e85', '256690f4-12e7-413a-80aa-0a7f7910fe22', 'KK-162-S', '{"Size":"S"}', null, 10, 1),
  ('b6729a85-f5c7-4f0d-8e65-ea787d95ad04', '256690f4-12e7-413a-80aa-0a7f7910fe22', 'KK-162-M', '{"Size":"M"}', null, 15, 2),
  ('f389af2e-5dc1-451c-8656-4a03cbc1fa9a', '256690f4-12e7-413a-80aa-0a7f7910fe22', 'KK-162-L', '{"Size":"L"}', null, 20, 3),
  ('9228345d-102d-4a64-8fde-eeb39a2e45fb', '256690f4-12e7-413a-80aa-0a7f7910fe22', 'KK-162-XL', '{"Size":"XL"}', null, 0, 4),
  ('71811be3-913b-40e4-875e-8712bebe4eed', '30f0a8cc-45b0-449c-8d3d-ceaf7680cac8', 'KK-163-S', '{"Size":"S"}', null, 17, 1),
  ('3ed7535c-90d1-4409-87af-732ea1a6f79b', '30f0a8cc-45b0-449c-8d3d-ceaf7680cac8', 'KK-163-M', '{"Size":"M"}', null, 22, 2),
  ('238c48cf-ae82-4e14-888e-7e3fdf5d1708', '30f0a8cc-45b0-449c-8d3d-ceaf7680cac8', 'KK-163-L', '{"Size":"L"}', null, 4, 3),
  ('21ecf47c-8f94-494c-8af4-c3d68b369e08', '30f0a8cc-45b0-449c-8d3d-ceaf7680cac8', 'KK-163-XL', '{"Size":"XL"}', null, 9, 4),
  ('2600d04c-7e59-43aa-8301-20d75a6eeec2', 'bb44752e-c3e8-43f4-86d4-4e218887a9fe', 'KK-164-S', '{"Size":"S"}', null, 24, 1),
  ('bc59ef08-5355-47fd-85be-d6c3f85e818c', 'bb44752e-c3e8-43f4-86d4-4e218887a9fe', 'KK-164-M', '{"Size":"M"}', null, 6, 2),
  ('091006c7-ca8e-4055-83e4-0c2e84f25003', 'bb44752e-c3e8-43f4-86d4-4e218887a9fe', 'KK-164-L', '{"Size":"L"}', null, 11, 3),
  ('078155be-4146-46bb-83eb-a196c0e12498', 'bb44752e-c3e8-43f4-86d4-4e218887a9fe', 'KK-164-XL', '{"Size":"XL"}', null, 16, 4),
  ('af6e6919-5333-46b5-841f-573361b4d295', '7348e00a-9e7e-42fb-8380-3ddd422094ad', 'KK-165-S', '{"Size":"S"}', null, 8, 1),
  ('9d91ee0f-26bb-427c-8bf9-1e454b714d86', '7348e00a-9e7e-42fb-8380-3ddd422094ad', 'KK-165-M', '{"Size":"M"}', null, 13, 2),
  ('b82142b3-96cf-42b2-8e10-52e325ed9b00', '7348e00a-9e7e-42fb-8380-3ddd422094ad', 'KK-165-L', '{"Size":"L"}', null, 18, 3),
  ('be2d0d3b-382c-4e10-81fc-da0d235a4f43', '7348e00a-9e7e-42fb-8380-3ddd422094ad', 'KK-165-XL', '{"Size":"XL"}', null, 0, 4),
  ('28a472df-03b9-455b-863e-2bb6daf43207', 'f3a4cdbb-459c-478b-8009-a374e8411f68', 'KK-166-S', '{"Size":"S"}', null, 15, 1),
  ('b17993d1-2f29-42d6-80d3-834fa89de3bd', 'f3a4cdbb-459c-478b-8009-a374e8411f68', 'KK-166-M', '{"Size":"M"}', null, 20, 2),
  ('1d5d6302-d756-4de0-867e-0d6c383892a2', 'f3a4cdbb-459c-478b-8009-a374e8411f68', 'KK-166-L', '{"Size":"L"}', null, 25, 3),
  ('3cce7f8a-a9b4-437b-81c2-c612afa43b39', 'f3a4cdbb-459c-478b-8009-a374e8411f68', 'KK-166-XL', '{"Size":"XL"}', null, 7, 4),
  ('af8083c0-ae33-4664-8e53-8b6ad28112e1', '84ceedb3-9f7e-4355-82cc-69e4e672d5e6', 'KK-177-S', '{"Size":"S"}', null, 22, 1),
  ('187bdd7d-20d1-410a-8b79-e450c1b91775', '84ceedb3-9f7e-4355-82cc-69e4e672d5e6', 'KK-177-M', '{"Size":"M"}', null, 4, 2),
  ('4fbe09bd-5d25-4fee-85bd-10557d6d9ab4', '84ceedb3-9f7e-4355-82cc-69e4e672d5e6', 'KK-177-L', '{"Size":"L"}', null, 9, 3),
  ('47290d92-ae50-421b-8525-732d92da55c6', '84ceedb3-9f7e-4355-82cc-69e4e672d5e6', 'KK-177-XL', '{"Size":"XL"}', null, 14, 4),
  ('1ea572cc-8585-4e00-8d8f-9eba373444f5', 'a4fd2b09-a3a6-4339-809b-7b3829fd8ad0', 'KK-092-40', '{"Size":"40"}', null, 6, 1),
  ('55765a96-7c8f-4f54-83e2-4e5d4a8b9dd0', 'a4fd2b09-a3a6-4339-809b-7b3829fd8ad0', 'KK-092-41', '{"Size":"41"}', null, 11, 2),
  ('ae605bb3-e435-4870-8380-578a9d49a465', 'a4fd2b09-a3a6-4339-809b-7b3829fd8ad0', 'KK-092-42', '{"Size":"42"}', null, 16, 3),
  ('fe1fff16-16ea-4e5e-86ea-651c0699ec00', 'a4fd2b09-a3a6-4339-809b-7b3829fd8ad0', 'KK-092-43', '{"Size":"43"}', null, 21, 4),
  ('e877ffbd-3295-4ba2-8281-9c379c093c3a', 'a4fd2b09-a3a6-4339-809b-7b3829fd8ad0', 'KK-092-44', '{"Size":"44"}', null, 0, 5),
  ('9ddf831c-3ae3-49b7-8557-d8a739e88752', 'be42252c-6e64-480d-8177-4692c8c1ae96', 'KK-188-36', '{"Size":"36"}', null, 13, 1),
  ('1472ce52-da00-4a3d-8335-d2f9f6df0ee5', 'be42252c-6e64-480d-8177-4692c8c1ae96', 'KK-188-37', '{"Size":"37"}', null, 18, 2),
  ('069c81c9-5399-4496-86aa-8b86270dbe32', 'be42252c-6e64-480d-8177-4692c8c1ae96', 'KK-188-38', '{"Size":"38"}', null, 23, 3),
  ('a3cb0cae-5e83-4311-8cad-e6eb062280be', 'be42252c-6e64-480d-8177-4692c8c1ae96', 'KK-188-39', '{"Size":"39"}', null, 5, 4),
  ('c32f968e-2482-4238-876f-23a3e644dd17', 'be42252c-6e64-480d-8177-4692c8c1ae96', 'KK-188-40', '{"Size":"40"}', null, 10, 5),
  ('c3f95daf-b0aa-4030-853b-0477317dd651', 'd5dc0234-2c94-4825-8aa5-927f9b4a6d71', 'KK-187-36', '{"Size":"36"}', null, 20, 1),
  ('8c379e1b-d007-4815-8934-4bfe1b2a6dd4', 'd5dc0234-2c94-4825-8aa5-927f9b4a6d71', 'KK-187-37', '{"Size":"37"}', null, 25, 2),
  ('296edefd-fc53-47ea-8ade-16a251ad69b4', 'd5dc0234-2c94-4825-8aa5-927f9b4a6d71', 'KK-187-38', '{"Size":"38"}', null, 7, 3),
  ('af14b512-4e03-4803-8d35-accc29738c41', 'd5dc0234-2c94-4825-8aa5-927f9b4a6d71', 'KK-187-39', '{"Size":"39"}', null, 12, 4),
  ('d18c93fc-9fe2-4b0c-8015-f9daa1149003', 'd5dc0234-2c94-4825-8aa5-927f9b4a6d71', 'KK-187-40', '{"Size":"40"}', null, 17, 5),
  ('c043f482-204c-43eb-879c-b55c0fab80ce', '300c5ca2-692f-4994-804b-f460cf3d88d3', 'KK-189-36', '{"Size":"36"}', null, 4, 1),
  ('dbf9436a-96a7-4fbd-85c4-de144bc57051', '300c5ca2-692f-4994-804b-f460cf3d88d3', 'KK-189-37', '{"Size":"37"}', null, 9, 2),
  ('71fe8c62-a8ca-4b21-88f9-09c5ddb096a7', '300c5ca2-692f-4994-804b-f460cf3d88d3', 'KK-189-38', '{"Size":"38"}', null, 14, 3),
  ('facbc34f-9d33-4867-828d-4baf6985dffc', '300c5ca2-692f-4994-804b-f460cf3d88d3', 'KK-189-39', '{"Size":"39"}', null, 19, 4),
  ('14df785b-bcc4-4c67-853f-d9d444e60443', '300c5ca2-692f-4994-804b-f460cf3d88d3', 'KK-189-40', '{"Size":"40"}', null, 0, 5),
  ('da0ba396-0208-40b9-87b0-308a4248c064', '9a4abedf-83f1-4db9-8561-9c126ba9b262', 'KK-172', '{}', null, 11, 1),
  ('8a130413-897d-4500-8f54-b2c048a34922', '9a232c5f-b41f-4403-8724-8fdd3e0dd33c', 'KK-175', '{}', null, 18, 1),
  ('632cf282-5c80-4d96-838c-3454cdb24b41', '8d5c94fd-bf18-42e7-84f8-64caf6b6e6e0', 'KK-176', '{}', null, 25, 1),
  ('fd147a11-cbe4-4ce1-858c-5027cad59e20', '2a56c169-6ed1-4937-8172-cfddc4fa8d7a', 'KK-093', '{}', null, 9, 1),
  ('bc5cdc77-9ba4-46a5-8bb3-b6af30c5a436', '25554ae8-816e-420c-88ce-7febbd35e848', 'KK-193', '{}', null, 16, 1),
  ('d35d384e-a746-45f0-85cc-f3458e68b3e8', '2617bbff-852d-4a57-8adc-9470b18127c8', 'KK-194', '{}', null, 23, 1),
  ('30ede653-5cd4-481a-8fcd-15cb66f83ea2', 'c3f79bf2-8ea9-4542-87fd-0bb73628958c', 'KK-154', '{}', null, 7, 1),
  ('beb16e78-bf50-4275-8b1e-e74909d08a1b', 'dbe0e774-df4c-4fac-88e2-eb6aec4ab631', 'KK-155', '{}', null, 14, 1),
  ('42515b86-3908-47fe-8f3a-eee470a83a74', '86741946-1903-4596-8fca-13e69a20491d', 'KK-156', '{}', null, 21, 1),
  ('b49f8573-549d-41e5-87f7-4fd2c4405df0', 'e8fa31fb-32cb-472b-8c70-97cb2a5a5752', 'KK-182', '{}', null, 5, 1),
  ('8ecf8600-bf6d-442e-8427-f5ff145c65fd', 'c0cd360a-51c7-46ff-8009-cf8947266520', 'KK-183', '{}', null, 12, 1),
  ('60c4d78d-3155-4c7f-825f-0bffe2abf477', '9a5fa3b6-0943-4158-81c5-c954e12158d8', 'KK-184', '{}', null, 19, 1),
  ('817eaafd-e262-43c8-8388-3e3de6b0f04c', '0ef086a2-b981-4486-8a03-2abe18c1e7a3', 'KK-004', '{}', null, 3, 1),
  ('fcce2c4a-4eb2-4269-8e15-05f77531eb04', '60693d20-7a37-4938-88a9-e532b5ff71c4', 'KK-002', '{}', null, 10, 1),
  ('e3b80a07-4df9-4fea-8e53-2c9b8a389f90', '6b264d14-a6cf-4dce-8dad-c11f6ae34ee2', 'KK-003', '{}', null, 17, 1),
  ('20edf29b-7737-4df6-8096-aed706c20d09', '8ab59149-cf40-4364-8075-b4238a90890c', 'KK-005', '{}', null, 24, 1),
  ('4bace7be-2dbe-4704-8035-c274fa0a0e5e', '02e3c82e-b620-42ca-881f-be9c3836110b', 'KK-143', '{}', null, 8, 1),
  ('3e560eec-e1d4-4a62-8509-2eafef51c4f0', '4d5efa4a-06fb-494e-8d8a-996e9bd99d07', 'KK-142', '{}', null, 15, 1),
  ('1d478b75-2b27-4c41-8ca7-bcb1a74546fa', '723dbea7-56ae-4954-8054-4a3aee3a1c18', 'KK-144', '{}', null, 22, 1),
  ('8c7961e1-e102-437c-8f0a-ff11b5830263', 'a14f4b82-44c4-46ec-88dc-ae42a5551748', 'KK-145', '{}', null, 0, 1),
  ('7d03d404-6381-4eeb-8901-5e2c5d29efe7', '58092157-9437-46d8-8b06-7c6baa08f39e', 'KK-147', '{}', null, 13, 1),
  ('df4a86f4-fc2f-4b46-836d-8f2ffda52861', '0744691c-7012-4a61-8670-f2df78fd7049', 'KK-153', '{}', null, 20, 1),
  ('647d1b72-360d-427e-8083-08d4f6d9223e', '7f527b85-fbfc-4842-863c-29d4e7a3ecac', 'KK-152', '{}', null, 4, 1),
  ('22f4b18b-24f5-4773-8575-9c758cc9c25d', '788ac865-b7b7-4473-807e-17d39aa4f5a9', 'KK-146', '{}', null, 11, 1),
  ('c02b3d1d-9a1d-4fb5-8683-4e6d9b9bf022', '3209ad54-42ea-47bb-8851-f2a02bbd760b', 'KK-110', '{}', null, 18, 1),
  ('c14ba299-f667-44f5-8bda-6d9317275bcf', 'c0ee97d6-1204-497b-8973-5f60e8773264', 'KK-109', '{}', null, 25, 1),
  ('bf6d5be7-d310-4573-8ff4-766b643cee5f', 'd905d714-7fa5-4073-8843-ab6a199aa2fa', 'KK-111', '{}', null, 9, 1)
on conflict do nothing;

commit;

-- Demo slides, popups and a discount code. Change or delete them in the admin panel.
begin;

update public.store_settings
   set announcements = array['Cash on delivery across Pakistan', 'Use code WELCOME10 for 10% off your first order', '7-day exchange on every order']
 where id = 1 and announcements = '{}';

insert into public.coupons (id, code, type, value, min_subtotal, max_discount) values
  ('00000000-0000-4000-8000-00000000c001', 'WELCOME10', 'percent', 10, 2000, 1000)
on conflict do nothing;

insert into public.banners (id, title, subtitle, image_url, cta_label, cta_href, theme, sort_order) values
  ('00000000-0000-4000-8000-00000000b001', 'A kitchen that works as hard as you', 'Cookware and appliances for everyday cooking, from karahi to chai.', '/images/products/countertop-blender.webp', 'Shop home & kitchen', '/category/home-kitchen', 'orange', 1),
  ('00000000-0000-4000-8000-00000000b002', 'Match day starts here', 'Bats, balls and gear for the street, the park and the club.', '/images/products/cricket-bat.webp', 'Shop sports', '/category/sports', 'light', 2)
on conflict do nothing;

insert into public.popups (id, name, type, title, body, image_url, coupon_code, cta_label, cta_href, position, theme, trigger, trigger_value, frequency, pages, sort_order) values
  ('00000000-0000-4000-8000-00000000a001', 'Welcome offer', 'coupon', '10% off your first order', 'Spend Rs. 2,000 or more and use this code at checkout.', '/images/products/navy-structured-handbag.webp', 'WELCOME10', 'Start shopping', '/products', 'center', 'navy', 'delay', 4, 'day', 'home', 1),
  ('00000000-0000-4000-8000-00000000a002', 'Newsletter', 'newsletter', 'Hear about sales first', 'One short email when prices drop. No spam.', null, null, 'Sign me up', null, 'corner', 'light', 'scroll', 60, 'once', 'products', 2)
on conflict do nothing;

commit;
