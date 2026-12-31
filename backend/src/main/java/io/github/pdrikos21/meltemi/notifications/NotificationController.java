package io.github.pdrikos21.meltemi.notifications;

import java.time.Instant;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import io.github.pdrikos21.meltemi.accounts.SignedInUser;
import io.github.pdrikos21.meltemi.bookings.BookingNews;
import io.github.pdrikos21.meltemi.flights.Airport;

/** The notifications of the passenger who asks. */
@RestController
@RequestMapping("/api/v1/notifications")
class NotificationController {

    private static final int MOST = 20;

    private final MongoTemplate mongo;

    NotificationController(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    record NotificationView(String id, BookingNews.Type type, String bookingCode, Airport destination, String seat,
            long priceCents, Instant createdAt, boolean read) {

        static NotificationView of(Notification one) {
            return new NotificationView(one.id(), one.type(), one.bookingCode(), one.destination(), one.seat(),
                    one.priceCents(), one.createdAt(), one.read());
        }
    }

    record ReadRequest(@NotEmpty @Size(max = MOST) List<@NotNull String> ids) {
    }

    /** The newest first. */
    @GetMapping
    List<NotificationView> latest(@AuthenticationPrincipal SignedInUser user) {
        Query query = Query.query(Criteria.where("userId").is(user.id()))
                .with(Sort.by(Sort.Direction.DESC, "createdAt", "id")).limit(MOST);
        return mongo.find(query, Notification.class).stream().map(NotificationView::of).toList();
    }

    /** Names what the passenger has seen, because another notification may have arrived in the meantime. */
    @PostMapping("/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void read(@AuthenticationPrincipal SignedInUser user, @Valid @RequestBody ReadRequest body) {
        mongo.updateMulti(Query.query(Criteria.where("userId").is(user.id()).and("id").in(body.ids())),
                new Update().set("read", true), Notification.class);
    }
}
