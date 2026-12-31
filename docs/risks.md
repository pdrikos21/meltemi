# Risks

How bad it would be, how likely it is without the answer in the last column, and which test shows that the answer works.

| Risk | How bad | How likely | What Meltemi does about it | Shown by |
| --- | --- | --- | --- | --- |
| The same seat is sold twice | Critical | High | One atomic update takes a seat, a transaction sells it, and a unique index allows one ticket for each hold | `oneHundredPassengersAndOneSeat`, `scripts/load-test.mjs` |
| An answer gets lost, and the passenger pays twice | Critical | High | Every hold, confirmation and cancellation has an `Idempotency-Key`, and a payment works once | `aRepeatedConfirmationReturnsTheSameTicket`, `last-seat.spec.ts` |
| An instance or MongoDB stops in the middle of a sale | Critical | Medium | Seat, payment, ticket and news are in one transaction. All of it is saved, or nothing | `aFailedConfirmationLeavesNothingBehind`, `scripts/restart-check.mjs` |
| A late request of an old hold hurts the next passenger | High | Medium | Every change asks for the id of the hold, and not only for the seat | `anEndedHoldNeverHurtsTheNextPassenger` |
| Somebody sees or changes the booking of another person | Critical | Medium | The owner is a part of every query, and the answer is the same as for a code that does not exist | `onlyTheOwnerCancelsAndOnlyBeforeDeparture`, `last-seat.spec.ts` |
| Somebody guesses a password | High | High | Ten attempts in a quarter of an hour, counted for all instances before the password is checked | `aGuesserDoesNotLockAPassengerWhoIsSomewhereElse` |
| Another site uses the session of a passenger | High | Medium | A token in every request that changes something, and WebSockets only for our own pages | `refusesARequestWithoutTheCsrfToken`, `onlyOurOwnPagesOpenTheSocket` |
| Personal data end up in a log or in a message | High | Medium | Messages carry no name and no passport. A full card number is never saved | `aPaidHoldBecomesATicket` |
| RabbitMQ is away, and the news are lost or arrive twice | Medium | Medium | They wait in the outbox, and the listener remembers what it has already told | `aBookingDoesNotNeedRabbitAndItsNewsArriveOnce` |
| Redis is away, and every page waits for it | Medium | Medium | After half a second without an answer Meltemi asks MongoDB and leaves Redis alone for a while | `everythingWorksWhileRedisDoesNotAnswer` |
| A simulation touches real flights | High | Low | It has a database of its own, and only that one can be thrown away | `SimulationTests` |
| All tickets of a very popular flight change one document, so they wait for each other | Medium | Low | A transaction that was stopped starts again after a short random time. Grafana shows how often | `theWholeFlightIsSoldAtOnce`, [load-test.md](load-test.md) |

## What stays

- **One MongoDB server.** The replica set has one member, which is enough for transactions but not for the loss of the
  disk. A real airline would need three members on different computers, and backups that somebody has tried to restore.
- **No real bank.** The payments are played. A real provider answers late, twice or not at all, and it would need its own
  list of open payments that somebody compares every day.
- **Numbers of one computer.** The load test shares it with the servers, so it says nothing about the network of a
  deployment.
