package io.github.pdrikos21.meltemi.notifications;

import java.time.Duration;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.Index;
import org.springframework.data.mongodb.core.index.IndexOperations;

@Configuration
class NotificationSetup implements ApplicationRunner {

    private static final Duration KEEP = Duration.ofDays(90);

    private final MongoTemplate mongo;

    NotificationSetup(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    @Override
    public void run(ApplicationArguments args) {
        IndexOperations notifications = mongo.indexOps(Notification.class);
        notifications.createIndex(new Index().on("userId", Sort.Direction.ASC).on("createdAt", Sort.Direction.DESC)
                .named("latest"));
        notifications.createIndex(new Index().on("createdAt", Sort.Direction.ASC).expire(KEEP.toSeconds())
                .named("expiry"));
    }
}
