package com.cfs.BMS.controller;

import com.cfs.BMS.dto.BookingRequest;
import com.cfs.BMS.entity.Booking;
import com.cfs.BMS.exception.ConflictException;
import com.cfs.BMS.exception.NotFoundException;
import com.cfs.BMS.repository.UserRepository;
import com.cfs.BMS.service.BookingService;
import com.cfs.BMS.service.GroupSeatFinder;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.security.Principal;
import java.util.*;

@RestController
@RequestMapping("/api/cinema")
@RequiredArgsConstructor
public class CinemaController {
    private final JdbcClient jdbc;
    private final ObjectMapper mapper;
    private final BookingService bookings;
    private final UserRepository users;
    private final GroupSeatFinder finder;

    @GetMapping("/group-seats")
    public List<GroupSeatFinder.Match> groupSeats(@Valid @ModelAttribute GroupSeatFinder.Search search) {
        return finder.find(search);
    }

    @GetMapping("/movies")
    public List<JsonNode> catalogue() {
        return jdbc.sql("""
            SELECT jsonb_build_object('id',m.id,'name',m.title,'poster',m.poster_url,
                      'year',extract(year from m.release_date),'released',m.release_date,
                      'language',m.language,'genre',m.genre,'runtime',m.duration_minutes,
                      'description',m.description,'cities',array_agg(DISTINCT c.name))
                      || m.details AS film
              FROM movies m JOIN shows sh ON sh.movie_id=m.id
              JOIN screens s ON s.id=sh.screen_id JOIN theaters t ON t.id=s.theater_id
              JOIN cities c ON c.id=t.city_id
             WHERE sh.source_url IS NOT NULL
             GROUP BY m.id ORDER BY m.release_date DESC,m.title
            """).query((rs, i) -> {
                try {
                    return mapper.readTree(rs.getString("film"));
                } catch (java.io.IOException e) {
                    throw new IllegalStateException("Invalid movie metadata", e);
                }
            }).list();
    }

    public record Screening(long id, long movie, long venue, String theatre, String address,
                            String city, String day, String time, String format, BigDecimal price, String source) {}

    @GetMapping("/shows")
    public List<Screening> shows(@RequestParam String city) {
        return jdbc.sql("""
            SELECT sh.id,sh.movie_id AS movie,t.id AS venue,t.name AS theatre,t.address,c.name AS city,
                   to_char(sh.show_date,'YYYY-MM-DD') AS day,to_char(sh.start_time,'HH24:MI') AS time,
                   sh.presentation AS format,sh.ticket_price AS price,sh.source_url AS source
            FROM shows sh JOIN screens sc ON sc.id=sh.screen_id
            JOIN theaters t ON t.id=sc.theater_id JOIN cities c ON c.id=t.city_id
            WHERE c.name=:city AND sh.source_url IS NOT NULL ORDER BY t.name,sh.start_time
            """).param("city", city).query(Screening.class).list();
    }

    public record SeatOption(long id, String label, boolean available) {}

    @GetMapping("/shows/{id}/seats")
    public List<SeatOption> seats(@PathVariable long id) {
        return jdbc.sql("""
            SELECT s.id,s.seat_number AS label,ss.status='AVAILABLE' AS available
              FROM seats s JOIN show_seats ss ON s.id=ss.seat_id
             WHERE ss.show_id=:id ORDER BY s.seat_row,s.seat_col
            """).param("id", id).query(SeatOption.class).list();
    }

    public record Selection(@NotNull Long showId, @NotEmpty List<@NotNull Long> seatIds, @NotNull UUID key) {}
    public record Receipt(long id, BigDecimal total) {}

    @Transactional
    @PostMapping("/tickets")
    public Receipt reserve(@Valid @RequestBody Selection selection, Principal principal) {
        var user = users.findByEmail(principal.getName()).orElseThrow(() -> new NotFoundException("Unknown user"));
        var booking = bookings.createBooking(new BookingRequest(user.getId(),selection.showId(),selection.seatIds(),selection.key()));
        var bookedIds = booking.getSeats().stream().map(s -> s.getId()).toList();
        if (!booking.getUser().getId().equals(user.getId()) || !booking.getShow().getId().equals(selection.showId())
                || !new HashSet<>(bookedIds).equals(new HashSet<>(selection.seatIds()))) {
            throw new ConflictException("This request has already been used.");
        }
        return new Receipt(booking.getId(), booking.getTotalPrice());
    }

    public record Ticket(long id, String name, String theatre, String city, String day, String time,
                         BigDecimal total, String seats, String status) {}

    @GetMapping("/tickets")
    public List<Ticket> tickets(Principal principal) {
        return jdbc.sql("""
            SELECT b.id,m.title AS name,t.name AS theatre,c.name AS city, to_char(sh.show_date,'YYYY-MM-DD') AS day,
                   to_char(sh.start_time,'HH24:MI') AS time,b.total_price AS total,
                   string_agg(s.seat_number,', ' ORDER BY s.seat_row,s.seat_col) AS seats,b.status
            FROM bookings b JOIN users u ON b.user_id=u.id JOIN shows sh ON b.show_id=sh.id
            JOIN movies m ON m.id=sh.movie_id JOIN screens sc ON sc.id=sh.screen_id
            JOIN theaters t ON t.id=sc.theater_id JOIN cities c ON c.id=t.city_id
            JOIN booking_seats bs ON bs.booking_id=b.id JOIN seats s ON s.id=bs.seat_id
            WHERE u.email=:email GROUP BY b.id,m.title,t.name,c.name,sh.show_date,sh.start_time ORDER BY b.id DESC
            """).param("email",principal.getName()).query(Ticket.class).list();
    }
}
