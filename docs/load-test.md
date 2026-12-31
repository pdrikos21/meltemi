# Load test

Written by `node scripts/load-test.mjs` on 2026-12-31, with grafana/k6:2.4.0.

- **Computer:** Intel(R) Core(TM) i9-10900F CPU @ 2.80GHz, 32 GB of memory, Windows_NT. Docker may use 20 processors and 16 GB
- **Meltemi:** two instances of the API with at most 768 MB each, behind Nginx, with one MongoDB, Redis and RabbitMQ
- **Data:** the sample flights of two weeks and 200 passengers. They book on 35 flights of three days
- k6 and all the servers share this one computer, so a real deployment would give other numbers

| What people do | Requests | Each second | Half within | 95 of 100 within | 99 of 100 within | Longest | Expected 409 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 100 people look at days, flights and seats for 40 seconds | 22,899 | 572 | 7 ms | 10 ms | 44 ms | 215 ms | 0 |
| 60 people book from the seat map to the ticket for 60 seconds | 12,151 | 203 | 10 ms | 14 ms | 19 ms | 59 ms | 13 |
| 200 people press the same seat at once | 200 | at once | 142 ms | 158 ms | 160 ms | 164 ms | 199 |

A 409 is the right answer when somebody else was faster, so it is counted apart from the mistakes.
People pause between their steps, as in front of a real screen. Before the measurement, a short run wakes the servers up.

| Checked | Result |
| --- | --- |
| Unexpected answers | 0 |
| People who got the one seat | 1 of 200 |
| Confirmations that were repeated and gave a second ticket | 0 |
| Tickets that people saw, also in the short run before | 3,281 |
| Tickets in the database | 3,281 |
| Seats with two tickets, or without the right one | 0 |

**No seat was sold twice, and every answer was an expected one.**
