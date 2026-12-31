# The API

Everything starts with `/api/v1`. Bodies and answers are JSON. A session is a cookie, and every request that changes
something sends back the token of the cookie `XSRF-TOKEN` in the header `X-XSRF-TOKEN`.

Every refusal has the same shape, a code and the names of the fields that are wrong:

~~~json
{"code":"SEAT_UNAVAILABLE","fields":["seat"]}
~~~

## Refusals that every address can give

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_FAILED` | A value is missing or wrong. `fields` names it |
| 400 | `IDEMPOTENCY_KEY_REQUIRED` | A hold, a confirmation or a cancellation came without an `Idempotency-Key` of 8 to 100 letters, digits, `-` or `_` |
| 401 | `NOT_SIGNED_IN` | There is no session, or it has ended |
| 403 | `FORBIDDEN` | The account may not do this, or the token of the page is missing |
| 409 | `IDEMPOTENCY_KEY_REUSED` | The same key came again with another request |
| 429 | `TOO_MANY_ATTEMPTS` | Too many attempts in a quarter of an hour |
| 503 | `BUSY` | A transaction could not finish within 20 seconds. Asking again with the same key is safe |

## Accounts

| Request | Needs | Success | Refusals |
| --- | --- | --- | --- |
| `POST /auth/register` | `email`, `username`, `fullName`, `password` with 8 characters and a digit, `passport` like `AB1234567` | 201, the account | 409 `EMAIL_TAKEN`, `USERNAME_TAKEN`, `PASSPORT_TAKEN` |
| `POST /auth/login` | `login` (email or username), `password` | 200, the account | 401 `INVALID_CREDENTIALS` |
| `POST /auth/logout` | | 204 | |
| `GET /auth/me` | | 200, the account | |
| `POST /auth/change-password` | `currentPassword`, `newPassword` | 200. Every other session ends | 400 `WRONG_PASSWORD`, `SAME_PASSWORD` |
| `POST /accounts/me/deactivate` | `password` | 200, a `code` that opens the account again once | 400 `WRONG_PASSWORD` |
| `POST /accounts/reactivate` | `passport`, `code` | 204 | 401 `REACTIVATION_FAILED` |

## Flights, for passengers and administrators

| Request | Needs | Success |
| --- | --- | --- |
| `GET /airports` | Nothing, also no account | 200, every airport with its city, place and time zone |
| `GET /flights?from=ATH&to=SKG&date=2027-08-13` | The day as the clocks at the origin show it | 200, the flights with free seats and the lowest price |
| `GET /flights/days?from=ATH&to=SKG&start=2027-08-11&days=5` | 1 to 31 days | 200, the lowest price of each day, `null` for a day without seats |
| `GET /destinations?from=ATH` | | 200, where one can go in the coming weeks, the cheapest city first |
| `GET /flights/{code}/seats` | | 200, every seat as `FREE`, `MINE`, `HELD` or `BOOKED`, and the own holds with their end |

## A booking, step by step

| Request | Needs | Success | Refusals |
| --- | --- | --- | --- |
| `POST /flights/{code}/holds` | `seat`, and an `Idempotency-Key` | 201, `holdId`, `seat`, `expiresAt` ten minutes later | 409 `SEAT_UNAVAILABLE`, `TOO_MANY_HOLDS` (four on one flight), 404 `FLIGHT_NOT_FOUND` |
| `GET /holds` | | 200, everything that the passenger holds, by flight | |
| `DELETE /holds/{holdId}` | | 204, also when the hold has already ended | |
| `POST /payments` | `holdIds`, `cardNumber` (a test card) | 201, `paymentId`, `cardLast4`, `amountCents` | 400 `TEST_CARD_REQUIRED`, 402 `CARD_DECLINED`, `INSUFFICIENT_FUNDS`, 409 `HOLD_ENDED` |
| `POST /bookings` | `paymentId`, `tickets` with a `holdId` and a `passenger` (`fullName`, `passport`) each, and an `Idempotency-Key` | 201, the tickets. The same key again gives the same tickets | 409 `HOLD_ENDED`, `ALREADY_BOOKED`, `PAYMENT_NOT_VALID` |
| `GET /bookings?destination=SKG&sort=newest` | Both are optional. `sort` is `newest` or `oldest` | 200, the own tickets | |
| `GET /bookings/extremes` | | 200, the cheapest and the most expensive ticket | |
| `GET /bookings/{code}`, `GET /bookings/trips/{tripCode}` | | 200, one ticket, or all that were bought together | 404 `BOOKING_NOT_FOUND`, also for the ticket of somebody else |
| `POST /bookings/{code}/check-in` | | 200, the ticket | 409 `CHECK_IN_NOT_OPEN` |
| `POST /bookings/{code}/cancel` | An `Idempotency-Key` | 200, the ticket. The seat is free and the price is given back | 409 `ALREADY_CANCELLED`, `GATE_CLOSED`, `FLIGHT_DEPARTED`, `ALREADY_BOARDED` |
| `GET /notifications`, `POST /notifications/read` | For the second one `ids` | 200, the latest twenty. 204 | |
| `GET /flights/{code}/live` | A WebSocket from our own page | The text `changed` whenever a seat of the flight changes | 401, 403 |

## For everybody, without an account

| Request | Success |
| --- | --- |
| `GET /status` | 200, what works: the API and its instance, MongoDB, Redis, RabbitMQ. 503 without MongoDB |
| `GET /world` | 200, the time of the airline and its speed |
| `GET /flights/airborne` | 200, every flight in the air, with the moments of its stages |
| `GET /flights/{code}/status` | 200, the stage, the gate and the delay of one flight |
| `GET /airports/{airport}/departures`, `/arrivals` | 200, the board of an airport for the next twelve hours |
| `GET /boarding/{token}` | 200, whether the ticket of a QR code is good. 404 `TICKET_UNKNOWN` |
| `GET /simulation`, `POST /simulation` with a `scenario` | 200 or 204, the last run. 202, a new one. 409 `SIMULATION_RUNNING`, 404 `SIMULATION_OFF` |

## For administrators

| Request | Needs | Success | Refusals |
| --- | --- | --- | --- |
| `GET /admin/flights` | | 200, every flight that has not departed, with its sold and held seats | |
| `POST /admin/flights` | `origin`, `destination`, `departure` (local time at the origin), `durationMinutes`, `priceCents` | 201, the flight | 409 `FLIGHT_CODE_TAKEN` |
| `PATCH /admin/flights/{code}/price` | `priceCents` | 200 | 409 `SEATS_TAKEN` |
| `DELETE /admin/flights/{code}` | | 204, the flight leaves the timetable | 409 `SEATS_TAKEN` |
| `PUT /admin/flights/{code}/operations` | `delayMinutes` up to 300, `gate`. `null` lets the airline decide | 200 | 409 `FLIGHT_DEPARTED` |
| `GET /admin/flights/{flight}/passengers` | | 200, who is expected at the gate | |
| `POST /admin/flights/{flight}/boarding` | `ticket` (the token of the QR code, or the code of the booking), `scanId` | 200, `BOARDED`, `ALREADY_BOARDED`, `NOT_CHECKED_IN` and more | 404 `TICKET_UNKNOWN` |
| `GET /admin/reports` | | 200, sales and refunds since the first day, and how full the coming flights are | |
| `PUT /admin/world`, `DELETE /admin/world` | `speed`, for example 60 | 200, the new time. `DELETE` returns to the real one | |
| `POST /admin/users` | `fullName`, `email` | 201, with a temporary password that is shown once | 409 `EMAIL_TAKEN` |
