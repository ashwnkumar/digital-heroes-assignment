-- Digital Heroes Web-to-Print Platform
-- Seed Data: 6 Print Divisions, Parameter-Driven Products, Templates & Gallery Work

-- 1. SIX PRINT DIVISIONS
INSERT INTO public.divisions (slug, name, tagline, description, lead_time_label, sort_order)
VALUES
  (
    'labels-stickers',
    'Labels & Stickers',
    'Weatherproof die-cut vinyl & roll labels',
    'Precision kiss-cut and die-cut vinyl stickers, packaging seals, and industrial asset labels engineered for indoor and outdoor durability.',
    '2-3 business days',
    1
  ),
  (
    'race-event-numbers',
    'Race & Event Numbers',
    'Sequential variable-data bibs & timing plates',
    'Tear-resistant Tyvek and synthetic bibs with automated CSV variable-data merge for marathons, trail runs, and club meets.',
    '2-4 business days',
    2
  ),
  (
    'mtb-boards',
    'MTB Boards',
    'Impact-ready enduro & downhill number plates',
    'Flexible polypropylene handlebar boards with high-contrast sponsor zones and sequential rider numbers.',
    '3-4 business days',
    3
  ),
  (
    'stamps',
    'Stamps',
    'Self-inking & brass-mount workshop stamps',
    'Crisp laser-engraved rubber dies for packaging, studio branding, inspection marks, and office workflows.',
    '2-3 business days',
    4
  ),
  (
    'trophies',
    'Trophies',
    'Custom-cut acrylic, timber & anodised awards',
    'Architectural event trophies and podium plaques combining layered acrylic, walnut, and UV-printed plates.',
    '4-5 business days',
    5
  ),
  (
    'laser-cut-work',
    'Laser-Cut Work',
    'Precision CNC-laser panels, tags & signage',
    'Bespoke industrial tags, control panels, stencils, and display lettering cut to exact CAD tolerances.',
    '3-5 business days',
    6
  )
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  tagline = EXCLUDED.tagline,
  description = EXCLUDED.description,
  lead_time_label = EXCLUDED.lead_time_label,
  sort_order = EXCLUDED.sort_order;

-- 2. PARAMETER-DRIVEN PRODUCTS (1 core configurable product per division)
WITH div AS (SELECT id, slug FROM public.divisions)
INSERT INTO public.products (
  division_id, slug, name, description,
  base_setup_fee, rate_per_cm2, min_unit_price,
  min_width_mm, max_width_mm, min_height_mm, max_height_mm,
  default_width_mm, default_height_mm, min_quantity,
  bleed_mm, safe_margin_mm, dpi,
  supports_designer, supports_upload, supports_csv_merge,
  materials, orientations, volume_tiers, gst_rate
)
VALUES
  (
    (SELECT id FROM div WHERE slug = 'labels-stickers'),
    'custom-vinyl-sticker',
    'Custom Die-Cut Vinyl Sticker',
    'Parameterised sticker with dynamic width/height, UV-laminated vinyl stocks, and automatic bulk breaks.',
    1400.00, 1.4000, 28.00,
    25, 450, 25, 450,
    80, 80, 25,
    3.0, 4.0, 300,
    TRUE, TRUE, FALSE,
    '[
      {"id":"matte-vinyl","name":"Matte White Polymeric Vinyl","multiplier":1.0,"finish":"Matte UV"},
      {"id":"gloss-vinyl","name":"Gloss White Polymeric Vinyl","multiplier":1.05,"finish":"Gloss UV"},
      {"id":"clear-vinyl","name":"Crystal Clear Vinyl","multiplier":1.18,"finish":"Transparent"},
      {"id":"brushed-alu","name":"Brushed Silver Metallic","multiplier":1.32,"finish":"Metallic"}
    ]'::jsonb,
    '["square","landscape","portrait"]'::jsonb,
    '[
      {"min_qty":25,"discount_pct":0},
      {"min_qty":100,"discount_pct":15},
      {"min_qty":250,"discount_pct":25},
      {"min_qty":500,"discount_pct":35}
    ]'::jsonb,
    0.18
  ),
  (
    (SELECT id FROM div WHERE slug = 'race-event-numbers'),
    'tyvek-race-bib',
    'Variable-Data Tyvek Race Bib',
    'Waterproof tear-proof bib with CSV batch merge for runner numbers, names, and wave categories.',
    2200.00, 0.8500, 75.00,
    140, 260, 110, 210,
    210, 150, 10,
    3.0, 6.0, 300,
    TRUE, TRUE, TRUE,
    '[
      {"id":"tyvek-105","name":"DuPont Tyvek 105gsm","multiplier":1.0,"finish":"Tear-resistant Matte"},
      {"id":"synth-170","name":"Polyart Synthetic 170gsm","multiplier":1.22,"finish":"Satin Rigid"}
    ]'::jsonb,
    '["landscape","portrait"]'::jsonb,
    '[
      {"min_qty":10,"discount_pct":0},
      {"min_qty":100,"discount_pct":18},
      {"min_qty":500,"discount_pct":30},
      {"min_qty":1000,"discount_pct":40}
    ]'::jsonb,
    0.18
  ),
  (
    (SELECT id FROM div WHERE slug = 'mtb-boards'),
    'enduro-mtb-plate',
    'Enduro Handlebar Number Board',
    'High-impact flexible polypropylene number plate with optional sequential rider CSV merge.',
    2000.00, 1.2500, 140.00,
    150, 240, 130, 210,
    190, 170, 10,
    3.0, 8.0, 300,
    TRUE, TRUE, TRUE,
    '[
      {"id":"pp-800","name":"800um Flexible Polypropylene","multiplier":1.0,"finish":"Anti-glare Matte"},
      {"id":"pp-1200","name":"1.2mm Pro Downhill PP","multiplier":1.28,"finish":"Heavy Duty Satin"}
    ]'::jsonb,
    '["landscape","square"]'::jsonb,
    '[
      {"min_qty":10,"discount_pct":0},
      {"min_qty":100,"discount_pct":15},
      {"min_qty":250,"discount_pct":26}
    ]'::jsonb,
    0.18
  ),
  (
    (SELECT id FROM div WHERE slug = 'stamps'),
    'custom-workshop-stamp',
    'Precision Laser-Engraved Stamp',
    'Custom footprint stamp calibrated for crisp fine-line marks on kraft boxes, tags, and certificates.',
    1600.00, 42.0000, 1400.00,
    20, 120, 15, 90,
    60, 30, 1,
    1.5, 2.5, 600,
    TRUE, TRUE, FALSE,
    '[
      {"id":"self-ink","name":"Trodat Self-Inking Chassis","multiplier":1.0,"finish":"Black Ink Pad"},
      {"id":"walnut-rocker","name":"Oiled Walnut Hand Mount","multiplier":1.15,"finish":"Natural Timber"}
    ]'::jsonb,
    '["landscape","square","portrait"]'::jsonb,
    '[
      {"min_qty":1,"discount_pct":0},
      {"min_qty":10,"discount_pct":12},
      {"min_qty":50,"discount_pct":22}
    ]'::jsonb,
    0.18
  ),
  (
    (SELECT id FROM div WHERE slug = 'trophies'),
    'architectural-event-trophy',
    'Architectural Layered Trophy',
    'Custom-dimension award combining precision-cut plinths and full-colour UV or engraved faceplates.',
    2800.00, 16.0000, 2200.00,
    90, 220, 120, 320,
    130, 210, 1,
    2.0, 8.0, 300,
    TRUE, TRUE, TRUE,
    '[
      {"id":"acrylic-10","name":"10mm Smoked Cast Acrylic","multiplier":1.0,"finish":"Flame Polished"},
      {"id":"walnut-acrylic","name":"American Walnut + Brushed Brass","multiplier":1.35,"finish":"Oiled Timber & Metal"}
    ]'::jsonb,
    '["portrait","square"]'::jsonb,
    '[
      {"min_qty":1,"discount_pct":0},
      {"min_qty":10,"discount_pct":10},
      {"min_qty":25,"discount_pct":18},
      {"min_qty":100,"discount_pct":28}
    ]'::jsonb,
    0.18
  ),
  (
    (SELECT id FROM div WHERE slug = 'laser-cut-work'),
    'laser-cut-panel-tag',
    'Custom Laser-Cut Panel & Asset Tag',
    'Cut-to-size industrial tags, switchplates, and branded panels with crisp etched typography.',
    1800.00, 8.5000, 350.00,
    30, 600, 20, 400,
    150, 80, 5,
    1.0, 4.0, 300,
    TRUE, TRUE, TRUE,
    '[
      {"id":"anodised-alu","name":"1.5mm Black Anodised Aluminium","multiplier":1.25,"finish":"Laser Etched Silver"},
      {"id":"acrylic-3mm","name":"3mm Matte Charcoal Acrylic","multiplier":1.0,"finish":"Satin Cut"},
      {"id":"birch-ply","name":"4mm Finnish Birch Ply","multiplier":0.92,"finish":"Natural Grain"}
    ]'::jsonb,
    '["landscape","portrait","square"]'::jsonb,
    '[
      {"min_qty":5,"discount_pct":0},
      {"min_qty":50,"discount_pct":14},
      {"min_qty":100,"discount_pct":22},
      {"min_qty":250,"discount_pct":32}
    ]'::jsonb,
    0.18
  )
ON CONFLICT (slug) DO UPDATE SET
  base_setup_fee = EXCLUDED.base_setup_fee,
  rate_per_cm2 = EXCLUDED.rate_per_cm2,
  min_unit_price = EXCLUDED.min_unit_price,
  materials = EXCLUDED.materials,
  volume_tiers = EXCLUDED.volume_tiers,
  gst_rate = EXCLUDED.gst_rate;

-- 3. DESIGNER TEMPLATES WITH PER-PLACEHOLDER FITTING RULES
WITH prod AS (
  SELECT p.id AS product_id, p.division_id, p.slug
  FROM public.products p
)
INSERT INTO public.templates (
  division_id, product_id, slug, name, description,
  canvas_width_mm, canvas_height_mm, printable_zone, placeholders, base_layers
)
VALUES
  (
    (SELECT division_id FROM prod WHERE slug = 'custom-vinyl-sticker'),
    (SELECT product_id FROM prod WHERE slug = 'custom-vinyl-sticker'),
    'workshop-badge-sticker',
    'Workshop Emblem Badge',
    'Bold industrial emblem layout with constrained headline and sub-label.',
    80, 80,
    '{"x_mm":4,"y_mm":4,"width_mm":72,"height_mm":72}'::jsonb,
    '[
      {"key":"brand","label":"Brand / Headline","x_mm":8,"y_mm":24,"width_mm":64,"height_mm":18,"min_font_pt":10,"max_font_pt":28,"default_font_pt":22,"shrink_to_fit":true,"tracking_em":0.06,"align":"center","color":"#111317","font_family":"Space Grotesk","sample_text":"APEX CYCLES"},
      {"key":"tagline","label":"Secondary Spec","x_mm":10,"y_mm":46,"width_mm":60,"height_mm":12,"min_font_pt":7,"max_font_pt":14,"default_font_pt":10,"shrink_to_fit":true,"tracking_em":0.12,"align":"center","color":"#D95D24","font_family":"IBM Plex Mono","sample_text":"EST. 2026 · HAND BUILT"}
    ]'::jsonb,
    '[]'::jsonb
  ),
  (
    (SELECT division_id FROM prod WHERE slug = 'tyvek-race-bib'),
    (SELECT product_id FROM prod WHERE slug = 'tyvek-race-bib'),
    'marathon-bib-pro',
    'Marathon Variable Bib',
    'Supports CSV columns: bib_number, runner_name, category.',
    210, 150,
    '{"x_mm":6,"y_mm":6,"width_mm":198,"height_mm":138}'::jsonb,
    '[
      {"key":"category","label":"Event / Wave","x_mm":12,"y_mm":12,"width_mm":186,"height_mm":18,"min_font_pt":10,"max_font_pt":22,"default_font_pt":16,"shrink_to_fit":true,"tracking_em":0.10,"align":"center","color":"#D95D24","font_family":"IBM Plex Mono","sample_text":"TRAIL ULTRA · WAVE A"},
      {"key":"bib_number","label":"Bib Number","x_mm":18,"y_mm":38,"width_mm":174,"height_mm":68,"min_font_pt":36,"max_font_pt":96,"default_font_pt":78,"shrink_to_fit":true,"tracking_em":-0.02,"align":"center","color":"#111317","font_family":"Space Grotesk","sample_text":"4028"},
      {"key":"runner_name","label":"Participant Name","x_mm":16,"y_mm":114,"width_mm":178,"height_mm":20,"min_font_pt":11,"max_font_pt":24,"default_font_pt":18,"shrink_to_fit":true,"tracking_em":0.04,"align":"center","color":"#1F242D","font_family":"Space Grotesk","sample_text":"MAYA VANDENBERG"}
    ]'::jsonb,
    '[]'::jsonb
  ),
  (
    (SELECT division_id FROM prod WHERE slug = 'enduro-mtb-plate'),
    (SELECT product_id FROM prod WHERE slug = 'enduro-mtb-plate'),
    'enduro-stage-plate',
    'Enduro Stage Number Board',
    'Supports CSV columns: rider_number, rider_name, class_name.',
    190, 170,
    '{"x_mm":8,"y_mm":8,"width_mm":174,"height_mm":154}'::jsonb,
    '[
      {"key":"class_name","label":"Race Class","x_mm":16,"y_mm":16,"width_mm":158,"height_mm":18,"min_font_pt":10,"max_font_pt":20,"default_font_pt":15,"shrink_to_fit":true,"tracking_em":0.08,"align":"center","color":"#F6F4EF","font_family":"IBM Plex Mono","sample_text":"PRO MEN · ENDURO"},
      {"key":"rider_number","label":"Rider Number","x_mm":18,"y_mm":46,"width_mm":154,"height_mm":74,"min_font_pt":42,"max_font_pt":104,"default_font_pt":84,"shrink_to_fit":true,"tracking_em":-0.03,"align":"center","color":"#111317","font_family":"Space Grotesk","sample_text":"118"},
      {"key":"rider_name","label":"Rider Name","x_mm":20,"y_mm":130,"width_mm":150,"height_mm":20,"min_font_pt":10,"max_font_pt":22,"default_font_pt":16,"shrink_to_fit":true,"tracking_em":0.06,"align":"center","color":"#D95D24","font_family":"Space Grotesk","sample_text":"LIAM CHEN"}
    ]'::jsonb,
    '[]'::jsonb
  ),
  (
    (SELECT division_id FROM prod WHERE slug = 'custom-workshop-stamp'),
    (SELECT product_id FROM prod WHERE slug = 'custom-workshop-stamp'),
    'qc-approved-stamp',
    'QC Inspection Stamp',
    'Single-colour high-contrast stamp layout locked within die margin.',
    60, 30,
    '{"x_mm":2.5,"y_mm":2.5,"width_mm":55,"height_mm":25}'::jsonb,
    '[
      {"key":"title","label":"Stamp Title","x_mm":4,"y_mm":4,"width_mm":52,"height_mm":11,"min_font_pt":8,"max_font_pt":18,"default_font_pt":14,"shrink_to_fit":true,"tracking_em":0.08,"align":"center","color":"#111317","font_family":"Space Grotesk","sample_text":"INSPECTED & PACKED"},
      {"key":"subtitle","label":"Batch / Studio","x_mm":4,"y_mm":17,"width_mm":52,"height_mm":8,"min_font_pt":6,"max_font_pt":11,"default_font_pt":9,"shrink_to_fit":true,"tracking_em":0.10,"align":"center","color":"#111317","font_family":"IBM Plex Mono","sample_text":"NORTHSIDE ROASTERS"}
    ]'::jsonb,
    '[]'::jsonb
  ),
  (
    (SELECT division_id FROM prod WHERE slug = 'architectural-event-trophy'),
    (SELECT product_id FROM prod WHERE slug = 'architectural-event-trophy'),
    'podium-monolith-award',
    'Podium Monolith Plaque',
    'Supports CSV variable recipient names for multi-category awards.',
    130, 210,
    '{"x_mm":8,"y_mm":8,"width_mm":114,"height_mm":194}'::jsonb,
    '[
      {"key":"event","label":"Event Name","x_mm":14,"y_mm":26,"width_mm":102,"height_mm":22,"min_font_pt":10,"max_font_pt":22,"default_font_pt":15,"shrink_to_fit":true,"tracking_em":0.10,"align":"center","color":"#D95D24","font_family":"IBM Plex Mono","sample_text":"HIGHLAND GRAVEL 2026"},
      {"key":"award_title","label":"Placement / Category","x_mm":14,"y_mm":74,"width_mm":102,"height_mm":36,"min_font_pt":16,"max_font_pt":34,"default_font_pt":26,"shrink_to_fit":true,"tracking_em":0.02,"align":"center","color":"#111317","font_family":"Space Grotesk","sample_text":"FIRST OVERALL"},
      {"key":"recipient","label":"Recipient","x_mm":14,"y_mm":128,"width_mm":102,"height_mm":24,"min_font_pt":11,"max_font_pt":22,"default_font_pt":16,"shrink_to_fit":true,"tracking_em":0.04,"align":"center","color":"#374151","font_family":"Space Grotesk","sample_text":"ELENA ROSTOVA"}
    ]'::jsonb,
    '[]'::jsonb
  ),
  (
    (SELECT division_id FROM prod WHERE slug = 'laser-cut-panel-tag'),
    (SELECT product_id FROM prod WHERE slug = 'laser-cut-panel-tag'),
    'serial-asset-plate',
    'Machinery Serial Plate',
    'Supports CSV columns: asset_id, model_name, rating.',
    150, 80,
    '{"x_mm":4,"y_mm":4,"width_mm":142,"height_mm":72}'::jsonb,
    '[
      {"key":"model_name","label":"Equipment / Panel Name","x_mm":10,"y_mm":12,"width_mm":130,"height_mm":18,"min_font_pt":10,"max_font_pt":22,"default_font_pt":16,"shrink_to_fit":true,"tracking_em":0.06,"align":"left","color":"#111317","font_family":"Space Grotesk","sample_text":"HYDRAULIC PRESS MK-IV"},
      {"key":"asset_id","label":"Serial / Asset ID","x_mm":10,"y_mm":36,"width_mm":130,"height_mm":18,"min_font_pt":10,"max_font_pt":20,"default_font_pt":15,"shrink_to_fit":true,"tracking_em":0.10,"align":"left","color":"#D95D24","font_family":"IBM Plex Mono","sample_text":"SN-2026-0842-B"},
      {"key":"rating","label":"Compliance / Spec","x_mm":10,"y_mm":56,"width_mm":130,"height_mm":12,"min_font_pt":7,"max_font_pt":13,"default_font_pt":10,"shrink_to_fit":true,"tracking_em":0.06,"align":"left","color":"#4B5563","font_family":"IBM Plex Mono","sample_text":"MAX LOAD 240V · 16A · CE"}
    ]'::jsonb,
    '[]'::jsonb
  )
ON CONFLICT (slug) DO UPDATE SET
  printable_zone = EXCLUDED.printable_zone,
  placeholders = EXCLUDED.placeholders;

-- 4. LIVE WORK GALLERY ITEMS
WITH div AS (SELECT id, slug FROM public.divisions),
     prod AS (SELECT id, slug FROM public.products)
INSERT INTO public.gallery_items (
  division_id, product_id, title, client_label, specs_summary,
  dimensions_label, material_label, preview_palette, sort_order
)
VALUES
  (
    (SELECT id FROM div WHERE slug = 'labels-stickers'),
    (SELECT id FROM prod WHERE slug = 'custom-vinyl-sticker'),
    'Roastery Cold-Brew Bottle Seals',
    'Kestrel Coffee Co.',
    '500x die-cut matte UV vinyl seals · 3mm bleed · 300 DPI CMYK',
    '75 x 75 mm',
    'Matte White Polymeric Vinyl',
    '{"bg":"#15181E","fg":"#F5F2EB","accent":"#D95D24"}'::jsonb,
    1
  ),
  (
    (SELECT id FROM div WHERE slug = 'race-event-numbers'),
    (SELECT id FROM prod WHERE slug = 'tyvek-race-bib'),
    'Pennine Skyline 50K Race Bibs',
    'Peak Trail Series',
    '1,200x sequential bibs merged from CSV · shrink-to-fit runner names',
    '210 x 150 mm',
    'DuPont Tyvek 105gsm',
    '{"bg":"#F4F1EA","fg":"#121418","accent":"#D95D24"}'::jsonb,
    2
  ),
  (
    (SELECT id FROM div WHERE slug = 'mtb-boards'),
    (SELECT id FROM prod WHERE slug = 'enduro-mtb-plate'),
    'Tweed Valley Enduro Stage Boards',
    'Borderland MTB Club',
    '320x numbered plates with category header bands & zip-tie punch zones',
    '190 x 170 mm',
    '800um Flexible Polypropylene',
    '{"bg":"#1C2420","fg":"#F6F4EF","accent":"#E07A38"}'::jsonb,
    3
  ),
  (
    (SELECT id FROM div WHERE slug = 'stamps'),
    (SELECT id FROM prod WHERE slug = 'custom-workshop-stamp'),
    'Kraft Mailer Brand Stamp',
    'Foundry Ceramics',
    '600 DPI laser-etched rubber die on oiled walnut rocker',
    '85 x 45 mm',
    'Oiled Walnut Hand Mount',
    '{"bg":"#EAE4D8","fg":"#1A1B1F","accent":"#9A4720"}'::jsonb,
    4
  ),
  (
    (SELECT id FROM div WHERE slug = 'trophies'),
    (SELECT id FROM prod WHERE slug = 'architectural-event-trophy'),
    'Northern Gravel Series Podiums',
    'Velo North',
    '18x layered walnut + smoked acrylic awards with individual winner CSV merge',
    '130 x 210 mm',
    'Walnut + Brushed Brass',
    '{"bg":"#1A1918","fg":"#F7F4EE","accent":"#C98A4B"}'::jsonb,
    5
  ),
  (
    (SELECT id FROM div WHERE slug = 'laser-cut-work'),
    (SELECT id FROM prod WHERE slug = 'laser-cut-panel-tag'),
    'Control Rack Asset Plates',
    'Kelvin Studio Engineering',
    '120x anodised aluminium plates with sequential serial etching',
    '150 x 80 mm',
    '1.5mm Black Anodised Aluminium',
    '{"bg":"#101318","fg":"#E5E7EB","accent":"#D95D24"}'::jsonb,
    6
  )
ON CONFLICT DO NOTHING;
