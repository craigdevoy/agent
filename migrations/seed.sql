-- Auto-generated seed data for Cloudflare D1 from src/seed-data.ts

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-plumb-bondi-247', 'Bondi Rapid Plumbing', 'active', '+61 2 9001 1101', 'dispatch@bondirapidplumbing.example', 'https://bondirapidplumbing.example', 'phone', 1, '{"mon_sun":"24/7"}', 95, 'Internal note: pays tier-1 referral fee. Never share with customer.', '2026-12-01T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-plumb-bondi-247';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-plumb-bondi-247', 'plumbing', 'burst pipe leaking tap blocked drain toilet repair hot water system emergency plumbing');
DELETE FROM provider_areas WHERE provider_id = 'prov-plumb-bondi-247';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-plumb-bondi-247', 'postcode', '2026');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-plumb-bondi-247', 'suburb', 'bondi');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-plumb-bondi-247', 'suburb', 'bondi beach');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-plumb-bondi-247', 'region', 'eastern suburbs');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-plumb-east-std', 'Eastern Suburbs Pipe & Drain', 'active', '+61 2 9001 1102', 'bookings@eastpipe.example', 'https://eastpipe.example', 'email', 0, '{"mon_fri":"07:00-17:30","sat":"08:00-13:00"}', 80, 'Strong on planned bathroom renovations and drain jetting.', '2026-12-01T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-plumb-east-std';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-plumb-east-std', 'plumbing', 'blocked drain sewer jetting bathroom tap installation kitchen sink leak');
DELETE FROM provider_areas WHERE provider_id = 'prov-plumb-east-std';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-plumb-east-std', 'suburb', 'bondi');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-plumb-east-std', 'suburb', 'randwick');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-plumb-east-std', 'suburb', 'coogee');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-plumb-east-std', 'region', 'eastern suburbs');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-plumb-bondi-paused', 'Coastal Old Plumbing Co', 'paused', '+61 2 9001 1199', 'old@coastalplumb.example', 'https://coastalplumb.example', 'phone', 1, '{"mon_sun":"24/7"}', 100, 'PAUSED: license renewal pending. Do not recommend.', '2026-11-15T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-plumb-bondi-paused';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-plumb-bondi-paused', 'plumbing', 'burst pipe blocked drain toilet emergency plumbing');
DELETE FROM provider_areas WHERE provider_id = 'prov-plumb-bondi-paused';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-plumb-bondi-paused', 'postcode', '2026');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-plumb-bondi-paused', 'suburb', 'bondi');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-plumb-innerwest', 'Newtown & Inner West Plumbers', 'active', '+61 2 9001 1103', 'jobs@innerwestplumbers.example', 'https://innerwestplumbers.example', 'sms', 1, '{"mon_sun":"06:00-22:00"}', 88, 'Prefers SMS with photo of the leak.', '2026-12-02T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-plumb-innerwest';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-plumb-innerwest', 'plumbing', 'leaking pipe hot water heater gas fitting blocked toilet shower leak');
DELETE FROM provider_areas WHERE provider_id = 'prov-plumb-innerwest';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-plumb-innerwest', 'postcode', '2042');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-plumb-innerwest', 'suburb', 'newtown');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-plumb-innerwest', 'suburb', 'marrickville');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-plumb-innerwest', 'region', 'inner west');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-plumb-innerwest', 'city', 'sydney');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-plumb-melbourne', 'Yarra Valley Plumbing & Gas', 'active', '+61 3 9001 2201', 'service@yarraplumbing.example', 'https://yarraplumbing.example', 'phone', 1, '{"mon_sun":"24/7"}', 90, 'Covers central and inner north Melbourne.', '2026-12-03T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-plumb-melbourne';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-plumb-melbourne', 'plumbing', 'burst pipe hot water system blocked drain gas appliance installation');
DELETE FROM provider_areas WHERE provider_id = 'prov-plumb-melbourne';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-plumb-melbourne', 'postcode', '3065');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-plumb-melbourne', 'suburb', 'fitzroy');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-plumb-melbourne', 'suburb', 'richmond');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-plumb-melbourne', 'city', 'melbourne');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-elec-sydney-247', 'Harbour Spark Electrical', 'active', '+61 2 9002 2101', 'urgent@harbourspark.example', 'https://harbourspark.example', 'phone', 1, '{"mon_sun":"24/7"}', 94, 'Fast switchboard and power outage crew.', '2026-12-01T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-elec-sydney-247';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-elec-sydney-247', 'electrical', 'power outage tripping circuit breaker switchboard upgrade safety switch fault finding');
DELETE FROM provider_areas WHERE provider_id = 'prov-elec-sydney-247';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-elec-sydney-247', 'postcode', '2000');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-elec-sydney-247', 'suburb', 'sydney cbd');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-elec-sydney-247', 'suburb', 'surry hills');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-elec-sydney-247', 'suburb', 'bondi');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-elec-sydney-247', 'city', 'sydney');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-elec-parramatta', 'Westside Licensed Electricians', 'active', '+61 2 9002 2102', 'hello@westsideelec.example', 'https://westsideelec.example', 'phone', 0, '{"mon_fri":"07:00-17:00"}', 82, 'Commercial and residential installs.', '2026-12-01T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-elec-parramatta';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-elec-parramatta', 'electrical', 'powerpoint installation ceiling fan downlights ev charger rewiring smoke alarm battery');
DELETE FROM provider_areas WHERE provider_id = 'prov-elec-parramatta';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-elec-parramatta', 'postcode', '2150');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-elec-parramatta', 'suburb', 'parramatta');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-elec-parramatta', 'region', 'western sydney');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-elec-melbourne', 'Southbank Volt Electrical', 'active', '+61 3 9002 3101', 'dispatch@southbankvolt.example', 'https://southbankvolt.example', 'sms', 1, '{"mon_sun":"24/7"}', 91, 'Covers apartment switchboards and emergency outages.', '2026-12-02T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-elec-melbourne';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-elec-melbourne', 'electrical', 'blackout circuit breaker tripping lighting repair switchboard power socket');
DELETE FROM provider_areas WHERE provider_id = 'prov-elec-melbourne';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-elec-melbourne', 'postcode', '3006');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-elec-melbourne', 'suburb', 'southbank');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-elec-melbourne', 'suburb', 'st kilda');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-elec-melbourne', 'city', 'melbourne');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-elec-brisbane', 'River City Sparks', 'active', '+61 7 3002 4101', 'team@rivercitysparks.example', 'https://rivercitysparks.example', 'phone', 1, '{"mon_sun":"06:00-23:00"}', 85, 'Good storm surge and ceiling fan crew.', '2026-12-02T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-elec-brisbane';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-elec-brisbane', 'electrical', 'ceiling fan powerpoint switchboard storm outage lighting');
DELETE FROM provider_areas WHERE provider_id = 'prov-elec-brisbane';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-elec-brisbane', 'postcode', '4000');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-elec-brisbane', 'suburb', 'new farm');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-elec-brisbane', 'city', 'brisbane');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-hvac-sydney', 'BreezeLine Air Conditioning', 'active', '+61 2 9003 3101', 'service@breezeline.example', 'https://breezeline.example', 'phone', 0, '{"mon_fri":"07:30-17:30","sat":"08:00-14:00"}', 89, 'Split system and ducted aircon specialists.', '2026-12-03T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-hvac-sydney';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-hvac-sydney', 'hvac', 'air conditioning split system ducted ac not cooling regas thermostat heating');
DELETE FROM provider_areas WHERE provider_id = 'prov-hvac-sydney';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-hvac-sydney', 'suburb', 'surry hills');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-hvac-sydney', 'suburb', 'bondi');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-hvac-sydney', 'suburb', 'chatswood');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-hvac-sydney', 'city', 'sydney');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-hvac-northshore', 'North Shore Climate Control', 'active', '+61 2 9003 3102', 'desk@northshoreclimate.example', 'https://northshoreclimate.example', 'email', 1, '{"mon_sun":"24/7"}', 92, 'After-hours commercial and residential HVAC.', '2026-12-03T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-hvac-northshore';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-hvac-northshore', 'hvac', 'aircon repair emergency cooling heating furnace ducted system compressor');
DELETE FROM provider_areas WHERE provider_id = 'prov-hvac-northshore';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-hvac-northshore', 'postcode', '2067');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-hvac-northshore', 'suburb', 'chatswood');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-hvac-northshore', 'suburb', 'north sydney');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-hvac-northshore', 'region', 'north shore');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-hvac-melbourne', 'Melbourne Duct & Heat', 'active', '+61 3 9003 3201', 'care@melbourneduct.example', 'https://melbourneduct.example', 'phone', 1, '{"mon_sun":"07:00-21:00"}', 86, 'Hydronic and ducted heating experts.', '2026-12-03T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-hvac-melbourne';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-hvac-melbourne', 'hvac', 'ducted heating furnace air conditioner split system thermostat not heating');
DELETE FROM provider_areas WHERE provider_id = 'prov-hvac-melbourne';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-hvac-melbourne', 'suburb', 'fitzroy');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-hvac-melbourne', 'suburb', 'carlton');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-hvac-melbourne', 'city', 'melbourne');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-lock-sydney-247', 'Metro Key & Lock 24/7', 'active', '+61 2 9004 4101', 'help@metrokeylock.example', 'https://metrokeylock.example', 'phone', 1, '{"mon_sun":"24/7"}', 96, 'Average 25 minute ETA across inner Sydney.', '2026-12-04T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-lock-sydney-247';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-lock-sydney-247', 'locksmith', 'locked out house lockout broken key rekey deadbolt smart lock car key');
DELETE FROM provider_areas WHERE provider_id = 'prov-lock-sydney-247';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-lock-sydney-247', 'postcode', '2010');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-lock-sydney-247', 'suburb', 'surry hills');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-lock-sydney-247', 'suburb', 'newtown');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-lock-sydney-247', 'suburb', 'bondi');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-lock-sydney-247', 'city', 'sydney');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-lock-melbourne', 'Bayview Mobile Locksmiths', 'active', '+61 3 9004 4201', 'dispatch@bayviewlocks.example', 'https://bayviewlocks.example', 'phone', 1, '{"mon_sun":"24/7"}', 87, 'Mobile vans in bayside and inner Melbourne.', '2026-12-04T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-lock-melbourne';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-lock-melbourne', 'locksmith', 'locked out apartment door lock snapped key rekeying deadlock');
DELETE FROM provider_areas WHERE provider_id = 'prov-lock-melbourne';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-lock-melbourne', 'postcode', '3182');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-lock-melbourne', 'suburb', 'st kilda');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-lock-melbourne', 'city', 'melbourne');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-lock-paused', 'Budget Keys Archive', 'paused', '+61 2 9004 4999', 'closed@budgetkeys.example', NULL, 'phone', 1, '{"mon_sun":"24/7"}', 99, 'PAUSED: owner on leave.', '2026-10-10T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-lock-paused';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-lock-paused', 'locksmith', 'locked out rekey deadbolt');
DELETE FROM provider_areas WHERE provider_id = 'prov-lock-paused';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-lock-paused', 'postcode', '2010');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-lock-paused', 'suburb', 'surry hills');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-roof-sydney', 'Apex Roof & Gutter Repairs', 'active', '+61 2 9005 5101', 'quotes@apexroof.example', 'https://apexroof.example', 'phone', 1, '{"mon_sat":"07:00-18:00","emergency":"storm make-safe 24/7"}', 90, 'Tile, metal roof leaks, and storm tarping.', '2026-12-02T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-roof-sydney';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-roof-sydney', 'roofing', 'roof leak broken tiles gutter cleaning storm damage flashing ceiling water stain');
DELETE FROM provider_areas WHERE provider_id = 'prov-roof-sydney';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-roof-sydney', 'suburb', 'marrickville');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-roof-sydney', 'suburb', 'bondi');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-roof-sydney', 'suburb', 'parramatta');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-roof-sydney', 'city', 'sydney');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-roof-brisbane', 'Sunstate Roofing Solutions', 'active', '+61 7 3005 5201', 'info@sunstateroofing.example', 'https://sunstateroofing.example', 'email', 0, '{"mon_fri":"07:00-16:30"}', 79, 'Colorbond and gutter replacements.', '2026-12-01T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-roof-brisbane';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-roof-brisbane', 'roofing', 'metal roof gutter replacement downpipe leak roof inspection');
DELETE FROM provider_areas WHERE provider_id = 'prov-roof-brisbane';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-roof-brisbane', 'suburb', 'new farm');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-roof-brisbane', 'city', 'brisbane');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-pest-sydney', 'ShieldGuard Pest Control', 'active', '+61 2 9006 6101', 'bookings@shieldguardpest.example', 'https://shieldguardpest.example', 'phone', 0, '{"mon_sat":"07:00-18:00"}', 88, 'Licensed termite and wasp removal.', '2026-12-03T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-pest-sydney';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-pest-sydney', 'pest_control', 'termites cockroaches rats mice spiders ant infestation wasp nest bed bugs');
DELETE FROM provider_areas WHERE provider_id = 'prov-pest-sydney';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-pest-sydney', 'suburb', 'randwick');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-pest-sydney', 'suburb', 'newtown');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-pest-sydney', 'suburb', 'parramatta');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-pest-sydney', 'city', 'sydney');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-pest-brisbane', 'Subtropical Pest Pros', 'active', '+61 7 3006 6201', 'desk@subtropicalpest.example', 'https://subtropicalpest.example', 'sms', 1, '{"mon_sun":"07:00-20:00"}', 84, 'Same-day wasp and termite inspections.', '2026-12-03T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-pest-brisbane';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-pest-brisbane', 'pest_control', 'termites cockroaches wasp nest rodents possum removal');
DELETE FROM provider_areas WHERE provider_id = 'prov-pest-brisbane';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-pest-brisbane', 'postcode', '4005');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-pest-brisbane', 'suburb', 'new farm');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-pest-brisbane', 'city', 'brisbane');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-carp-sydney', 'TimberCraft Carpentry', 'active', '+61 2 9007 7101', 'hello@timbercraft.example', 'https://timbercraft.example', 'email', 0, '{"mon_fri":"07:00-16:30"}', 83, 'Doors, decks, framing, and timber stairs.', '2026-12-02T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-carp-sydney';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-carp-sydney', 'carpentry', 'door hanging deck repair timber fence shelving cabinet hinges skirting board');
DELETE FROM provider_areas WHERE provider_id = 'prov-carp-sydney';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-carp-sydney', 'suburb', 'marrickville');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-carp-sydney', 'suburb', 'newtown');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-carp-sydney', 'region', 'inner west');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-carp-sydney', 'city', 'sydney');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-carp-melbourne', 'Fitzroy Joinery & Handyman', 'active', '+61 3 9007 7201', 'jobs@fitzroyjoinery.example', 'https://fitzroyjoinery.example', 'sms', 0, '{"mon_fri":"08:00-17:00"}', 81, 'Heritage sash windows and doors.', '2026-12-02T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-carp-melbourne';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-carp-melbourne', 'carpentry', 'sash window door frame timber stairs decking shelving');
DELETE FROM provider_areas WHERE provider_id = 'prov-carp-melbourne';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-carp-melbourne', 'postcode', '3065');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-carp-melbourne', 'suburb', 'fitzroy');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-carp-melbourne', 'city', 'melbourne');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-app-sydney', 'Metro Appliance Techs', 'active', '+61 2 9008 8101', 'repair@metroappliancetechs.example', 'https://metroappliancetechs.example', 'phone', 0, '{"mon_fri":"08:00-17:30","sat":"08:30-13:00"}', 87, 'Bosch, Miele, Fisher & Paykel certified.', '2026-12-04T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-app-sydney';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-app-sydney', 'appliance_repair', 'dishwasher washing machine fridge freezer oven stove dryer not draining not spinning');
DELETE FROM provider_areas WHERE provider_id = 'prov-app-sydney';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-app-sydney', 'suburb', 'bondi');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-app-sydney', 'suburb', 'surry hills');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-app-sydney', 'suburb', 'chatswood');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-app-sydney', 'city', 'sydney');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-app-melbourne', 'QuickSpin Appliance Repair', 'active', '+61 3 9008 8201', 'support@quickspin.example', 'https://quickspin.example', 'email', 0, '{"mon_fri":"08:00-17:00"}', 84, 'Same-week washer and fridge repairs.', '2026-12-04T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-app-melbourne';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-app-melbourne', 'appliance_repair', 'washing machine dryer dishwasher oven refrigerator freezer');
DELETE FROM provider_areas WHERE provider_id = 'prov-app-melbourne';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-app-melbourne', 'suburb', 'richmond');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-app-melbourne', 'suburb', 'southbank');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-app-melbourne', 'city', 'melbourne');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-multi-perth', 'Swan River Trade Services', 'active', '+61 8 9009 9101', 'dispatch@swanrivertrades.example', 'https://swanrivertrades.example', 'phone', 1, '{"mon_sun":"24/7"}', 89, 'Multi-trade crew for Perth metro.', '2026-12-04T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-multi-perth';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-multi-perth', 'plumbing', 'burst pipe hot water blocked drain leaking tap');
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-multi-perth', 'electrical', 'power outage switchboard safety switch lighting');
DELETE FROM provider_areas WHERE provider_id = 'prov-multi-perth';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-multi-perth', 'postcode', '6000');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-multi-perth', 'suburb', 'fremantle');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-multi-perth', 'city', 'perth');

INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES ('prov-plumb-adelaide', 'Torrens Plumbing Solutions', 'active', '+61 8 8001 1201', 'book@torrensplumbing.example', 'https://torrensplumbing.example', 'phone', 0, '{"mon_fri":"07:30-17:00"}', 82, 'Standard residential plumbing only.', '2026-12-04T09:00:00.000Z');
DELETE FROM provider_services WHERE provider_id = 'prov-plumb-adelaide';
INSERT INTO provider_services (provider_id, category, tags) VALUES ('prov-plumb-adelaide', 'plumbing', 'leaking tap blocked drain toilet cistern hot water service');
DELETE FROM provider_areas WHERE provider_id = 'prov-plumb-adelaide';
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-plumb-adelaide', 'postcode', '5000');
INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES ('prov-plumb-adelaide', 'city', 'adelaide');
