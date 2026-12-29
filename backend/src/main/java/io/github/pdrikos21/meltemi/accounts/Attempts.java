package io.github.pdrikos21.meltemi.accounts;

import java.time.Instant;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/** How many times somebody tried the same thing. MongoDB deletes it by itself after expiresAt. */
@Document("attempts")
record Attempts(@Id String id, int count, Instant expiresAt) {
}
