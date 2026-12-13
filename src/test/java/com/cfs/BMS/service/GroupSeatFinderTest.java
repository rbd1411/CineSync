package com.cfs.BMS.service;

import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

import static com.cfs.BMS.service.GroupSeatFinder.*;
import static com.cfs.BMS.service.GroupSeatFinder.Preference.*;
import static org.junit.jupiter.api.Assertions.*;

class GroupSeatFinderTest {
    // '.' available, 'x' occupied, '_' missing column.
    private List<Place> screen(int show, int price, int hour, String... layout) {
        var screening = new Screening(show, BigDecimal.valueOf(price), LocalTime.of(hour, 0));
        var seats = new ArrayList<Place>();
        for (int r = 0; r < layout.length; r++) {
            String row = Character.toString('A' + r);
            for (int i = 0; i < layout[r].length(); i++) {
                char symbol = layout[r].charAt(i);
                if (symbol != '_') seats.add(new Place(screening, show * 1000L + r * 10 + i,
                        row + (i + 1), row, i + 1, symbol == '.'));
            }
        }
        return seats;
    }

    @Test
    void neverSplitsAcrossGapsBookedSeatsOrRowEnds() {
        var seats = screen(1, 200, 10, ".._..", "..x..", "xx...");
        assertTrue(rank(seats, 4, CENTRE).isEmpty());
        assertEquals(List.of("C3", "C4", "C5"), rank(seats, 3, CENTRE).getFirst().labels());
    }

    @Test
    void returnsOneBlockWithExactTotalAndPreview() {
        var seats = screen(1, 175, 10, "......", "x.....", "......");
        var matches = rank(seats, 4, CENTRE);
        assertEquals(1, matches.size());
        var best = matches.getFirst();
        assertEquals(List.of("B2", "B3", "B4", "B5"), best.labels());
        assertEquals(List.of(1011L, 1012L, 1013L, 1014L), best.seatIds());
        assertEquals(BigDecimal.valueOf(700), best.total());
        assertEquals(List.of("......", "x++++.", "......"), best.layout());
    }

    @Test
    void respectsRowAndAislePreferences() {
        var seats = screen(1, 175, 10, "......", "x.....", "......");
        assertEquals("A3", rank(seats, 2, FRONT).getFirst().labels().getFirst());
        assertEquals("C3", rank(seats, 2, BACK).getFirst().labels().getFirst());
        assertEquals("B5", rank(seats, 2, AISLE).getFirst().labels().getFirst());
    }

    @Test
    void ranksByPositionThenTotalThenTimeAndExcludesSoldOutShows() {
        var seats = new ArrayList<>(screen(1, 90, 9, "xxxx.."));
        seats.addAll(screen(2, 200, 9, "......"));
        seats.addAll(screen(3, 120, 17, "......"));
        seats.addAll(screen(4, 120, 16, "......"));
        seats.addAll(screen(5, 100, 10, "xxxxxx"));
        assertEquals(List.of(4L, 3L, 2L, 1L), rank(seats, 2, CENTRE).stream().map(Match::showId).toList());
    }
}
