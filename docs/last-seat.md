# Two passengers and the last seat

Maria and Nikos press the seat 14C at the same moment, and each of them reaches another instance of the API.
Nothing in the memory of the instances protects the seat. The protection is one atomic update in MongoDB.

~~~mermaid
sequenceDiagram
    autonumber
    actor Maria
    actor Nikos
    participant One as API instance 1
    participant Two as API instance 2
    participant DB as MongoDB

    par at the same moment
        Maria->>One: POST /flights/AT27081310/holds, seat 14C, key M1
        One->>DB: take 14C if it is free and the flight is on sale
    and
        Nikos->>Two: POST /flights/AT27081310/holds, seat 14C, key N1
        Two->>DB: take 14C if it is free and the flight is on sale
    end
    Note over DB: The two updates change one document, so MongoDB does them one after the other
    DB-->>One: changed
    One-->>Maria: 201, the seat is yours for ten minutes
    DB-->>Two: nothing matched, because 14C is held
    Two-->>Nikos: 409 SEAT_UNAVAILABLE

    Maria->>One: POST /payments, test card
    One-->>Maria: 201, the money is set aside
    Maria->>One: POST /bookings, key M2
    One->>DB: transaction: sell the seat, take the money, save the ticket, the key M2 and the news
    DB-->>One: saved
    One--xMaria: the answer gets lost
    Maria->>Two: POST /bookings again, the same key M2
    Two->>DB: is M2 already done?
    DB-->>Two: yes, ticket K7MQ2X
    Two-->>Maria: 201, ticket K7MQ2X

    Maria->>One: POST /bookings/K7MQ2X/cancel, key M3
    One->>DB: transaction: free the seat, give the money back, save the news
    DB-->>One: saved
    One-->>Maria: 200, cancelled
    DB-->>Two: change stream: this flight changed
    Two-->>Nikos: WebSocket: something changed
    Nikos->>Two: GET /flights/AT27081310/seats
    Two-->>Nikos: 14C is free again
~~~

When the hold ends before Maria pays, 14C counts as free at once, even before the cleanup has written it down.
A late confirmation or a late cleanup of the old hold changes nothing, because every update also asks for the id of the hold.

`TwoInstancesTests.oneHundredPassengersAndOneSeat` does the first half with 100 passengers, and `e2e/tests/last-seat.spec.ts`
does all of it in three browsers.
