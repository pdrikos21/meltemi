package io.github.pdrikos21.meltemi;

import java.io.IOException;
import java.net.CookieManager;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

/** Calls the API like a browser: it keeps the cookies and returns the CSRF token in a header. */
public class TestBrowser {

    private final CookieManager cookies = new CookieManager();
    private final HttpClient client = HttpClient.newBuilder().cookieHandler(cookies).build();
    private final String baseUrl;

    public TestBrowser(int port) {
        this.baseUrl = "http://localhost:" + port + "/api/v1";
    }

    public HttpResponse<String> get(String path) throws IOException, InterruptedException {
        return send(HttpRequest.newBuilder(URI.create(baseUrl + path)).GET());
    }

    /** Signs in as a passenger with this username, and registers the account when it does not exist yet. */
    public static TestBrowser passenger(int port, String username) throws IOException, InterruptedException {
        TestBrowser browser = new TestBrowser(port);
        String passport = "PA%07d".formatted(Math.floorMod(username.hashCode(), 10_000_000));
        browser.post("/auth/register", """
                {"email":"%s@example.com","username":"%s","fullName":"Test","password":"password1","passport":"%s"}"""
                .formatted(username, username, passport));
        HttpResponse<String> signedIn =
                browser.post("/auth/login", "{\"login\":\"%s\",\"password\":\"password1\"}".formatted(username));
        if (signedIn.statusCode() != 200) {
            throw new IllegalStateException("Could not sign in: " + signedIn.body());
        }
        // Reads the token of the new session, so requests that start together share it
        browser.get("/auth/me");
        return browser;
    }

    public HttpResponse<String> post(String path, String json) throws IOException, InterruptedException {
        return change("POST", path, json);
    }

    /** @param key the Idempotency-Key, which stays the same when a request is repeated */
    public HttpResponse<String> post(String path, String json, String key) throws IOException, InterruptedException {
        return change("POST", path, json, "Idempotency-Key", key);
    }

    public HttpResponse<String> patch(String path, String json) throws IOException, InterruptedException {
        return change("PATCH", path, json);
    }

    public HttpResponse<String> delete(String path) throws IOException, InterruptedException {
        return change("DELETE", path, "");
    }

    private HttpResponse<String> change(String method, String path, String json, String... headers)
            throws IOException, InterruptedException {
        if (cookie("XSRF-TOKEN") == null) {
            // Any response brings the token, also this one
            get("/status");
        }
        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create(baseUrl + path))
                .header("Content-Type", "application/json")
                .header("X-XSRF-TOKEN", cookie("XSRF-TOKEN").getValue())
                .method(method, HttpRequest.BodyPublishers.ofString(json));
        if (headers.length > 0) {
            request.headers(headers);
        }
        return send(request);
    }

    public HttpResponse<String> postWithoutToken(String path, String json) throws IOException, InterruptedException {
        return send(HttpRequest.newBuilder(URI.create(baseUrl + path))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json)));
    }

    public HttpCookie cookie(String name) {
        return cookies.getCookieStore().getCookies().stream()
                .filter(cookie -> cookie.getName().equals(name)).findFirst().orElse(null);
    }

    private HttpResponse<String> send(HttpRequest.Builder request) throws IOException, InterruptedException {
        return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }
}
