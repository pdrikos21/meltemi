package io.github.pdrikos21.meltemi.web;

import java.util.List;

/**
 * The body of every error response.
 *
 * @param code   stable name that the web app translates into a message
 * @param fields input fields that need a correction, empty when the problem is not about one
 */
public record ApiError(String code, List<String> fields) {
}
