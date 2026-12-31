package io.github.pdrikos21.meltemi.world;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** Everybody may read the time of the airline. Only administrators reach /admin, see SecurityConfig. */
@RestController
class WorldController {

    private final WorldClock world;

    WorldController(WorldClock world) {
        this.world = world;
    }

    record SpeedBody(int speed) {
    }

    @GetMapping("/api/v1/world")
    WorldTime time() {
        return world.time();
    }

    @PutMapping("/api/v1/admin/world")
    WorldTime changeSpeed(@RequestBody SpeedBody body) {
        return world.changeSpeed(body.speed());
    }

    @DeleteMapping("/api/v1/admin/world")
    WorldTime backToRealTime() {
        return world.backToRealTime();
    }
}
