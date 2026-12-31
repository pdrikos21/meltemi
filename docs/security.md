# Security

What protects Meltemi, what a review of the whole code on 31 December 2026 found, and what is still open.
The review went through every endpoint, the settings of Nginx, Docker and Spring, and the libraries.

## What the review found, and what changed

| Found | How bad | What changed | Shown by |
| --- | --- | --- | --- |
| One address could try one common password on every account. The limit counted each account apart | High | A second limit: 150 sign-in attempts from one address in a quarter of an hour, for all accounts together | `AuthApiTests.oneAddressCannotTryACommonPasswordOnEverybody` |
| Changing the password and closing the account ask for the current password, and nobody counted the wrong ones. Whoever found an open screen could try without end | High | Ten attempts in a quarter of an hour, counted together for both | `DeactivationApiTests.anOpenScreenIsNoPlaceToTryPasswords` |
| One address could create accounts without end. Each account holds four seats on every flight for free, and the form says which emails and passports are taken | High | 40 new accounts from one address in a quarter of an hour, `MELTEMI_REGISTRATIONS` | `RegistrationLimitTests` |
| Anybody could start the simulation again and again, and each one keeps every processor busy | Medium | 20 starts from one address in a quarter of an hour | `SimulationTests.oneAddressStartsOnlySoManySimulations` |
| The pages had no rules for the browser. A script that somebody smuggled in could have loaded code from anywhere and sent data away | Medium | `frontend/security-headers.conf`: scripts, pictures and connections only from our own address, no frames, no sniffing of types, the camera only for our own pages | `e2e/tests/visitor.spec.ts`, and the browser tests fail when the browser refuses anything |
| An API that runs outside of Docker listened on the whole network. A neighbour could read the measurements and invent the address in `X-Forwarded-For`, which the limits trust | Medium | It listens only on the own computer. In Docker, where it has no port of its own, `SERVER_ADDRESS` opens it for Nginx | `application.properties` |
| A hold wrote the name of the seat down before anybody looked at it, with any length | Low | At most four characters | `InventoryController.HoldBody` |
| Nobody would have heard about a library with a known problem | Low | Dependabot asks every week, for Maven, npm, Docker and the actions. `npm audit` found nothing on the day of the review | `.github/dependabot.yml` |

## What was already there

| Danger | Protection | Shown by |
| --- | --- | --- |
| Somebody reads or changes the booking of another person | The owner is a part of every query. A foreign code gets the same answer as one that does not exist | `BookingApiTests.onlyTheOwnerCancelsAndOnlyBeforeDeparture` |
| A passenger calls what only administrators may | Everything under `/api/v1/admin` needs the role, and a temporary password gives no role at all | `AdminApiTests.onlyAdministratorsManageFlightsAndAccounts` |
| Somebody guesses a password | Ten attempts for one account from one address, counted in MongoDB for all instances before the password is checked | `TwoInstancesTests.aGuesserDoesNotLockAPassengerWhoIsSomewhereElse` |
| The answer tells whether an account exists | A wrong password and an unknown account give the same answer after the same work | `AuthApiTests.aWrongPasswordAndAnUnknownAccountGiveTheSameAnswer` |
| A stolen database gives the passwords away | bcrypt, with the name of the method in every hash | `AccountSetupTests.createsOneAdminWithAHashedTemporaryPassword` |
| Another site uses the session of a passenger | The cookie is `HttpOnly` and `SameSite=Lax`, every changing request needs a token, and a WebSocket opens only for our own pages | `AuthApiTests.refusesARequestWithoutTheCsrfToken`, `TwoInstancesTests.onlyOurOwnPagesOpenTheSocket` |
| A session stays alive on a lost device | A new password ends every other session, and closing the account ends all of them. Sessions live in MongoDB, so this is true at once on every instance | `DeactivationApiTests.closesTheAccountEverywhereAndOpensItAgainOnce` |
| The browser sends a price | The amount comes from the flight, and a payment works once, for the holds of one person | `BookingApiTests.aSeatWithMoreLegroomCostsTheSameEverywhere` |
| Personal data end up in a log, a message or a graph | Requests hide their content from logs, messages carry no name and no passport, a ticket shows the last three characters of the passport, and the measurements have no names | `BookingApiTests.aPaidHoldBecomesATicket`, `TwoInstancesTests.prometheusHearsAboutEverythingOnce` |
| Somebody guesses a ticket at the gate | The QR code holds a long random token from a secure generator, and it shows the name only in short | `BookingApiTests.everybodyWithTheQrCodeCanCheckTheTicket` |
| An error tells too much | Every refusal is a short code. No stack trace and no value of a field leaves the API | `AdminApiTests.namesTheFieldsThatNeedACorrection` |
| Somebody reaches the database | MongoDB, Redis, RabbitMQ, Prometheus and Grafana open their ports only for the own computer. The API runs as a user without rights, and its measurements never pass Nginx | `e2e/tests/security.spec.ts` |

## What is still open

A deployment has to decide these first:

- **HTTPS.** The session cookie has no `Secure` mark yet, and the pages do not ask browsers to stay on HTTPS. Both need the
  real address, and whoever ends the encryption has to tell the API about it.
- **The address of a visitor.** All limits count per address as Nginx sees it. Behind a load balancer everybody would
  share one address, so Nginx has to learn there which header it may believe.
- **Passwords of the services.** MongoDB and Redis have none inside the network of Docker, and RabbitMQ uses `meltemi`
  when `.env` does not choose another.
- **The QR code** contains the address of the site that made it, so today it says `localhost`.

A real airline would need more:

- **Seats can still be kept without paying,** by fewer accounts and for ten minutes at a time. Stopping that for real
  takes a deposit, a proof that a person sits there, or a look at who never pays.
- **The form of the registration still says that an email or a passport is taken.** Hiding it would need a confirmation by email.
- **Passport numbers are saved as text.** The disk or these fields should be encrypted, with the key somewhere else.
- **No second factor for administrators,** and no list of what each of them did.
- **No limit for ordinary requests.** A service in front of Meltemi would have to stop a flood.
- **Nobody from outside has attacked it.** The review read the code, and the tests try what it found.
