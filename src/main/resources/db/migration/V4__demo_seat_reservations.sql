-- Populate only the bundled CineSync demo screenings. Each row has ten seats.
-- Three different partitions give us pairs, families and occasional solo viewers.
WITH demo AS (
    SELECT sh.id AS show_id,
           decode(md5(sh.id::text || ':cinema'), 'hex') AS seed,
           CASE WHEN sh.start_time >= TIME '17:00' AND sh.start_time < TIME '22:00' THEN 8
                WHEN sh.start_time >= TIME '12:00' AND sh.start_time < TIME '17:00' THEN 5
                ELSE 3 END AS base_groups
    FROM shows sh JOIN screens sc ON sc.id = sh.screen_id
    WHERE sh.source_url IS NOT NULL AND sh.show_date = DATE '2026-12-13'
      AND sc.name = 'Demo screen' AND sc.total_seats = 60
), blocks AS (
    SELECT d.show_id, chr(65 + r) AS seat_row, b.first_col, b.last_col,
           d.base_groups + get_byte(d.seed, 0) % 9 AS demand,
           -- Prefer middle rows and central blocks while varying every screening.
           get_byte(decode(md5(d.show_id || ':' || r || ':' || b.first_col), 'hex'), 0)
             + CASE WHEN r IN (2,3) THEN 80 WHEN r = 4 THEN 50 WHEN r = 0 THEN -60 ELSE 0 END
             + CASE WHEN b.first_col BETWEEN 3 AND 6 THEN 35 ELSE 0 END AS popularity
    FROM demo d CROSS JOIN generate_series(0,5) r
    JOIN (VALUES (0,1,2),(0,3,4),(0,5,7),(0,8,10),
                 (1,1,3),(1,4,7),(1,8,9),(1,10,10),
                 (2,1,2),(2,3,5),(2,6,8),(2,9,10)) AS b(pattern,first_col,last_col)
      ON b.pattern = get_byte(d.seed, r + 1) % 3
), ranked AS (
    SELECT *, row_number() OVER (PARTITION BY show_id ORDER BY popularity DESC, seat_row, first_col) AS priority
    FROM blocks
)
UPDATE show_seats ss SET status = 'RESERVED', version = ss.version + 1
FROM ranked b, seats s
WHERE b.priority <= b.demand AND ss.show_id = b.show_id AND ss.seat_id = s.id
  AND s.seat_row = b.seat_row AND s.seat_col BETWEEN b.first_col AND b.last_col
  AND ss.status = 'AVAILABLE' AND ss.hold_expires_at IS NULL
  AND NOT EXISTS (
      SELECT 1 FROM bookings bk JOIN booking_seats bs ON bs.booking_id = bk.id
      WHERE bk.show_id = ss.show_id AND bs.seat_id = ss.seat_id AND bk.status = 'CONFIRMED'
  );
