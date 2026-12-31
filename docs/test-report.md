# Test report

Results of 31 December 2026, on a computer with an Intel Core i9-10900F, 32 GB of memory, Windows and Docker Desktop.

| What | How many | Result |
| --- | --- | --- |
| API, with a real MongoDB, RabbitMQ and Redis in containers | 113 tests | All passed |
| Web app: components, complete screens and the rules of the demo | 135 tests | All passed |
| Whole system in Docker, in a real browser, for a computer and a phone | 16 runs | All passed |
| Demo of GitHub Pages in a real browser, without a server | 4 tests | All passed |
| Load over the network: [load-test.md](load-test.md) | 35,250 measured requests | No unexpected answer, no double seat |
| Instances, MongoDB, Redis and RabbitMQ stop while people book: [restart-check.md](restart-check.md) | 493 tickets | None lost, doubled or sold twice |
| Simulation inside the API: 1,000 bookings at once on five flights | 1,000 tickets in 3.7 seconds | Every promise kept |

The browser tests, the load test and the restart check start every time with an empty database, so they also show that
Meltemi starts on a computer that has never seen it.

## What had to be true

| Situation | Expected | Test |
| --- | --- | --- |
| 100 people want the last seat through two instances | One hold, 99 conflicts, no second sale | `TwoInstancesTests.oneHundredPassengersAndOneSeat` |
| 220 confirmations for different seats | No seat is left, and the search does not show the flight | `BookingApiTests.theWholeFlightIsSoldAtOnce` |
| The answer is lost after the commit, and the same key comes again | The same code, and one booking | `BookingApiTests.aRepeatedConfirmationReturnsTheSameTicket` |
| A hold ends, and somebody else gets the seat | The old confirmation and the old cleanup change nothing | `HoldApiTests.anEndedHoldNeverHurtsTheNextPassenger` |
| A new price and the first hold at the same moment | The hold has the price that it saw, or the change is refused | `TwoInstancesTests.thePriceNeverChangesUnderAPassenger` |
| Two cancellations of one booking | One free seat and one refund | `BookingApiTests.onlyOneOfManyCancellationsGivesTheMoneyBack` |
| Somebody opens the booking of another person | No details, and nothing changes | `BookingApiTests.onlyTheOwnerCancelsAndOnlyBeforeDeparture` |
| An account with two open sessions is closed | Both lose access, and the code opens it again once | `DeactivationApiTests.closesTheAccountEverywhereAndOpensItAgainOnce` |
| RabbitMQ stops and comes back | The booking stays, and one notification arrives | `RecoveryTests.aBookingDoesNotNeedRabbitAndItsNewsArriveOnce` |
| The container of MongoDB is replaced | Every ticket is still there | `scripts/restart-check.mjs` |

## What the tests found

- Three mistakes that people with a keyboard or a screen reader would meet: on the map, in the menu of the account and in the
  tiles with numbers. The browser tests run the rules of axe on every important screen, and found them on their first day.
- The first load test had 8,876 unexpected answers. The mistake was in the test: it asked for the cheapest days without
  saying how many, and the API was right to refuse. Since then the report also names the requests that failed.

- A review of the security found eight weak places, and each one that could be tested got a test: [security.md](security.md).

## What they do not show

- A program finds only a part of the accessibility problems. Nobody has used Meltemi with a screen reader for a whole booking yet.
- The 3D cabin and the globe are judged by eye. The tests use the flat cabin, which has the same seats.
- k6, the servers and the database share one computer, so the times would be different in a real deployment.
