# Decisions

Why Meltemi is built the way it is. Newest first.

## Limits count per address, and a success takes its attempt back

A limit for each account alone stops somebody who tries many passwords on one account, but not somebody who tries one password on
many accounts. So every sign-in also counts for its address. A success takes its own attempt back, otherwise an office behind one
address would lock itself out by working. New accounts and simulations have limits per address too, because they cost
nothing and need no password.

## An API outside of Docker listens only on its own computer

The limits believe the address in `X-Forwarded-For` when the request comes from a private network, because that is where Nginx is.
An API that everybody in the same network could reach directly would believe an invented address too. In Docker the API has no port
of its own, so there it may listen on every interface.

## The graphs show how busy it is, and never what was sold

Every instance counts in its own memory and starts again from zero, so Grafana can say "about 40 tickets a second" and not "3,281 tickets".
The exact number is in the database. A confirmation that is repeated with the same key counts once, and the passengers of a simulation do not count.
Prometheus gets how many answers were faster than certain limits. These can be added up for two instances, but two medians cannot.

## Nobody outside can read the measurements

The API gives them without a password at `/actuator/prometheus`, and they contain no names and no codes of tickets. Nginx forwards only `/api`,
so the address exists only inside of Docker, where Prometheus is. Grafana and Prometheus open their ports only for the own computer.
They start only when somebody asks for them, because Meltemi does not need them.

## Speed is reported, correctness is required

The load test writes how fast the answers came, but no number of milliseconds makes it fail: that depends on the computer.
It fails when one answer was unexpected, when a repeated confirmation gave a second ticket or when a ticket has no seat of its own.
A 409 means that somebody else was faster. It is a right answer, so it is counted apart from the mistakes.

## The browser tests bring their own Meltemi

They run against the same containers that docker compose starts, with an empty database and a new password for the administrator.
So they also test Nginx, the cookies, the WebSocket and the queue, and they never touch the bookings of the normal project.
A test that needs a flight of today adds one as an administrator, because the sample flights start tomorrow.

## The sun on the globe is calculated

The place that has the sun above it follows from the time alone, so nobody has to ask a service for it. The short formulas of the Astronomical Almanac are right to about a hundredth of a degree, and `sun.test.ts` compares them with known sunrises.
The globe uses the time of the airline. When an administrator lets it pass fast, the shadow of the night moves too.

## The globe is an extra, and the text beside it is complete

The library and the pictures of the globe are about half a megabyte, so they arrive only when somebody comes near them on the page. The globe draws a new picture only when something moved, which keeps the battery of a laptop calm.
The name, the clock and the light of a city stand beside it as text, with real buttons. Without a graphics card, or when the picture breaks, nothing is missing except the picture.
It travels by itself, but one button stops it, and it never starts for people who asked their device for less movement.

## A simulation uses the real code in a database of its own

A copy of the rules only for the demonstration would prove nothing about Meltemi. So the travellers of a simulation call the same services as the web app.
Every thread that works for a simulation carries a mark, and `Databases` gives it the database `meltemi_simulation`. All of Spring Data asks there, also inside a transaction, so no service knows about simulations and none can forget them.
Spring Boot opens no connection to MongoDB when it finds a `MongoDatabaseFactory` of the application. So `DatabasesConfiguration` is an auto-configuration of its own, which runs after the connection exists and before the rest of Spring Data.
Before every simulation that database is deleted. The name is written out in the code, so a missing mark cannot delete the real one.

## The audit reads the database, not the counters

The counters of a simulation come from the same code that could be wrong. So at the end the seats, the tickets and the payments are read again and compared with each other.
A broken promise appears in red on the page, exactly as a kept one appears in green.

## Everybody may start a simulation, but only one runs

It is a demonstration, so a visitor needs no account. In exchange there is nothing to choose except the scenario, the sizes are fixed, and one atomic update makes sure that only one runs on all the instances together.
It takes at most 48 connections to MongoDB, fewer than the pool has, so real passengers always find a free one. Without the demo it does not exist.

## Nginx never sends a booking twice by itself

When an instance is gone, Nginx gives the request to the next one. It does this with a POST only if no instance has received it yet.
When an instance dies in the middle of a request, nobody knows whether the booking was saved. The web app gets an error and repeats the request with the same `Idempotency-Key`, and only the API can tell whether it is the first time.

## Any instance can answer any request

Nginx takes the instances in turn and does not remember who talked to whom. Sessions, holds and the counters of wrong passwords are in MongoDB.
So an instance can disappear at any moment, and nobody has to sign in again.

## Only Nginx says where a visitor is

Behind Nginx every request comes from Nginx, so it writes the real address into a header and throws away what the visitor wrote there.
Without this, all the visitors would share ten attempts for a password, or somebody could invent a new address for every guess.

## The data of MongoDB are in a volume of Docker, not in a folder

The database writes many small files and needs the locks of Linux. A folder of Windows gives it neither fast nor safely, and a volume survives a new container in the same way.
`scripts/restart-check.mjs` replaces the container and checks that the bookings are still there.

## The news about a booking wait in an outbox

A booking and its event are saved in one transaction. A job sends the events to RabbitMQ and marks each one after RabbitMQ has confirmed it. So no booking waits for RabbitMQ, and no event is lost while it is away.
Sending inside the booking would be simpler, but then a broken RabbitMQ would stop the sales, or a rolled back booking could still send its news.
An instance claims an event for 30 seconds before it sends it, so two instances do not send the same one. When that instance dies, another one takes the event after the 30 seconds.

## The same news can arrive twice, but nobody is told twice

An instance can stop after it has sent an event and before it has marked it. Then the event is sent again, and no broker can prevent that.
So the id of a notification is the id of its event, and MongoDB refuses the second one.
A message that fails four times goes to the queue `meltemi.notifications.failed`, where a person can look at it. The messages behind it go on.

## Redis keeps the timetable, and never a seat

The map, the boards and the start page ask for the same data again and again, so one minute of flights and ten seconds of offers are kept in Redis for all the instances. A change by an administrator removes them at once.
The search for a day reads MongoDB every time. It needs one or two flights that an index finds at once, and it shows the price and the free seats, which must be right.

## Redis may disappear at any moment

A question to Redis waits half a second at most. After a failure nobody asks it for 30 seconds, because otherwise every request would wait first. MongoDB answers in the meantime.
This is why the cache is a small class and not only the `@Cacheable` of Spring, which would ask a sleeping Redis every time.
The health check ignores Redis and RabbitMQ, because an instance without them still sells seats. The status page shows them.

## A ticket passes the gate with one atomic update

The update marks the ticket as used and checks in the same moment that nobody has used or cancelled it. So of two people with the same QR code only one gets on board, at any gate and through any instance.
Every scan has an id. When the answer gets lost and the gate asks again with the same id, it hears "on board" again and not "already used".
A cancellation checks in its own update that the ticket is unused. So a ticket is used or refunded, but never both.

## The QR code opens a page, and only a gate uses the ticket

The code holds an address with a random token, so any phone can check a ticket. Opening it changes nothing, because a passenger who tries the own code must not lose the flight.
Only an administrator at the gate of a flight uses the ticket. The camera reads the code inside the browser, and no picture leaves it.

## The sale ends 45 minutes before the departure of the timetable

The gate closes 15 minutes before the departure. Whoever buys the last seat still needs the time to check in and to walk there.
A delay does not open the sale again, but it moves the boarding, the end of the check-in and the last moment for a cancellation.

## The map moves the aircraft, not the API

The API sends the moments when a flight takes off, stops climbing, starts to descend and lands. The browser calculates the place, the altitude and the speed from them, sixty times a second when the time is fast.
So the aircraft move smoothly, and nobody has to send their places all the time. A WebSocket would only repeat what the browser can calculate.
The way is the sum of the speed, so an aircraft reaches its airport exactly when its flight lands.
The flights are read again every 15 seconds, or every 2 when the time is fast, because an administrator can delay one of them.

## The live flights need no account

A departures board hangs on the wall of an airport, so everybody may read it. It says nothing about passengers, seats or money.

## The airline has its own time

The clock of the airline can pass 10 or 60 times as fast, so somebody sees a flight board, leave and land within minutes.
Only the questions about a departure use it. A hold still ends after ten real minutes, because a person does not pay faster when the time is fast.
The database keeps one real moment, the time of the airline at that moment and the speed. Every instance calculates the same time from these three values. Nothing ticks, so a restart loses nothing.
An instance learns of a new speed within a second. The airline can be seven days ahead at most, so fast time cannot fill the database with flights.

## The stage of a flight is calculated, never saved

Check-in, boarding, in the air, landed: all thirteen stages follow from the timetable, the delay and the time of the airline.
No job moves the flights from stage to stage. So no job can stop, run twice or disagree with the job of another instance.
About one flight in six is late. A hash of its code decides it, so every instance gives the same answer without saving it, and it is known three hours before the departure.
Only what an administrator decides is saved on the flight: a delay or another gate.
At the hub every city has a gate of its own, so the timetable cannot put two flights at one gate.

## Athens is the hub

Every flight of the sample timetable starts or ends in Athens, so 63 cities need 126 routes and not thousands.
Whoever searches from Tokyo to Paris hears that. Journeys with a connection would need a search over pairs of flights.

## The duration chooses the aircraft

Flights of up to six hours have 220 seats and one aisle. Longer ones have 300 seats and two aisles.
Nobody chooses it by hand, so a flight to Sydney can never end up with the small cabin, and older flights keep the seats that they have.
A letter means the same place in both: C is always at an aisle. The large cabin therefore has no B and no F, as in real airlines.

## Two routes can want the same code

A code has only the first letters of the two cities and the hour, so Athens to Paris and Athens to Prague would share one.
The sample routes with equal letters leave in different hours, and a test counts that no flight is missing.
An administrator who picks a taken hour gets a clear message, because the unique index refuses the second flight.

## Sixty names do not fit on the world

A name on the map appears only when it covers neither another name nor another dot. The rest wait for a closer look.
The list beside the map always has every city.

## A free seat is enough for the map

The map asks for the best price of every city, which means hundreds of flights from Athens.
MongoDB stops at the first free seat of a flight and does not count the others, because the map shows no numbers of seats.

## The basket is the list of holds

There is no separate basket that could disagree with the seats. Whatever a passenger holds, on any flight, is what the next payment covers.
It lives in the database, so it survives a closed browser and is the same on a phone and a laptop.
Every seat keeps its own ten minutes, and the page counts down to the first one that ends. When it ends, the others stay.

## A trip is sold completely, or not at all

One transaction takes every seat, even on two flights, so nobody ends up with a flight there and no way back.
A payment remembers its holds and works only for exactly those. MongoDB stops one of two buyers who want the same flights in a
different order, and that one tries again.

## A trip is a mark on its tickets

Each ticket keeps its own code, QR code and cancellation, because people miss or cancel one flight and not the whole journey.
A trip is only the code of its first ticket, written on all of them. A separate document would repeat what the tickets already say.
The payment counts what it gave back, so three refunds can never be more than was paid.
Older tickets become trips of one ticket at the next start.

## A return is a second search

The API does not know about returns. The web app remembers the day in the address and searches the other way round.
So two passengers can fly there and only one of them back, and every rule about seats exists once.

## The English text is the key of its translation

The screens say `t("Choose your seat")`, so they stay readable, and English needs no list of its own.
The Greek texts are one typed file. A text without a translation does not compile, and a test finds translations that nobody uses.
i18next does the lookup. The Greek file and its font arrive only for people who read Greek.

## One line translates every screen

Only `App` listens for a change of the language, and React draws everything below it again.
That works because no component here is wrapped in `memo`. Whoever adds one must read the language inside it.
Forms keep what somebody has typed, and the messages of the forms change too, because they stay in English until they are shown.

## The API speaks codes, not sentences

The answers of the API carry codes such as `SEAT_UNAVAILABLE`, so the backend did not change for a second language.
City names are the exception. They arrive in English and the web app translates them.

## The database tells the instances what changed

Every instance listens to the change stream of the flights, so it hears about a seat that was taken through another instance.
MongoDB already runs as a replica set for the transactions, so this needs no Redis and no message broker.
The code that changes a seat knows nothing about viewers, and nobody can forget to tell them.
When the stream breaks, the instance opens a new one and tells every viewer to look again.

## The live message carries no data

The WebSocket says only "changed", and the web app reads the seats with the usual request.
So the rules about who may see what live in one place, and a socket that outlives its session gives nothing away.
The price is one more request per viewer. At most one message leaves every 0.3 seconds for a flight, however many seats change.
Server-Sent Events would be enough for one direction, but over HTTP/1.1 a browser allows only six of them for all of its tabs.

## A socket must come from our own page

A browser sends the session cookie also when another site opens the socket, and the CSRF token does not protect a GET.
So the API compares the Origin with its own address. A proxy in front of it must therefore pass on the original host.

## Good news passes, problems stay

A message that something worked appears in a corner for six seconds and does not move the page.
It lives outside of the screens, so it survives the step from a form to the next page. It is forty lines of our own instead of a library.
Errors and instructions never use it. They stay beside the field or the button until the person has dealt with them.

## Signing out belongs to the frame of the page

The account is forgotten only when the start page is already there.
A moment earlier, a protected page would still be open, and it would send the person to the sign-in form.
That needs somebody who outlives the page, so the layout signs out and every button only asks it.

## The email starts hidden

People open their account page beside others, or share their screen. One button shows the whole address.
It protects from curious eyes, not from attackers: the address is still in the answer of the API.

## The administrator's numbers come from the timetable

The overview adds up the list that the timetable already loads, so the two can never disagree.
The value of the sold seats is exact, because the price of a flight is fixed from its first passenger.
With thousands of flights the sums would move into MongoDB.

## The map belongs to us

The coast comes from Natural Earth, which is in the public domain. `npm run map` makes it lighter and keeps the Greek islands in detail.
So the map needs no service, no key and no account, and it has the colours of Meltemi.
A screen reader skips the drawing, because the list beside it has the same cities as real buttons. The list also works without WebGL.
A route is the shortest way over the earth, so the flight to Los Angeles passes near Greenland. Real flights are a little longer.

## A screen arrives when somebody opens it

The start page does not carry the code of the map, the plane and the administration.
Only the map library is larger than 500 kB, and it waits until somebody opens the map.

## The QR code is a secret, the booking code is not

A booking code has six letters, because people read it over the phone. The QR code holds 128 random bits instead.
Whoever scans it needs no account and learns only what the gate needs: valid or not, the flight, the seat and "Maria P.".
There is no booking code, no passport and no full name in that answer, because people post photos of their tickets.
Tickets from before the QR code get their token when the application starts.

## The browser makes the PDF

The ticket is drawn with text and squares, not as a picture, so it can be searched and stays sharp on paper.
The library and its font arrive only with the first download. The font is our own, because the built-in ones cannot write Greek names.

## The plane is a drawing, the seats are buttons

The body, the wings and the exits are SVG and CSS that screen readers skip. Every seat is an HTML button with a small SVG inside.
So the keyboard, the focus and the names of the seats work like everywhere else, and the arrow keys walk through the cabin.
Each state has its own sign as well as its own colour: a tick, a cross or a dashed edge.

## The 3D cabin is a second view, not a second cabin

Both views get the same seats and call the same function when somebody chooses one, so a rule of the holds exists only once.
A canvas means nothing to a keyboard or a screen reader. The flat map stays in the page behind it, invisible, and the camera follows its focus.
All seats are drawn in a few calls (`InstancedMesh`), all labels share one picture, and a frame is drawn only when something moves.
The library arrives only when somebody opens the 3D view. A device without a graphics card never sees the switch.
When the picture is lost, the flat map takes its place and the held seats stay held.
A phone starts with the flat map, because a seat there is easier to hit with a finger.

## A seat has a price, and only the flight knows it

A seat behind an emergency exit costs 18 euros more, or 45 on a long flight. `Flight.priceCentsOf` is the only place that adds it up.
The cabin, the payment, the ticket and the refund all ask there, and the browser only shows what the API answered.
Which rows those are belongs to the aircraft and not to each saved seat, so the flights of the database needed no change.
The lowest price of a flight looks at its free seats. When only seats with more legroom are left, the search shows their price.

## The view from a seat is calculated, not a photo

The window, the wing and the seats around stand where they are on the plan of the cabin, so row 17 sees the wing from above and row 30 from behind.
The light follows the local hour of the departure. The sky and the clouds are two small programs of the graphics card, and nothing is downloaded.

## A day never shows a price that nobody can buy

The strip of days and the list of flights use the same query, so both skip full, archived and departed flights.
A day belongs to the clocks of the origin. A flight at 01:00 in Athens counts for that day, although UTC still shows the one before.
When the prices do not arrive, the days still work without them.

## Every photo keeps the name of its photographer

`scripts/photos.mjs` lists one file of Wikimedia Commons for each city. It writes the photo and its credit together, so neither exists alone.
It stops when a licence does not let everybody use and change the photo, and a test checks that every airport of the API has both.
The photos are in Git. Nobody needs the network to build, and a file that disappears from Commons stays here.
The script waits between downloads and slows down when Commons asks for it. A stopped run continues where it was.
Each photo has two sizes. A card loads the small one, and only when somebody scrolls near it.

## Movement is optional

Every animation is off for people who ask their device for less motion. No information depends on an animation.

## Instances share nothing but MongoDB

Any request can go to any instance. Sessions, holds, repeated requests and sign-in attempts all live in the database.
No lock in the memory of one instance protects a seat, because a second instance would not see it.
The tests start two instances and let 100 passengers press the same seat at the same moment.

## A cancellation needs the hold that bought the seat

A sold seat remembers the hold that became its booking. A cancellation frees the seat only while that hold is still there.
When two cancellations arrive together, one finds it and the other does not, so there is one free seat and one refund.
A late repetition cannot touch the next passenger. Bookings can be cancelled until the flight departs.

## A confirmation is one transaction

The seat, the payment, the booking, the Idempotency-Key and the news for other systems are saved together or not at all.
Confirmations of one flight meet on the same document, so MongoDB may stop some of them.
They wait a short random time and try again, and each attempt first looks if an earlier one was already saved.

## The card number stops at the simulator

Only the payment endpoint reads it, compares it with three public test numbers and forgets it.
The booking gets a payment id. The money is only set aside until then, so a payment that comes too late is given back.
A payment works once, for one hold of one person, and its amount comes from the flight.

## A closed account keeps its bookings

People can close an account and still take the flight that they paid for.
The bookings are there again when they open the account with their code.

## Without a live connection, the seat map asks every five seconds

The map repeats its question while the tab is visible, and right after a hold of the passenger ends.
With a live connection it asks every thirty seconds, in case the connection died without telling anybody.
It may be a few seconds old, and that is fine: the API decides who gets a seat, never the map.
The countdown follows the clock of the server, so a wrong clock on a phone cannot promise more time.

## A hold is one atomic update, not a transaction

Holding a seat is the busiest moment of the system, and all the seats of a flight live in one document.
A single update waits for its turn inside MongoDB. Transactions on the same document would fail and start again.
The filter of the update checks everything: the flight, the seat, the time and how many seats the person already holds.

## A repeated request returns the first answer

Every hold starts by writing down its key together with a fixed hold id and end time.
When the answer gets lost and the web app asks again, it finds the same hold and does not get ten more minutes.

## A day belongs to the airport of departure

Flights are stored as exact moments, and a search for a date covers midnight to midnight at the origin.
With UTC days, a flight that leaves Athens at 01:00 would appear under the previous date.

## Attempts are counted before the password is checked

Counting only the failures afterwards would let a hundred simultaneous guesses pass before the first one is counted.
The counter lives in MongoDB, so two API instances share it, and a successful sign-in clears it.
It belongs to one account and one address together, so nobody can lock another person out from a different place.

## Sessions live in MongoDB

Two API instances must agree on who is signed in, so a session cannot stay in the memory of one of them.
Redis would work too, but in this system Redis is only a cache: when it stops, people must still be able to book.
Compared with a JWT, a stored session can be ended at once, for example after a password change.

## A temporary password gives no role

An administrator who still has the first password gets no ADMIN role at all.
Every new admin endpoint is therefore closed to that account by default, without a check that somebody could forget.

## Seats are part of the flight document

MongoDB changes one document atomically, so a single update can check and change both the price and the seats.
The cost: all bookings of one flight write to the same document, so simultaneous transactions can conflict and need a retry.

## The demo is a part of the web app and not a second one

GitHub Pages is free and always awake, but it cannot run Java or a database. Free servers for them fall asleep, and the
first visitor would wait for a minute. So the demo answers inside of the page, behind the same two functions that usually
talk to the API. Every screen is the real one, and a new screen appears in the demo without extra work.
The cost: the most important rules exist twice, in Java and in TypeScript. Tests compare the parts that are lists and
formulas, and the browser tests of the demo cover the rest. The demo never proves that the real sales are safe. Only the
tests with MongoDB and many passengers do that, and the page says so.

## The writes of a flight wait before they reach MongoDB

The first run on the small computers of GitHub found this: with a thousand people on one flight, the sales stood still
for more than a minute.
MongoDB lets only so many writes work at the same time. It starts with as many as the computer has processors, but at
least four, and changes the number while it runs. A write that meets an open transaction pauses and tries again. It keeps
its place during the pause, and afterwards it often gets a place before somebody who has waited longer. With 48 people on
one flight and only a few places, the transaction that everybody waited for got none itself, until MongoDB gave it up.
Now an instance sends the changes of one flight one after the other, see `FlightTurns`. They could not happen together
anyway. This is only a queue: the conditions in MongoDB still decide who gets a seat, also between two instances.
`SmallDatabaseTests` and the tests of the simulation run with five places, so they find this on every computer.
The cost: a slow write of a flight holds up the others of the same flight in the same instance. And two instances have two
queues, so one write of each can still wait in MongoDB for every busy flight.
