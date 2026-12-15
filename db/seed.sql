-- Civic Lookup Portal — Deterministic Local Dry-Run Seed Data
-- Includes:
--   1. Unambiguous ZIP 97209 (Portland, OR — Pearl District / NW Portland)
--   2. Split / Ambiguous ZIP 97035 (crosses Lake Oswego, SW Portland, and Tigard municipal & district lines)
--   3. Unambiguous ZIP 60602 (Chicago, IL — Downtown Loop)
-- All sample records present factual, neutral civic data across offices and affiliations.

TRUNCATE TABLE official_votes, bills_and_votes, elections, officials, zip_jurisdiction_map, jurisdictions RESTART IDENTITY CASCADE;

-- ============================================================================
-- 1. JURISDICTIONS (Federal, State, Municipal Mayor only — v1 scope)
-- ============================================================================
INSERT INTO jurisdictions (id, level, category, state_code, name, external_ocd_id) VALUES
  -- Oregon Federal
  (1,  'federal',   'us_senate',    'OR', 'Oregon — U.S. Senate',                       'ocd-division/country:us/state:or'),
  (2,  'federal',   'us_house',     'OR', 'Oregon 1st Congressional District',          'ocd-division/country:us/state:or/cd:1'),
  (3,  'federal',   'us_house',     'OR', 'Oregon 5th Congressional District',          'ocd-division/country:us/state:or/cd:5'),
  (4,  'federal',   'us_house',     'OR', 'Oregon 6th Congressional District',          'ocd-division/country:us/state:or/cd:6'),

  -- Oregon State
  (5,  'state',     'governor',     'OR', 'State of Oregon — Governor',                 'ocd-division/country:us/state:or'),
  (6,  'state',     'state_senate', 'OR', 'Oregon State Senate District 17',            'ocd-division/country:us/state:or/sldu:17'),
  (7,  'state',     'state_house',  'OR', 'Oregon State House District 33',             'ocd-division/country:us/state:or/sldl:33'),
  (8,  'state',     'state_senate', 'OR', 'Oregon State Senate District 19',            'ocd-division/country:us/state:or/sldu:19'),
  (9,  'state',     'state_house',  'OR', 'Oregon State House District 38',             'ocd-division/country:us/state:or/sldl:38'),
  (10, 'state',     'state_senate', 'OR', 'Oregon State Senate District 18',            'ocd-division/country:us/state:or/sldu:18'),
  (11, 'state',     'state_house',  'OR', 'Oregon State House District 35',             'ocd-division/country:us/state:or/sldl:35'),

  -- Oregon Municipal (Mayor only)
  (12, 'municipal', 'mayor',        'OR', 'City of Portland',                           'ocd-division/country:us/state:or/place:portland'),
  (13, 'municipal', 'mayor',        'OR', 'City of Lake Oswego',                        'ocd-division/country:us/state:or/place:lake_oswego'),
  (14, 'municipal', 'mayor',        'OR', 'City of Tigard',                             'ocd-division/country:us/state:or/place:tigard'),

  -- Illinois Federal
  (15, 'federal',   'us_senate',    'IL', 'Illinois — U.S. Senate',                     'ocd-division/country:us/state:il'),
  (16, 'federal',   'us_house',     'IL', 'Illinois 7th Congressional District',        'ocd-division/country:us/state:il/cd:7'),

  -- Illinois State
  (17, 'state',     'governor',     'IL', 'State of Illinois — Governor',               'ocd-division/country:us/state:il'),
  (18, 'state',     'state_senate', 'IL', 'Illinois State Senate District 5',           'ocd-division/country:us/state:il/sldu:5'),
  (19, 'state',     'state_house',  'IL', 'Illinois State House District 6',            'ocd-division/country:us/state:il/sldl:6'),

  -- Illinois Municipal (Mayor only)
  (20, 'municipal', 'mayor',        'IL', 'City of Chicago',                            'ocd-division/country:us/state:il/place:chicago');

SELECT setval('jurisdictions_id_seq', (SELECT MAX(id) FROM jurisdictions));

-- ============================================================================
-- 2. ZIP -> JURISDICTION MAPPINGS
-- ============================================================================
INSERT INTO zip_jurisdiction_map (zip5, jurisdiction_id, is_ambiguous, refinement_hint) VALUES
  -- Unambiguous ZIP: 97209 (Pearl District / NW Portland, OR)
  ('97209', 1,  FALSE, 'Statewide Oregon — U.S. Senate'),
  ('97209', 2,  FALSE, 'Northwest Portland and Pearl District'),
  ('97209', 5,  FALSE, 'Statewide Oregon — Governor'),
  ('97209', 6,  FALSE, 'Northwest Portland and Washington County border'),
  ('97209', 7,  FALSE, 'Pearl District, Slabtown, and Northwest Portland'),
  ('97209', 12, FALSE, 'City of Portland'),

  -- Split / Ambiguous ZIP: 97035 (Lake Oswego / SW Portland / Tigard border, OR)
  -- Shared statewide jurisdictions across the entire ZIP:
  ('97035', 1,  FALSE, 'Statewide Oregon — U.S. Senate'),
  ('97035', 5,  FALSE, 'Statewide Oregon — Governor'),
  -- Ambiguous Municipal (Mayor) options:
  ('97035', 13, TRUE,  'Lake Oswego — Mountain Park, Kruse Way, Lake Grove, and neighborhoods south of Tryon Creek'),
  ('97035', 12, TRUE,  'Southwest Portland — neighborhoods north of Tryon Creek State Natural Area along Terwilliger Blvd'),
  ('97035', 14, TRUE,  'Tigard — western edge of ZIP 97035 along I-5, Bonita Rd, and Bridgeport corridor'),
  -- Ambiguous U.S. House options:
  ('97035', 3,  TRUE,  'Lake Oswego, Lake Grove, and Mountain Park east of I-5'),
  ('97035', 2,  TRUE,  'Southwest Portland pockets near Tryon Creek and Terwilliger Blvd'),
  ('97035', 4,  TRUE,  'Tigard corridor and western neighborhoods along I-5 and Bonita Rd'),
  -- Ambiguous State Senate options:
  ('97035', 8,  TRUE,  'Lake Oswego, Mountain Park, Lake Grove, and Tryon Creek border'),
  ('97035', 10, TRUE,  'Tigard and western edge along I-5 and Bonita Rd'),
  -- Ambiguous State House options:
  ('97035', 9,  TRUE,  'Lake Oswego, Lake Grove, and Southwest Portland border'),
  ('97035', 11, TRUE,  'Tigard corridor west of I-5 and Bonita Rd'),

  -- Unambiguous ZIP: 60602 (Downtown Chicago Loop, IL)
  ('60602', 15, FALSE, 'Statewide Illinois — U.S. Senate'),
  ('60602', 16, FALSE, 'Downtown Chicago Loop and West Side'),
  ('60602', 17, FALSE, 'Statewide Illinois — Governor'),
  ('60602', 18, FALSE, 'Central Chicago and Near West Side'),
  ('60602', 19, FALSE, 'Downtown Loop and Near South / West Loop'),
  ('60602', 20, FALSE, 'City of Chicago');

-- ============================================================================
-- 3. OFFICIALS (Dry-run public records)
-- ============================================================================
INSERT INTO officials (
  id, jurisdiction_id, full_name, role_title, party, term_start, term_end,
  office_phone, website_url, email_or_form, governance_note, last_synced_at
) VALUES
  -- Oregon Federal
  (1, 1, 'Elena Vance', 'U.S. Senator', 'Democratic', '2023-01-03', '2029-01-03',
   '(202) 224-5244', 'https://www.senate.gov/senators/', 'https://www.senate.gov/senators/senators-contact.htm',
   NULL, '2026-12-01T14:30:00Z'),

  (2, 1, 'Marcus Sterling', 'U.S. Senator', 'Democratic', '2021-01-03', '2027-01-03',
   '(202) 224-3753', 'https://www.senate.gov/senators/', 'https://www.senate.gov/senators/senators-contact.htm',
   NULL, '2026-12-01T14:30:00Z'),

  (3, 2, 'Hannah Park', 'U.S. Representative', 'Democratic', '2025-01-03', '2027-01-03',
   '(202) 225-0855', 'https://www.house.gov/representatives', 'https://www.house.gov/representatives/find-your-representative',
   NULL, '2026-12-02T16:15:00Z'),

  (4, 3, 'David Callahan', 'U.S. Representative', 'Republican', '2025-01-03', '2027-01-03',
   '(202) 225-5711', 'https://www.house.gov/representatives', 'https://www.house.gov/representatives/find-your-representative',
   NULL, '2026-12-02T16:15:00Z'),

  (5, 4, 'Priya Nair', 'U.S. Representative', 'Democratic', '2025-01-03', '2027-01-03',
   '(202) 225-5643', 'https://www.house.gov/representatives', 'https://www.house.gov/representatives/find-your-representative',
   NULL, '2026-12-02T16:15:00Z'),

  -- Oregon State
  (6, 5, 'Claire Morales', 'Governor of Oregon', 'Democratic', '2023-01-09', '2027-01-11',
   '(503) 378-4582', 'https://www.oregon.gov/gov/', 'https://www.oregon.gov/gov/pages/share-your-opinion.aspx',
   'Governors serve as state chief executives rather than legislative roll-call voters. Official bill signings, vetoes, executive orders, and agency directives are published on the Office of the Governor website.',
   '2026-12-03T10:00:00Z'),

  (7, 6, 'Nathaniel Brooks', 'State Senator', 'Democratic', '2025-01-13', '2029-01-08',
   '(503) 986-1717', 'https://www.oregonlegislature.gov/', 'https://www.oregonlegislature.gov/findyourlegislator/leg-districts.html',
   NULL, '2026-12-03T11:20:00Z'),

  (8, 7, 'Rachel Kim', 'State Representative', 'Democratic', '2025-01-13', '2027-01-11',
   '(503) 986-1433', 'https://www.oregonlegislature.gov/', 'https://www.oregonlegislature.gov/findyourlegislator/leg-districts.html',
   NULL, '2026-12-03T11:20:00Z'),

  (9, 8, 'Gregory Albright', 'State Senator', 'Independent', '2023-01-09', '2027-01-11',
   '(503) 986-1719', 'https://www.oregonlegislature.gov/', 'https://www.oregonlegislature.gov/findyourlegislator/leg-districts.html',
   NULL, '2026-12-03T11:20:00Z'),

  (10, 9, 'Tessa Lindholm', 'State Representative', 'Democratic', '2025-01-13', '2027-01-11',
   '(503) 986-1438', 'https://www.oregonlegislature.gov/', 'https://www.oregonlegislature.gov/findyourlegislator/leg-districts.html',
   NULL, '2026-12-03T11:20:00Z'),

  (11, 10, 'Samuel Okafor', 'State Senator', 'Democratic', '2025-01-13', '2029-01-08',
   '(503) 986-1718', 'https://www.oregonlegislature.gov/', 'https://www.oregonlegislature.gov/findyourlegislator/leg-districts.html',
   NULL, '2026-12-03T11:20:00Z'),

  (12, 11, 'Benjamin Foster', 'State Representative', 'Republican', '2025-01-13', '2027-01-11',
   '(503) 986-1435', 'https://www.oregonlegislature.gov/', 'https://www.oregonlegislature.gov/findyourlegislator/leg-districts.html',
   NULL, '2026-12-03T11:20:00Z'),

  -- Oregon Municipal (Mayors — executive role, no fake roll-call votes)
  (13, 12, 'Jordan Whitaker', 'Mayor of Portland', 'Nonpartisan', '2025-01-01', '2028-12-31',
   '(503) 823-4120', 'https://www.portland.gov/mayor', 'https://www.portland.gov/mayor/contact',
   'Mayors serve as municipal executives rather than state or federal legislative roll-call voters. Under Portland''s mayor-council charter (with a professional City Administrator), the mayor leads executive operations, proposes the city budget, and votes on council ordinances only to break a tie. Official mayoral directives and public agendas are available on the City of Portland portal.',
   '2026-12-04T09:45:00Z'),

  (14, 13, 'Patricia Chen', 'Mayor of Lake Oswego', 'Nonpartisan', '2025-01-01', '2028-12-31',
   '(503) 635-0215', 'https://www.ci.oswego.or.us/citycouncil', 'https://www.ci.oswego.or.us/contact',
   'Lake Oswego operates under a council-manager form of government. The Mayor presides over City Council meetings and represents the city ceremonially and regionally, while an appointed City Manager directs day-to-day municipal administration. Because municipal ordinances are recorded through city council minutes rather than state/federal roll-call databases, see the official City of Lake Oswego meeting archive for local agenda records.',
   '2026-12-04T09:45:00Z'),

  (15, 14, 'Carlos Mendez', 'Mayor of Tigard', 'Nonpartisan', '2023-01-01', '2026-12-31',
   '(503) 718-2410', 'https://www.tigard-or.gov/your-government/mayor-and-city-council', 'https://www.tigard-or.gov/your-government/contact-us',
   'Tigard uses a council-manager municipal government structure. The Mayor serves as presiding officer and municipal representative while the City Manager oversees daily operations. Legislative roll-call tables are not tracked at the municipal level in this portal; consult Tigard''s official council agenda and minutes portal for municipal proceedings.',
   '2026-12-04T09:45:00Z'),

  -- Illinois Federal
  (16, 15, 'Arthur Kowalski', 'U.S. Senator', 'Democratic', '2021-01-03', '2027-01-03',
   '(202) 224-2152', 'https://www.senate.gov/senators/', 'https://www.senate.gov/senators/senators-contact.htm',
   NULL, '2026-12-01T14:30:00Z'),

  (17, 15, 'Denise Holloway', 'U.S. Senator', 'Democratic', '2023-01-03', '2029-01-03',
   '(202) 224-2854', 'https://www.senate.gov/senators/', 'https://www.senate.gov/senators/senators-contact.htm',
   NULL, '2026-12-01T14:30:00Z'),

  (18, 16, 'Raymond Bell', 'U.S. Representative', 'Democratic', '2025-01-03', '2027-01-03',
   '(202) 225-5006', 'https://www.house.gov/representatives', 'https://www.house.gov/representatives/find-your-representative',
   NULL, '2026-12-02T16:15:00Z'),

  -- Illinois State
  (19, 17, 'Victor Alvarez', 'Governor of Illinois', 'Democratic', '2023-01-09', '2027-01-11',
   '(217) 782-6830', 'https://gov.illinois.gov/', 'https://gov.illinois.gov/contact-us.html',
   'Governors serve as state chief executives rather than legislative roll-call voters. Official bill actions, executive orders, and budget proposals are published on the State of Illinois Governor''s website.',
   '2026-12-03T10:00:00Z'),

  (20, 18, 'Miriam Goldstein', 'State Senator', 'Democratic', '2025-01-08', '2029-01-10',
   '(217) 782-5966', 'https://www.ilga.gov/', 'https://www.ilga.gov/senate/',
   NULL, '2026-12-03T12:00:00Z'),

  (21, 19, 'Kenneth Washington', 'State Representative', 'Democratic', '2025-01-08', '2027-01-13',
   '(217) 782-1702', 'https://www.ilga.gov/', 'https://www.ilga.gov/house/',
   NULL, '2026-12-03T12:00:00Z'),

  -- Illinois Municipal (Mayor — strong-mayor executive note)
  (22, 20, 'Simone Baptiste', 'Mayor of Chicago', 'Nonpartisan', '2023-05-15', '2027-05-17',
   '(312) 744-3300', 'https://www.chicago.gov/city/en/depts/mayor.html', 'https://www.chicago.gov/city/en/depts/mayor/supp_info/contact_the_mayor.html',
   'Mayors serve as municipal executives rather than legislative roll-call voters. Chicago operates under a strong-mayor form of municipal government in which the Mayor oversees city departments, submits the annual budget, signs or vetoes City Council ordinances, and presides over council sessions. Consult the City of Chicago Office of the Mayor and City Clerk legislative archive for official municipal records.',
   '2026-12-04T09:45:00Z');

SELECT setval('officials_id_seq', (SELECT MAX(id) FROM officials));

-- ============================================================================
-- 4. ELECTIONS (Past Completed Full Race Results + Next Scheduled / Projected Dates)
-- ============================================================================
INSERT INTO elections (
  jurisdiction_id, official_id, election_date, election_type, status,
  candidate_name, candidate_party, is_incumbent, vote_count, vote_share_pct, won_race
) VALUES
  -- Elena Vance (OR U.S. Senate)
  (1, 1, '2022-11-08', 'general', 'completed', 'Elena Vance', 'Democratic', TRUE, 1076424, 55.80, TRUE),
  (1, NULL, '2022-11-08', 'general', 'completed', 'Thomas Perkins', 'Republican', FALSE, 789120, 40.91, FALSE),
  (1, NULL, '2022-11-08', 'general', 'completed', 'Maya Rivera', 'Libertarian', FALSE, 63410, 3.29, FALSE),
  (1, 1, '2028-11-07', 'general', 'projected', NULL, NULL, NULL, NULL, NULL, NULL),

  -- Marcus Sterling (OR U.S. Senate)
  (1, 2, '2020-11-03', 'general', 'completed', 'Marcus Sterling', 'Democratic', TRUE, 1321047, 56.91, TRUE),
  (1, NULL, '2020-11-03', 'general', 'completed', 'Laura Bennett', 'Republican', FALSE, 912814, 39.32, FALSE),
  (1, 2, '2032-11-02', 'general', 'projected', NULL, NULL, NULL, NULL, NULL, NULL),

  -- Hannah Park (OR-01)
  (2, 3, '2024-11-05', 'general', 'completed', 'Hannah Park', 'Democratic', TRUE, 241390, 66.20, TRUE),
  (2, NULL, '2024-11-05', 'general', 'completed', 'Robert Halvorsen', 'Republican', FALSE, 114820, 31.49, FALSE),
  (2, NULL, '2024-11-05', 'general', 'completed', 'Devon Ellis', 'Libertarian', FALSE, 8425, 2.31, FALSE),
  (2, 3, '2028-11-07', 'general', 'scheduled', NULL, NULL, NULL, NULL, NULL, NULL),

  -- David Callahan (OR-05)
  (3, 4, '2024-11-05', 'general', 'completed', 'David Callahan', 'Republican', TRUE, 201845, 50.94, TRUE),
  (3, NULL, '2024-11-05', 'general', 'completed', 'Evelyn Morales', 'Democratic', FALSE, 194390, 49.06, FALSE),
  (3, 4, '2028-11-07', 'general', 'scheduled', NULL, NULL, NULL, NULL, NULL, NULL),

  -- Priya Nair (OR-06)
  (4, 5, '2024-11-05', 'general', 'completed', 'Priya Nair', 'Democratic', TRUE, 180492, 53.15, TRUE),
  (4, NULL, '2024-11-05', 'general', 'completed', 'Grant Miller', 'Republican', FALSE, 159095, 46.85, FALSE),
  (4, 5, '2028-11-07', 'general', 'scheduled', NULL, NULL, NULL, NULL, NULL, NULL),

  -- Claire Morales (OR Governor)
  (5, 6, '2022-11-08', 'general', 'completed', 'Claire Morales', 'Democratic', FALSE, 917074, 46.96, TRUE),
  (5, NULL, '2022-11-08', 'general', 'completed', 'Catherine Reid', 'Republican', FALSE, 850347, 43.54, FALSE),
  (5, NULL, '2022-11-08', 'general', 'completed', 'Owen Mercer', 'Independent', FALSE, 168431, 8.62, FALSE),
  (5, 6, '2030-11-05', 'general', 'projected', NULL, NULL, NULL, NULL, NULL, NULL),

  -- Nathaniel Brooks (OR State Senate 17)
  (6, 7, '2024-11-05', 'general', 'completed', 'Nathaniel Brooks', 'Democratic', TRUE, 51420, 74.10, TRUE),
  (6, NULL, '2024-11-05', 'general', 'completed', 'Daniel Kowal', 'Republican', FALSE, 17972, 25.90, FALSE),
  (6, 7, '2028-11-07', 'general', 'projected', NULL, NULL, NULL, NULL, NULL, NULL),

  -- Rachel Kim (OR State House 33)
  (7, 8, '2024-11-05', 'general', 'completed', 'Rachel Kim', 'Democratic', TRUE, 29840, 78.40, TRUE),
  (7, NULL, '2024-11-05', 'general', 'completed', 'Peter Vance', 'Republican', FALSE, 8221, 21.60, FALSE),
  (7, 8, '2028-11-07', 'general', 'scheduled', NULL, NULL, NULL, NULL, NULL, NULL),

  -- Gregory Albright (OR State Senate 19)
  (8, 9, '2022-11-08', 'general', 'completed', 'Gregory Albright', 'Independent', TRUE, 44915, 53.60, TRUE),
  (8, NULL, '2022-11-08', 'general', 'completed', 'Diane Porter', 'Democratic', FALSE, 38881, 46.40, FALSE),
  (8, 9, '2030-11-05', 'general', 'projected', NULL, NULL, NULL, NULL, NULL, NULL),

  -- Tessa Lindholm (OR State House 38)
  (9, 10, '2024-11-05', 'general', 'completed', 'Tessa Lindholm', 'Democratic', TRUE, 27310, 61.80, TRUE),
  (9, NULL, '2024-11-05', 'general', 'completed', 'Mark Dalton', 'Republican', FALSE, 16881, 38.20, FALSE),
  (9, 10, '2028-11-07', 'general', 'scheduled', NULL, NULL, NULL, NULL, NULL, NULL),

  -- Samuel Okafor (OR State Senate 18)
  (10, 11, '2024-11-05', 'general', 'completed', 'Samuel Okafor', 'Democratic', TRUE, 39220, 63.50, TRUE),
  (10, NULL, '2024-11-05', 'general', 'completed', 'Harold Price', 'Republican', FALSE, 22544, 36.50, FALSE),
  (10, 11, '2028-11-07', 'general', 'projected', NULL, NULL, NULL, NULL, NULL, NULL),

  -- Benjamin Foster (OR State House 35)
  (11, 12, '2024-11-05', 'general', 'completed', 'Benjamin Foster', 'Republican', FALSE, 19412, 51.40, TRUE),
  (11, NULL, '2024-11-05', 'general', 'completed', 'Nora Chen', 'Democratic', TRUE, 18355, 48.60, FALSE),
  (11, 12, '2028-11-07', 'general', 'scheduled', NULL, NULL, NULL, NULL, NULL, NULL),

  -- Jordan Whitaker (Mayor of Portland)
  (12, 13, '2024-11-05', 'general', 'completed', 'Jordan Whitaker', 'Nonpartisan', FALSE, 164290, 58.20, TRUE),
  (12, NULL, '2024-11-05', 'general', 'completed', 'Carmen Delgado', 'Nonpartisan', FALSE, 117995, 41.80, FALSE),
  (12, 13, '2028-11-07', 'general', 'scheduled', NULL, NULL, NULL, NULL, NULL, NULL),

  -- Patricia Chen (Mayor of Lake Oswego)
  (13, 14, '2024-11-05', 'general', 'completed', 'Patricia Chen', 'Nonpartisan', TRUE, 15820, 62.40, TRUE),
  (13, NULL, '2024-11-05', 'general', 'completed', 'Steven Ross', 'Nonpartisan', FALSE, 9532, 37.60, FALSE),
  (13, 14, '2028-11-07', 'general', 'scheduled', NULL, NULL, NULL, NULL, NULL, NULL),

  -- Carlos Mendez (Mayor of Tigard)
  (14, 15, '2022-11-08', 'general', 'completed', 'Carlos Mendez', 'Nonpartisan', TRUE, 14310, 56.75, TRUE),
  (14, NULL, '2022-11-08', 'general', 'completed', 'Angela Wu', 'Nonpartisan', FALSE, 10906, 43.25, FALSE),
  (14, 15, '2027-05-18', 'special', 'projected', NULL, NULL, NULL, NULL, NULL, NULL),

  -- Illinois Officials
  (15, 16, '2020-11-03', 'general', 'completed', 'Arthur Kowalski', 'Democratic', TRUE, 3278930, 54.93, TRUE),
  (15, NULL, '2020-11-03', 'general', 'completed', 'Marcus Vance', 'Republican', FALSE, 2319870, 38.87, FALSE),
  (15, 16, '2032-11-02', 'general', 'projected', NULL, NULL, NULL, NULL, NULL, NULL),

  (15, 17, '2022-11-08', 'general', 'completed', 'Denise Holloway', 'Democratic', TRUE, 2329136, 56.82, TRUE),
  (15, NULL, '2022-11-08', 'general', 'completed', 'Kathryn Salvi', 'Republican', FALSE, 1701055, 41.50, FALSE),
  (15, 17, '2028-11-07', 'general', 'projected', NULL, NULL, NULL, NULL, NULL, NULL),

  (16, 18, '2024-11-05', 'general', 'completed', 'Raymond Bell', 'Democratic', TRUE, 228190, 81.40, TRUE),
  (16, NULL, '2024-11-05', 'general', 'completed', 'Chad Koppie', 'Republican', FALSE, 52142, 18.60, FALSE),
  (16, 18, '2028-11-07', 'general', 'scheduled', NULL, NULL, NULL, NULL, NULL, NULL),

  (17, 19, '2022-11-08', 'general', 'completed', 'Victor Alvarez', 'Democratic', TRUE, 2253748, 54.91, TRUE),
  (17, NULL, '2022-11-08', 'general', 'completed', 'Darren Bailey', 'Republican', FALSE, 1739095, 42.37, FALSE),
  (17, 19, '2030-11-05', 'general', 'projected', NULL, NULL, NULL, NULL, NULL, NULL),

  (18, 20, '2024-11-05', 'general', 'completed', 'Miriam Goldstein', 'Democratic', TRUE, 72480, 79.30, TRUE),
  (18, NULL, '2024-11-05', 'general', 'completed', 'Daniel Burke', 'Republican', FALSE, 18920, 20.70, FALSE),
  (18, 20, '2028-11-07', 'general', 'projected', NULL, NULL, NULL, NULL, NULL, NULL),

  (19, 21, '2024-11-05', 'general', 'completed', 'Kenneth Washington', 'Democratic', TRUE, 35120, 82.10, TRUE),
  (19, NULL, '2024-11-05', 'general', 'completed', 'Brian Reed', 'Republican', FALSE, 7657, 17.90, FALSE),
  (19, 21, '2028-11-07', 'general', 'scheduled', NULL, NULL, NULL, NULL, NULL, NULL),

  (20, 22, '2023-04-04', 'runoff',  'completed', 'Simone Baptiste', 'Nonpartisan', FALSE, 319481, 52.16, TRUE),
  (20, NULL, '2023-04-04', 'runoff',  'completed', 'Paul Vallas', 'Nonpartisan', FALSE, 293033, 47.84, FALSE),
  (20, 22, '2027-02-23', 'general', 'scheduled', NULL, NULL, NULL, NULL, NULL, NULL);

-- ============================================================================
-- 5. BILLS AND ROLL-CALL VOTES (Federal & State Legislators Only)
-- ============================================================================
INSERT INTO bills_and_votes (
  id, jurisdiction_id, bill_number, title, summary, vote_date, chamber, result, source_url
) VALUES
  -- U.S. Senate bills (applicable to OR & IL Senators via official_votes)
  (1, 1, 'S. 2048', 'Federal Water Infrastructure Modernization Act',
   'Reauthorizes federal revolving loan programs for municipal drinking water systems and sets annual reporting requirements for state grant recipients.',
   '2026-09-17', 'U.S. Senate', 'Passed (74–23)', 'https://www.congress.gov/'),

  (2, 1, 'S. 3112', 'Interstate Grid Reliability and Transmission Act',
   'Establishes regional electric transmission planning standards and directs federal energy agencies to study cross-state interconnection queues.',
   '2026-07-29', 'U.S. Senate', 'Passed (61–36)', 'https://www.congress.gov/'),

  (3, 1, 'H.R. 8140', 'Consolidated Appropriations Extension Act',
   'Provides temporary federal agency funding through the end of the fiscal quarter and extends expiring rural broadband grant authorities.',
   '2026-03-14', 'U.S. Senate', 'Passed (68–30)', 'https://www.congress.gov/'),

  -- U.S. House bills
  (4, 2, 'H.R. 4920', 'Surface Transportation Safety & Bridges Act',
   'Authorizes multi-year federal highway and bridge repair grants and updates bridge inspection reporting timelines for state transportation departments.',
   '2026-10-08', 'U.S. House', 'Passed (268–154)', 'https://www.congress.gov/'),

  (5, 2, 'H.R. 5311', 'Small Business Tax Filing Simplification Act',
   'Adjusts quarterly estimated tax filing thresholds for sole proprietors and directs the Treasury Department to publish simplified reporting forms.',
   '2026-06-19', 'U.S. House', 'Passed (249–171)', 'https://www.congress.gov/'),

  (6, 2, 'H.R. 6004', 'Federal Wildfire Preparedness & Forestry Coordination Act',
   'Coordinates federal and state wildfire mitigation grants and establishes a joint interagency equipment-sharing program for western states.',
   '2026-04-22', 'U.S. House', 'Passed (291–128)', 'https://www.congress.gov/'),

  -- Oregon State Senate bills
  (7, 6, 'OR SB 412', 'Oregon Housing Permitting Timelines Act',
   'Sets standardized review windows for residential building permits in cities with populations above 10,000 and funds local planning technical assistance.',
   '2026-05-28', 'Oregon Senate', 'Passed (21–8)', 'https://olis.oregonlegislature.gov/'),

  (8, 6, 'OR SB 719', 'State Highway Maintenance & Seismic Retrofit Funding Bill',
   'Allocates dedicated state transportation funds toward bridge seismic retrofits and county road maintenance matching grants.',
   '2026-04-16', 'Oregon Senate', 'Passed (19–10)', 'https://olis.oregonlegislature.gov/'),

  -- Oregon State House bills
  (9, 7, 'OR HB 2305', 'Public School Career & Technical Education Grants Act',
   'Renews competitive state grants for high school vocational equipment, apprenticeship partnerships, and instructor certification.',
   '2026-06-04', 'Oregon House', 'Passed (44–14)', 'https://olis.oregonlegislature.gov/'),

  (10, 7, 'OR HB 2841', 'Consumer Data Privacy & Broker Registry Update',
   'Clarifies opt-out request processing timelines for commercial data brokers operating in Oregon and requires annual public compliance summaries.',
   '2026-05-12', 'Oregon House', 'Passed (39–19)', 'https://olis.oregonlegislature.gov/'),

  -- Illinois State Senate bills
  (11, 18, 'IL SB 1844', 'Regional Transit Capital Accountability Act',
   'Requires unified capital project reporting across northeastern Illinois transit agencies and establishes public quarterly budget dashboards.',
   '2026-05-29', 'Illinois Senate', 'Passed (41–16)', 'https://www.ilga.gov/legislation/'),

  (12, 18, 'IL SB 2190', 'Municipal Lead Service Line Replacement Extension',
   'Extends low-interest state revolving loan eligibility for local water utilities replacing residential lead service lines.',
   '2026-04-30', 'Illinois Senate', 'Passed (48–9)', 'https://www.ilga.gov/legislation/'),

  -- Illinois State House bills
  (13, 19, 'IL HB 3510', 'State Digital Public Records Modernization Act',
   'Directs Illinois state agencies to publish machine-readable public meeting schedules and standardized open data catalogs.',
   '2026-05-21', 'Illinois House', 'Passed (84–29)', 'https://www.ilga.gov/legislation/'),

  (14, 19, 'IL HB 4022', 'Property Tax Assessment Notice Clarity Act',
   'Standardizes plain-language summaries on county property assessment notices and clarifies appeal filing deadlines.',
   '2026-04-14', 'Illinois House', 'Passed (91–21)', 'https://www.ilga.gov/legislation/');

SELECT setval('bills_and_votes_id_seq', (SELECT MAX(id) FROM bills_and_votes));

-- ============================================================================
-- 6. OFFICIAL VOTES (Roll-call positions for legislators only; none for Mayors/Governors)
-- ============================================================================
INSERT INTO official_votes (roll_call_id, official_id, position) VALUES
  -- U.S. Senators (OR: 1, 2; IL: 16, 17)
  (1, 1, 'yea'), (2, 1, 'yea'), (3, 1, 'yea'),
  (1, 2, 'yea'), (2, 2, 'yea'), (3, 2, 'nay'),
  (1, 16, 'yea'), (2, 16, 'yea'), (3, 16, 'yea'),
  (1, 17, 'yea'), (2, 17, 'not_voting'), (3, 17, 'yea'),

  -- U.S. Representatives (OR: 3, 4, 5; IL: 18)
  (4, 3, 'yea'), (5, 3, 'yea'), (6, 3, 'yea'),
  (4, 4, 'yea'), (5, 4, 'yea'), (6, 4, 'yea'),
  (4, 5, 'yea'), (5, 5, 'nay'), (6, 5, 'yea'),
  (4, 18, 'yea'), (5, 18, 'nay'), (6, 18, 'present'),

  -- Oregon State Senators (7, 9, 11)
  (7, 7, 'yea'), (8, 7, 'yea'),
  (7, 9, 'yea'), (8, 9, 'nay'),
  (7, 11, 'yea'), (8, 11, 'yea'),

  -- Oregon State Representatives (8, 10, 12)
  (9, 8, 'yea'), (10, 8, 'yea'),
  (9, 10, 'yea'), (10, 10, 'yea'),
  (9, 12, 'yea'), (10, 12, 'nay'),

  -- Illinois State Senator (20) & State Representative (21)
  (11, 20, 'yea'), (12, 20, 'yea'),
  (13, 21, 'yea'), (14, 21, 'yea');

-- ============================================================================
-- 7. CAMPAIGN FINANCE SUMMARIES (Sample Federal Dry-Run FEC Totals)
-- ============================================================================
INSERT INTO campaign_finance (
  official_id, cycle, fec_candidate_id, total_receipts, total_disbursements,
  cash_on_hand, individual_contributions, pac_contributions, party_contributions,
  candidate_self_funding, debts_owed, coverage_end_date, source_url
) VALUES
  (1, 2026, 'S0OR00001', 4125000.00, 2890000.00, 3150000.00, 3180000.00, 540000.00, 25000.00, 0.00, 0.00, '2026-09-30', 'https://www.fec.gov/data/candidates/'),
  (2, 2026, 'S0OR00002', 2650000.00, 1740000.00, 2190000.00, 1980000.00, 410000.00, 15000.00, 0.00, 0.00, '2026-09-30', 'https://www.fec.gov/data/candidates/'),
  (3, 2026, 'H0OR01001', 1480000.00, 990000.00, 1120000.00, 1020000.00, 385000.00, 10000.00, 0.00, 0.00, '2026-09-30', 'https://www.fec.gov/data/candidates/'),
  (16, 2026, 'S0IL00001', 5320000.00, 3410000.00, 4180000.00, 3950000.00, 720000.00, 30000.00, 0.00, 0.00, '2026-09-30', 'https://www.fec.gov/data/candidates/');

-- Sample dry-run Top PAC contributions (2024-2026 FEC pas2 format)
INSERT INTO campaign_finance_pacs (
  official_id, committee_id, committee_name, total_amount, cycle_range, source_url
) VALUES
  (1, 'C00000001', 'Sample Clean Energy Workers PAC', 15000.00, '2024–2026', 'https://www.fec.gov/data/committees/'),
  (1, 'C00797670', 'American Israel Public Affairs Committee PAC (AIPAC PAC)', 10000.00, '2024–2026', 'https://www.fec.gov/data/committee/C00797670/'),
  (3, 'C00000002', 'Sample Pacific Northwest Teachers PAC', 10000.00, '2024–2026', 'https://www.fec.gov/data/committees/'),
  (3, 'C00000003', 'Sample Small Business Coalition PAC', 7500.00, '2024–2026', 'https://www.fec.gov/data/committees/');

-- Sample dry-run public birth dates (for deterministic age & retirement display verification)
UPDATE officials SET birth_date = '1952-04-12' WHERE id = 1;  -- 74 (past 67)
UPDATE officials SET birth_date = '1964-09-18' WHERE id = 2;  -- 62
UPDATE officials SET birth_date = '1978-06-05' WHERE id = 3;  -- 48
UPDATE officials SET birth_date = '1955-11-02' WHERE id = 13; -- 71 (Mayor)
UPDATE officials SET birth_date = '1969-03-22' WHERE id = 14; -- 57 (Mayor)
UPDATE officials SET birth_date = '1950-08-19' WHERE id = 16; -- 76 (past 67)
