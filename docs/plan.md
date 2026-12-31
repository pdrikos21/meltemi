# Plan

The order of the work and the reason behind it, for one developer who works on it full time.
The lengths are estimates in working days for writing everything by hand. They are not a record of the time that it took.
The history of Git has the real dates.

~~~mermaid
gantt
    title Meltemi, in working days
    dateFormat YYYY-MM-DD
    axisFormat Day %j
    tickInterval 1week
    section 1. Start
    Compose, replica set, first administrator, CI           :a1, 2027-01-01, 4d
    section 2. Flights
    Accounts, roles and sessions                            :a2, after a1, 6d
    Timetable, search and the screens for it                :a3, after a2, 6d
    section 3. Booking
    Holds and the map of the seats                          :crit, a4, after a3, 6d
    Payment, confirmation, cancellation                     :crit, a5, after a4, 7d
    Tests with many passengers at once                      :crit, a6, after a5, 4d
    section 4. Failures
    Live seats over WebSocket                               :b1, after a6, 3d
    Outbox, RabbitMQ and Redis                              :b2, after a6, 6d
    Two instances and the restart check                     :b3, after b2, 4d
    section 5. The airline
    Stages of a flight, check-in and gate                   :c1, after b3, 7d
    Live map, board, 3D cabin and globe                     :c2, after c1, 9d
    Simulation                                              :c3, after c1, 6d
    section 6. Handing over
    Browser tests, load test, Grafana                       :d1, after c2, 6d
    Documents and a start on an empty computer              :d2, after d1, 3d
~~~

## Why in this order

1. **The replica set comes on the first day.** Transactions do not work without it, and adding it later would change every test.
2. **The roles come before the flights.** Otherwise every screen and every endpoint would need a second visit.
3. **The hold comes before the payment.** It is the most dangerous part of the system. If one atomic update on the flight
   document had not worked, the model of the data would be another one, and it is better to learn that before many other
   things depend on it. That is why this section is the critical one.
4. **The tests with many passengers belong to the booking,** and not to the end. A mistake with simultaneous requests
   that appears weeks later is very hard to find.
5. **RabbitMQ and Redis come after a booking that works without them.** So it stayed true that Meltemi sells seats while
   they are away.
6. **The second instance comes after the outbox and the shared sessions,** because it would show their absence as strange
   mistakes.
7. **The extras come after the failures.** The globe, the 3D cabin and the simulation could have been left out without
   leaving a hole. WebSocket and the outbox, or the simulation and the map, do not need each other, so two people
   could work on them side by side.
8. **The load test comes last,** because a number about half a system says nothing. The correctness was tested all the time.
