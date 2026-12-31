# How the data flows

A passenger books one seat. The numbers show the order.

~~~mermaid
flowchart TB
    web["Web app in the browser"]
    nginx["Nginx"]
    subgraph api["API, one or more instances"]
        inventory["Inventory: holds"]
        payments["Payments: test cards"]
        bookings["Bookings: tickets"]
        live["Live seats"]
        publisher["News publisher"]
        listener["Notifications"]
    end
    subgraph mongo["MongoDB, the only place that decides"]
        flights[("flights, with their seats")]
        paid[("payments")]
        tickets[("bookings, request keys")]
        outbox[("outbox")]
        told[("notifications")]
    end
    redis[("Redis: copies of the timetable")]
    rabbit[["RabbitMQ"]]

    web -->|"every request"| nginx --> api
    inventory -->|"1. take the seat"| flights
    payments -->|"2. set the money aside"| paid
    bookings -->|"3. seat, money, ticket and news, all in one transaction"| tickets
    bookings --> flights
    bookings --> paid
    bookings --> outbox
    outbox -->|"4. read what waits"| publisher
    publisher -->|"5. send, and wait for the confirmation"| rabbit
    rabbit -->|"6. at least once"| listener
    listener -->|"7. saved only once"| told
    flights -->|"change stream"| live
    live -->|"WebSocket: something changed"| web
    api <-->|"map, boards and offers"| redis
~~~

- **MongoDB decides everything.** A seat is free, held or sold only because its flight document says so. The other two
  services make Meltemi faster or tell people about it, and the sales go on without them.
- **The card number never leaves the payments.** They compare it with the public test numbers and keep its last four digits.
- **The message to RabbitMQ has no name and no passport,** because messages are copied and stay in more places.
- **The WebSocket says only that something changed.** The web app asks for the seats again, so every person gets the
  answer that this person may see.
- **A simulation follows the same arrows** into a database of its own, without RabbitMQ, Redis and Grafana.
