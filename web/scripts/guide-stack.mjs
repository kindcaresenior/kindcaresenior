// Disposable API and database for the guide screenshots (TASK-755b).
//
// Nothing here can reach another environment: the containers live in their own
// network, the API ignores `api/.env` and any cached configuration, the code is
// mounted read-only and the database is kept in memory, so it is gone when the
// container stops. The names are unique, so a run only removes what it created.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

const DATABASE = "guide_screenshots"; // The only one GuideScreenshotsSeeder accepts.
const NAME = `kindcare-guide-${randomBytes(4).toString("hex")}`;
const DB_HOST = `${NAME}-db`;
const API_DIR = fileURLToPath(new URL("../../api", import.meta.url));

export const ADMIN_EMAIL = "admin@example.com";
export const PASSWORD = randomBytes(12).toString("hex");

const docker = (...args) => execFileSync("docker", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

// Checks the connection Laravel really uses, whatever its source, before anything
// is written: first the settings, then the server that answers.
const CHECK_CONNECTION = `
require "vendor/autoload.php";
$app = require "bootstrap/app.php";
$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap();
[, $host, $database] = $argv;
$db = Illuminate\\Support\\Facades\\DB::connection();
$ok = !$app->configurationIsCached() && $db->getConfig("host") === $host && $db->getDatabaseName() === $database;
if ($ok) {
    $server = $db->selectOne("select @@hostname as host, database() as name");
    $ok = $server->host === $host && $server->name === $database;
}
if (!$ok) {
    fwrite(STDERR, "The API is not connected to the disposable database; nothing was changed.\\n");
    exit(1);
}
`;

async function waitFor(what, check) {
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      if (await check()) return;
    } catch {
      // Not ready yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`${what} did not start`);
}

export function stopStack() {
  for (const args of [["rm", "-f", `${NAME}-api`, DB_HOST], ["network", "rm", NAME]]) {
    try {
      docker(...args);
    } catch {
      // Already gone.
    }
  }
}

/** Starts everything and returns the address of the API. */
export async function startStack() {
  const dbPassword = randomBytes(12).toString("hex");
  docker("network", "create", NAME);
  docker(
    "run", "-d", "--rm", "--name", DB_HOST, "--hostname", DB_HOST, "--network", NAME, "--tmpfs", "/var/lib/mysql",
    "-e", `MARIADB_DATABASE=${DATABASE}`, "-e", "MARIADB_USER=guide", "-e", `MARIADB_PASSWORD=${dbPassword}`,
    "-e", "MARIADB_RANDOM_ROOT_PASSWORD=1", `mariadb:${process.env.MARIADB_VERSION || "10.11"}`,
  );

  const env = {
    APP_ENV: "guide",
    APP_DEBUG: "false",
    APP_KEY: `base64:${randomBytes(32).toString("base64")}`,
    DB_CONNECTION: "mysql",
    DB_HOST,
    DB_PORT: "3306",
    DB_DATABASE: DATABASE,
    DB_USERNAME: "guide",
    DB_PASSWORD: dbPassword,
    CACHE_STORE: "array",
    SESSION_DRIVER: "array",
    QUEUE_CONNECTION: "sync",
    MAIL_MAILER: "array",
    LOG_CHANNEL: "stderr",
    LOGIN_CODE_ENABLED: "false",
    ADMIN_EMAIL,
    ADMIN_PASSWORD: PASSWORD,
    PHP_CLI_SERVER_WORKERS: "4",
  };
  docker(
    "run", "-d", "--rm", "--name", `${NAME}-api`, "--network", NAME, "-p", "127.0.0.1::8000",
    "-v", `${API_DIR}:/var/www:ro`, "-v", "/dev/null:/var/www/.env:ro", "--tmpfs", "/var/www/storage",
    // A config.php cached in the checkout would win over the variables above.
    "--tmpfs", "/var/www/bootstrap/cache",
    ...Object.entries(env).flatMap(([key, value]) => ["-e", `${key}=${value}`]),
    "kindcaresenior-api:latest", "sh", "-c",
    // --no-reload: otherwise `serve` drops the variables above.
    "mkdir -p storage/framework/views storage/framework/cache storage/framework/sessions storage/logs storage/app/public"
      + " && exec php artisan serve --host=0.0.0.0 --port=8000 --no-reload",
  );

  await waitFor("The database", () => docker("exec", DB_HOST, "healthcheck.sh", "--connect", "--innodb_initialized") !== null);
  docker("exec", `${NAME}-api`, "php", "-r", CHECK_CONNECTION, DB_HOST, DATABASE);
  docker("exec", `${NAME}-api`, "php", "artisan", "migrate", "--force");
  docker("exec", `${NAME}-api`, "php", "artisan", "db:seed", "--class=GuideScreenshotsSeeder", "--force");

  const url = `http://${docker("port", `${NAME}-api`, "8000/tcp")}/api`;
  await waitFor("The API", async () => (await fetch(`${url}/health`)).ok);
  return url;
}
