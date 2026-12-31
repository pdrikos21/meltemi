# Meltemi

Flight booking system that never sells the same seat twice, even when 100 passengers press the last seat
at the same moment through two API instances.

Passengers search flights there and back to 63 cities on six continents, pick exact seats in a flat or a 3D cabin with the view from each window, hold them for ten minutes, pay for
all of them at once with a test card and get tickets that they can cancel one by one. Administrators run the timetable, and they can let the time of the airline pass 60 times as fast and watch every flight go through its stages. Everybody sees the aircraft on a live map and the flights on a split-flap board. A globe with pictures by NASA shows where it is day and night right now, and anybody can start a simulation that puts the sales under pressure. No real money moves anywhere.

The web app speaks English and Greek.

**Stack:** Java 21, Spring Boot 4, MongoDB 8, RabbitMQ 4, Redis 8, React 19, TypeScript, Tailwind CSS, Three.js.

## What it promises, and the test that proves it

| Promise | Test |
| --- | --- |
| 100 passengers, two instances, one last seat: one gets it and 99 hear that it is taken | `TwoInstancesTests.oneHundredPassengersAndOneSeat` |
| 220 simultaneous confirmations sell 220 different seats | `BookingApiTests.theWholeFlightIsSoldAtOnce` |
| The seats of a trip are all sold, or none of them is | `BookingApiTests.aTripIsSoldCompletelyOrNotAtAll` |
| A seat with more legroom costs the same in the cabin, the payment, the ticket and the refund | `BookingApiTests.aSeatWithMoreLegroomCostsTheSameEverywhere` |
| Every cancelled ticket gives back its own price, to the cent | `BookingApiTests.everyCancelledTicketGivesBackItsOwnPrice` |
| A repeated request returns the same ticket and never a second one | `BookingApiTests.aRepeatedConfirmationReturnsTheSameTicket` |
| When a confirmation fails halfway, nothing of it remains | `BookingApiTests.aFailedConfirmationLeavesNothingBehind` |
| A late request for an ended hold cannot touch the next passenger | `HoldApiTests.anEndedHoldNeverHurtsTheNextPassenger` |
| Many cancellations of one booking free one seat and give one refund | `BookingApiTests.onlyOneOfManyCancellationsGivesTheMoneyBack` |
| A flight leaves in the time of the airline, but a hold still ends after ten real minutes | `WorldApiTests.aFlightLeavesInTheTimeOfTheAirlineButAHoldEndsInRealTime` |
| While RabbitMQ is away people still book, and afterwards each of them hears about it once | `RecoveryTests.aBookingDoesNotNeedRabbitAndItsNewsArriveOnce` |
| News that always fail go to a queue of their own and do not stop the others | `RecoveryTests.newsThatAlwaysFailLeaveTheQueueForTheNextOnes` |
| Without Redis everything works, and only one question waits for it | `RecoveryTests.everythingWorksWhileRedisDoesNotAnswer` |
| A ticket passes the gate once, also with eight copies at the same moment | `GateApiTests.aTicketPassesTheGateOnce` |
| A ticket is used or refunded, but never both | `GateApiTests.aTicketIsUsedOrCancelledButNeverBoth` |
| The map shows the flights that are in the air, and no other | `WorldApiTests.theMapKnowsEveryFlightInTheAir` |
| Every flight goes through all thirteen stages, in order and after any delay | `FlightPlanTests.aFlightPassesEveryStageInOrder` |
| Whoever guesses a password locks only the own address, through any instance | `TwoInstancesTests.aGuesserDoesNotLockAPassengerWhoIsSomewhereElse` |
| The price never changes after a passenger took a seat | `TwoInstancesTests.thePriceNeverChangesUnderAPassenger` |
| A thousand people want one flight: it is sold exactly, and the others hear that it is full | `SimulationTests.aThousandPeopleAndOneFlight` |
| While the bank does not answer, nobody pays twice | `SimulationTests.theBankGoesAwayAndNobodyPaysTwice` |
| When everybody cancels twice at once, everybody gets the money back once | `SimulationTests.theAirportClosesAndEverybodyGetsTheMoneyBackOnce` |
| The card number reaches neither the database nor the log | `BookingApiTests.aPaidHoldBecomesATicket` |

The backend tests use real HTTP and a real MongoDB, RabbitMQ and Redis in containers.

## How it works

~~~mermaid
flowchart LR
    web[Web app] --> nginx[Nginx]
    nginx --> one[API instance 1]
    nginx --> two[API instance 2]
    one --> mongo[(MongoDB replica set)]
    two --> mongo
    one -. cache .-> redis[(Redis)]
    two -. cache .-> redis
    one <-. news .-> rabbit[[RabbitMQ]]
    two <-. news .-> rabbit
~~~

- **Hold:** all the seats of a flight live in one document. One atomic update checks the flight, the seat, the time
  and the limit of four seats, and takes the seat. An ended hold counts as a free seat at once.
- **Confirm:** one transaction saves the seats, the payment, the bookings, the key of the request and the events,
  also when the seats belong to different flights.
  When MongoDB stops one of two simultaneous transactions, it waits a short random time and tries again.
- **Repeat:** holds, confirmations and cancellations carry an `Idempotency-Key`, so the web app can safely ask again
  when an answer gets lost.
- **Live seats:** every instance listens to the change stream of MongoDB and tells its viewers over a WebSocket, also
  when the seat was taken through another instance. Without a connection, the web app asks every five seconds.
- **Notifications:** the event of a booking waits in an outbox until RabbitMQ confirms it. A listener turns it into one
  notification, also when the same event arrives twice.
- **Cache:** Redis keeps the timetable for the map, the boards and the start page. Prices and seats always come from
  MongoDB when somebody buys.
- **Scale:** everything that decides is in MongoDB. Sessions live there too, so any request can go to any instance.
  Without Redis or RabbitMQ the sales go on.
- **Two instances:** Nginx asks Docker which instances run. When one of them dies, the next request goes to the other.

The reasons behind these choices are in [docs/decisions.md](docs/decisions.md).

## Run everything with Docker

You need only Docker Desktop. Copy `.env.example` to `.env`, choose a password for the first administrator, and then:

~~~
docker compose up --build
~~~

Meltemi opens at http://localhost:8088. The first time takes some minutes, because Docker downloads the libraries.

### With two instances of the API

~~~
docker compose up --build --scale api=2
~~~

Press "Check again" at http://localhost:8088/status and the name of the instance changes. Stop one of them with
`docker kill meltemi-api-1`, and everything goes on with the other.

`node scripts/restart-check.mjs` does this and more by itself: it books with 60 passengers while it stops the instances,
MongoDB, Redis and RabbitMQ one after the other, and then compares every ticket. The last results are in
[docs/restart-check.md](docs/restart-check.md). It uses a database of its own and removes it at the end.

## Put it under pressure

http://localhost:8088/simulation needs no account. It has five scenarios, such as two travellers who press the last seat
together or a thousand bookings at once, and it shows every seat, answer and measurement while they happen.
At the end it reads the database and says whether Meltemi kept its promises.

The travellers are threads inside the API, and 48 of them act at the same moment while the others wait in line. They use
the same services and the same MongoDB as the web app, but not the network. The simulation has a database of its own and
exists only with `MELTEMI_DEMO=true`.

## Work on the code

You need Java 21, Node.js and Docker Desktop.

1. Settings: copy `.env.example` to `.env` and choose a password for the first administrator
2. MongoDB, Redis and RabbitMQ: `docker compose up -d --wait mongo redis rabbitmq`
3. API: `cd backend`, then `.\mvnw.cmd spring-boot:run` (`./mvnw spring-boot:run` on macOS and Linux)
4. Web app: `cd frontend`, then `npm install` and `npm run dev`

- Web app: http://localhost:5173
- System status: http://localhost:8090/api/v1/status
- Queues of RabbitMQ: http://localhost:15672 (user and password `meltemi`, if `.env` has no others)

With `MELTEMI_DEMO=true`, every start adds the sample flights that are missing for the next two weeks.

Create an account with a made-up passport such as `AB1234567`, and pay with one of these cards:

| Card | Result |
| --- | --- |
| 4242 4242 4242 4242 | Pays |
| 4000 0000 0000 0002 | Is declined |
| 4000 0000 0000 9995 | Has no money |

## Run the tests

- API: `cd backend`, then `.\mvnw.cmd test`. Docker must be running.
- Web app: `cd frontend`, then `npm run lint`, `npm test` and `npm run build`
- Texts: write them in English inside `t("...")` and add the Greek to `frontend/src/el.ts`. The cities are in `greekCities.ts`
- Map: `npm run map` makes `src/assets/map/world.json` again from the data of Natural Earth
- Globe: `npm run globe` makes the two pictures of the Earth again, from the originals in the npm package `three-globe`
- Photos: `npm run photos` brings the photo of every city from Wikimedia Commons. To change one, write the page number of another file in `scripts/photos.mjs`

## Where things are

| Folder | What it does |
| --- | --- |
| `backend/.../accounts`, `security` | Registration, sign-in, roles, closing and reopening an account |
| `backend/.../flights` | Timetable, search, prices, and where each flight is right now |
| `backend/.../world` | The time of the airline, which can pass faster than the real one |
| `backend/.../inventory` | Holds. The only code that changes the state of a seat |
| `backend/.../live` | Tells the viewers of a flight when something changed |
| `backend/.../payments` | The payment simulator |
| `backend/.../bookings` | Confirmation, cancellation, history, check-in and the gate |
| `backend/.../notifications` | Hears the news about bookings from RabbitMQ and tells the passengers |
| `backend/.../simulation` | The scenarios, their travellers, the measurements and the audit at the end |
| `backend/.../cache` | Shared answers in Redis, and what happens without it |
| `frontend/nginx.conf` | The door to the web app and to every instance of the API |
| `scripts` | The check that restarts everything while passengers book |
| `frontend/src/pages` | One folder or file for each screen |

## Photos

The photos come from Wikimedia Commons under free licences, mostly CC BY-SA. They are not covered by a licence of this code.
The page `/credits` and `frontend/src/assets/photos/credits.json` name every photographer, licence and source.
The pictures of the Earth on the globe are by NASA, which allows everybody to use them and asks to be named: Blue Marble for the day and Black Marble for the night.

## What it does not do yet

- There are no load measurements over the network yet. k6 will provide them.
