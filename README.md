# CineSync

**Find seats together across cinemas, then reserve the whole group in one transaction.**

Four friends have ₹1,000 and a free afternoon. A show with 20 available seats might still have no room for four people in the same row. CineSync checks the seating layout of each eligible show and ranks the best block in each theatre and time slot.

**Java 21** · **Spring Boot 3** · **PostgreSQL** · **React 19** · **TypeScript**

[Run locally](#run-locally) · [Try the finder](#try-the-finder) · [How booking works](#how-booking-works) · [Run tests](#run-tests)

![Four adjacent seats selected in green, with reserved seats in grey](docs/cinesync-seat-demo.png)

## What you can do

- Browse films by city, language or genre. Search for a film or cinema and compare showtimes.
- Find **2–10 consecutive seats** within a total budget and a time window. Choose centre, aisle, front or back.
- Compare recommendations by seat position, price or earliest start. Preview the suggested block before committing.
- Sign in, confirm a demo booking and review saved tickets. If a seat becomes unavailable, the entire group can choose again.

The sample programme covers **8 cities, 385 venues and 2,236 screenings** for 13 December 2026. Each screening has a simulated 60-seat layout. A fresh database contains 134,160 show-specific seat records. No payments or real cinema reservations are made.

## Run locally

Install Docker with Compose v2 or later. The app uses ports 5173 and 8080 on your computer. Start from a fresh clone.

```sh
git clone https://github.com/rbd1411/CineSync.git
cd CineSync
```

Generate local credentials once. On **Windows PowerShell**, run the included helper.

```powershell
powershell.exe -NoProfile -File .\Init-Demo.ps1
```

On **macOS or Linux**, use OpenSSL.

```sh
umask 077
test -f .env || printf 'POSTGRES_PASSWORD=%s\nAPP_JWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" > .env
```

Start the database, API and web app.

```sh
docker compose up --build
```

Open [CineSync](http://127.0.0.1:5173/) once the [health endpoint](http://127.0.0.1:8080/actuator/health) reports `UP`. Flyway creates the schema and loads the programme on first startup. Keep `.env` private and retain it with your local database volume. Use `docker compose down` to stop the stack and keep saved bookings.

The seeded film and seat data is local. Poster images, archive search and external trailer links need internet access.

## Try the finder

1. Choose **Kolkata → Group seats → Eetha**.
2. Set the group size to **4**, total budget to **₹1,000**, time to **2 PM–5 PM** and position to **Centre**.
3. Compare **Best match** and **Lowest price**. Select **Review seats** to inspect the suggested block.
4. Sign in with a demo account or register one. Confirm, then repeat the search to see how the available blocks change.

Seat IDs and suggested rows vary with the initial data and previous bookings.

## How booking works

```text
Browser → React → /api/cinema → Spring Boot → PostgreSQL
                                   ├─ JDBC for catalogue and group searches
                                   └─ JPA for transactional bookings
```

**1. Filter shows.** [GroupSeatFinder](src/main/java/com/cfs/BMS/service/GroupSeatFinder.java) selects records by movie, city, date, inclusive start time and group price. It retains occupied seats to preserve the layout.

**2. Scan each row.** A sliding window resets at a booked seat, a gap in seat numbers or a row boundary. The service scores each consecutive block against the selected position. It orders the best block per show by position, total cost, start time and show ID. For N ordered seat records and S shows, the Java scan and ranking take O(N + S log S) with the bounded group size.

**3. Confirm atomically.** A recommendation is a preview. [BookingService](src/main/java/com/cfs/BMS/service/BookingService.java) locks the selected inventory rows, checks their current status, calculates the price on the server and saves the booking in a transaction. A conflicting selection receives HTTP 409. A UUID lets the service recognise retries of a confirmed request.

**4. Keep shows independent.** Physical seats live in `seats`. Availability lives in `show_seats`, keyed by show and seat. A booking for B2 at 2 PM leaves B2 available at other screenings.

## API essentials

| Request | Result |
|---|---|
| `GET /api/cinema/movies` | Local catalogue and city availability |
| `GET /api/cinema/shows?city=Kolkata` | Screenings, prices and theatres |
| `GET /api/cinema/group-seats` | Ranked contiguous blocks for a specified movie, city, day, size, time range, budget and preference |
| `GET /api/cinema/shows/{id}/seats` | Current availability for one show |
| `POST /api/users/register` and `POST /api/users/login` | Create an account and get a JWT |
| `POST /api/cinema/tickets` and `GET /api/cinema/tickets` | Confirm or list tickets for the authenticated account |

The [React finder](frontend/src/pages/GroupSeats.tsx) builds the query. [CinemaController](src/main/java/com/cfs/BMS/controller/CinemaController.java) defines the request and response contracts. The [Flyway migrations](src/main/resources/db/migration) define the data model.

## Run tests

With JDK 21 and Node.js 24 installed, run the following from the project root. On Windows use `.\mvnw.cmd test` for the first command.

```sh
./mvnw test
cd frontend
npm ci
npm run lint
npm run build
```

- [GroupSeatFinderTest](src/test/java/com/cfs/BMS/service/GroupSeatFinderTest.java) covers seat gaps, row boundaries, preferences, prices and ranking.
- [BookingConcurrencyTest](src/test/java/com/cfs/BMS/BookingConcurrencyTest.java) covers two buyers competing for a seat, rejected reservations and idempotent retries.

The Java tests use H2 for integration checks. The running app uses PostgreSQL. This is a local demo with simulated availability, no temporary checkout holds and no live ticketing integration.
