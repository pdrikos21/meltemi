package io.github.pdrikos21.meltemi.status;

/**
 * What the status screen needs to know about the running system.
 *
 * @param instance              the instance of the API that answered
 * @param cache                 Redis. Without it everything works, only slower
 * @param messages              RabbitMQ. Without it the notifications wait
 * @param replicaSet            name of the MongoDB replica set, or null when there is none
 * @param transactionsSupported true only when the database can run multi-document transactions
 * @param upcomingFlights       number of flights that have not departed yet
 */
public record SystemStatus(String api, String instance, String database, String cache, String messages,
        String replicaSet, boolean transactionsSupported, long upcomingFlights) {
}
