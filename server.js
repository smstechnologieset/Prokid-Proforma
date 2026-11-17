const { createServer } = require("node:http");
const next = require("next");

// Shared cPanel accounts have a low process/thread cap. Set this before Prisma's
// Rust engine starts so it does not create one Tokio worker per CPU.
process.env.TOKIO_WORKER_THREADS ??= "2";

// cPanel's Node.js app runner (Passenger) sets PORT, sometimes to a Unix socket path.
const port = process.env.PORT || 3000;
const app = next({ dev: false });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  createServer((req, res) => handle(req, res)).listen(port, () => {
    console.log(`ProKidTek Proforma listening on ${port}`);
  });
});
