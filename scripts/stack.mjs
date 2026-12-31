/**
 * Starts a whole Meltemi in a Docker project of its own, with an empty database, and removes it at the end.
 * The flights and bookings of the normal project stay as they are.
 */
import { execFile, spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

export const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const run = promisify(execFile);

export const say = (text) => console.log(`${new Date().toTimeString().slice(0, 8)} ${text}`);

/** Runs a program that writes to this console, and gives its exit code. */
export function show(program, args, options = {}) {
  return new Promise((resolve, reject) => {
    spawn(program, args, { cwd: root, stdio: "inherit", ...options }).on("error", reject).on("exit", resolve);
  });
}

/**
 * @param project the name of the Docker project
 * @param port where Nginx answers on this computer
 * @param env more settings for docker-compose.yml
 */
export function stackOf(project, port, env = {}) {
  // The passengers of a test all come from one address, and they are more than a real address may register
  const settings = { ...process.env, MELTEMI_PORT: String(port), MELTEMI_DEMO: "true", MELTEMI_REGISTRATIONS: "100000", ...env };
  const docker = async (...args) =>
    (await run("docker", args, { cwd: root, env: settings, maxBuffer: 64 * 1024 * 1024 })).stdout.trim();
  // Only the first file, so the services open no port that the normal project already uses
  const compose = (...args) => docker("compose", "-p", project, "-f", "docker-compose.yml", ...args);
  return {
    docker,
    network: `${project}_default`,
    async start(instances = 1) {
      say("Building Meltemi and starting it. The first time takes some minutes");
      await compose("down", "--volumes");
      await compose("build", "--quiet");
      await compose("up", "--detach", "--wait", "--scale", `api=${instances}`);
    },
    /** What the instances said helps to find the reason of a failure. */
    logs: () => compose("logs", "--no-color", "--tail", "60", "api", "web").catch(() => ""),
    async remove() {
      say("Removing the containers and the database of this run");
      await compose("down", "--volumes").catch((error) => console.error(error.message));
    },
  };
}
