# Decisions

Why Meltemi is built the way it is. Newest first.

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
