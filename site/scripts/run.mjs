// One command to run the site on this Mac: the website and its API together, in one terminal.
//   npm run dev    work mode: changes show at once (web on http://localhost:5180, API on 5181)
//   npm start      the real built site, as visitors get it (same addresses; builds first)
// Ctrl+C stops both. Settings come from apps/api/.env (port, database, mail). Mail is not sent from here unless
// .env says MAIL_TRANSPORT=smtp: with "json" each message is saved as a file in apps/api/mail-out/.
import { spawn } from "node:child_process";

const mode = process.argv[2] === "start" ? "start" : "dev";
const API = "http://localhost:5181";
// the API sends each message itself right after storing it (WORKER_MODE=inline, its default), so no worker is needed
const apiEnv = { ...process.env };
const kids = [];

function run(name, args, env = process.env) {
  const child = spawn("npm", args, { stdio: ["ignore", "pipe", "pipe"], env });
  const tag = `[${name}] `;
  const out = (stream) => (chunk) => stream.write(String(chunk).replace(/^(?=.)/gm, tag));
  child.stdout.on("data", out(process.stdout));
  child.stderr.on("data", out(process.stderr));
  child.on("exit", (code) => {
    if (stopping) return;
    console.log(`${tag}stopped (code ${code}); stopping the rest`);
    stop(code ?? 1);
  });
  kids.push(child);
  return child;
}

let stopping = false;
function stop(code = 0) {
  stopping = true;
  for (const k of kids) if (k.exitCode === null) k.kill("SIGTERM");
  setTimeout(() => process.exit(code), 500);
}
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

function build() {
  return new Promise((resolve, reject) => {
    console.log("Building the site (about a minute)…");
    const b = spawn("npm", ["run", "build"], { stdio: "inherit", env: { ...process.env, VITE_API_URL: API } });
    b.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`build failed (code ${code})`))));
  });
}

/** Brings the local database up to date first (safe to repeat: applied steps are skipped). */
function migrate() {
  return new Promise((resolve, reject) => {
    const m = spawn("npm", ["run", "db:migrate", "-w", "@portfolio/api"], { stdio: "inherit" });
    m.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`database update failed (code ${code}); is Postgres running?`))));
  });
}

const fail = (e) => {
  console.error(e.message);
  process.exit(1);
};

if (mode === "dev") {
  migrate().then(() => {
    run("api", ["run", "dev", "-w", "@portfolio/api"], apiEnv);
    run("web", ["run", "dev", "-w", "@portfolio/web"]);
    console.log("Open http://localhost:5180 (Ctrl+C stops both)");
  }, fail);
} else {
  build()
    .then(migrate)
    .then(() => {
      run("api", ["run", "start", "-w", "@portfolio/api"], apiEnv);
      run("web", ["run", "preview", "-w", "@portfolio/web"]);
      console.log("Open http://localhost:5180 (Ctrl+C stops both)");
    })
    .catch(fail);
}
