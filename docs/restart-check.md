# Restart check

Written by `node scripts/restart-check.mjs` on 2026-12-31. Computer: Intel(R) Core(TM) i9-10900F CPU @ 2.80GHz, 32 GB of memory, Windows_NT.

60 passengers booked and cancelled seats of two flights for 90 seconds, through Nginx and two instances of the API.
They repeated a request without an answer with the same `Idempotency-Key`, as the web app does.

| Second | What happened |
| --- | --- |
| 8 | Instance 1 of the API is killed |
| 22 | Instance 1 starts again |
| 38 | MongoDB restarts |
| 52 | Redis and RabbitMQ are killed |
| 66 | Redis and RabbitMQ start again |
| 74 | Instance 2 of the API restarts politely |

| Measured | Result |
| --- | --- |
| Tickets that the passengers got | 493 |
| Seats that are sold at the end, after the cancellations | 358 |
| Notifications, one for each ticket and each cancellation | 628 |
| Requests | 2190 |
| Answers that got lost | 1 |
| Requests that were repeated | 1 |
| Expected conflicts, two passengers and one seat | 41 |
| Time until a real answer, half of the requests | 0.01 s |
| Time until a real answer, 99 of 100 | 0.17 s |
| Longest time until a real answer | 1.22 s |

Afterwards every ticket was compared with the database, the seats and the notifications. Then the container of MongoDB was replaced with a new one, and everything was compared again.

**No ticket was lost, doubled or sold twice.**
