package com.cfs.BMS.service;

import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class GroupSeatFinder {
    private final JdbcClient jdbc;

    public enum Preference { CENTRE, AISLE, FRONT, BACK }

    public record Search(@NotBlank @Size(max = 100) String city,
                         @NotNull @Positive Long movie,
                         @NotNull @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate day,
                         @NotNull @Min(2) @Max(10) Integer size,
                         @Positive @Digits(integer = 8, fraction = 2) BigDecimal budget,
                         @NotNull @DateTimeFormat(iso = DateTimeFormat.ISO.TIME) LocalTime from,
                         @NotNull @DateTimeFormat(iso = DateTimeFormat.ISO.TIME) LocalTime to,
                         @NotNull Preference preference) {}

    record Screening(long id, BigDecimal price, LocalTime start) {}
    record Place(Screening show, long id, String label, String row, int col, boolean available) {}
    record Block(int start, double distance) {}
    public record Match(long showId, BigDecimal total, LocalTime time, List<Long> seatIds,
                        List<String> labels, List<String> layout, double distance) {}

    public List<Match> find(Search query) {
        if (query.from().isAfter(query.to())) {
            throw new IllegalArgumentException("The end time must be on or after the start time.");
        }
        // Keep occupied seats in the geometry. Otherwise, a sold seat could shift the
        // apparent centre or turn a seat in the middle of the row into an aisle seat.
        var sql = """
            SELECT sh.id, sh.ticket_price, sh.start_time, s.id AS seat_id, s.seat_number,
                   s.seat_row, s.seat_col, ss.status = 'AVAILABLE' AS available
              FROM shows sh JOIN screens sc ON sc.id = sh.screen_id
              JOIN theaters t ON t.id = sc.theater_id JOIN cities c ON c.id = t.city_id
              JOIN show_seats ss ON ss.show_id = sh.id
              JOIN seats s ON s.id = ss.seat_id AND s.screen_id = sc.id
             WHERE sh.source_url IS NOT NULL AND c.name = :city AND sh.movie_id = :movie
               AND sh.show_date = :day AND sh.start_time BETWEEN :fromTime AND :toTime
               AND sh.ticket_price IS NOT NULL AND s.seat_col IS NOT NULL AND s.seat_row IS NOT NULL
            """ + (query.budget() == null ? "" : " AND sh.ticket_price * :size <= :budget")
                + " ORDER BY sh.id, s.seat_row, s.seat_col";
        var statement = jdbc.sql(sql).param("city", query.city()).param("movie", query.movie())
                .param("day", query.day()).param("fromTime", query.from()).param("toTime", query.to());
        if (query.budget() != null) statement.param("size", query.size()).param("budget", query.budget());
        var places = statement.query((rs, i) -> new Place(
                new Screening(rs.getLong("id"), rs.getBigDecimal("ticket_price"),
                        rs.getObject("start_time", LocalTime.class)),
                rs.getLong("seat_id"), rs.getString("seat_number"), rs.getString("seat_row"),
                rs.getInt("seat_col"), rs.getBoolean("available"))).list();
        return rank(places, query.size(), query.preference());
    }

    static List<Match> rank(List<Place> places, int size, Preference preference) {
        return places.stream().collect(Collectors.groupingBy(p -> p.show().id())).values().stream()
                .map(seats -> bestBlock(seats, size, preference))
                .flatMap(Optional::stream)
                .sorted(Comparator.comparingDouble(Match::distance).thenComparing(Match::total)
                        .thenComparing(Match::time).thenComparing(Match::showId))
                .toList();
    }

    // One sliding window per row, on seats ordered by row and column.
    private static Optional<Match> bestBlock(List<Place> seats, int size, Preference preference) {
        var rows = seats.stream().collect(Collectors.groupingBy(Place::row, LinkedHashMap::new, Collectors.toList()));
        int offset = 0, rowIndex = 0;
        Block best = null;
        for (var row : rows.values()) {
            int run = 0;
            int left = row.getFirst().col(), right = row.getLast().col();
            double target = switch (preference) {
                case FRONT -> 0;
                case BACK -> rows.size() - 1;
                default -> (rows.size() - 1) / 2.0;
            };
            double vertical = Math.abs(rowIndex - target) / Math.max(1, rows.size() - 1);
            for (int i = 0; i < row.size(); i++) {
                Place end = row.get(i);
                if (i > 0 && end.col() != row.get(i - 1).col() + 1) run = 0;
                run = end.available() ? run + 1 : 0;
                if (run < size) continue;
                int start = i - size + 1;
                int first = row.get(start).col();
                double horizontal = preference == Preference.AISLE
                        ? Math.min(first - left, right - end.col())
                        : Math.abs(first + end.col() - left - right) / 2.0;
                horizontal /= Math.max(1, right - left);
                double distance = switch (preference) {
                    case AISLE -> (horizontal == 0 ? 0 : 2) + vertical + horizontal;
                    case FRONT, BACK -> vertical + horizontal / rows.size();
                    case CENTRE -> Math.hypot(vertical, horizontal);
                };
                if (best == null || distance < best.distance()) best = new Block(offset + start, distance);
            }
            offset += row.size();
            rowIndex++;
        }
        if (best == null) return Optional.empty();
        var selected = seats.subList(best.start(), best.start() + size);
        List<Long> ids = selected.stream().map(Place::id).toList();
        var layout = new ArrayList<String>();
        for (var row : rows.values()) {
            var line = new StringBuilder();
            for (var seat : row) {
                line.append(ids.contains(seat.id()) ? '+' : seat.available() ? '.' : 'x');
            }
            layout.add(line.toString());
        }
        var show = selected.getFirst().show();
        return Optional.of(new Match(show.id(), show.price().multiply(BigDecimal.valueOf(size)),
                show.start(), ids, selected.stream().map(Place::label).toList(), layout, best.distance()));
    }
}
