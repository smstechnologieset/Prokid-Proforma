const { createServer } = require("node:http");
const next = require("next");

// cPanel's Node.js app runner (Passenger) sets PORT, sometimes to a Unix socket path.
const port = process.env.PORT || 3000;
const app = next({ dev: false });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  createServer((req, res) => handle(req, res)).listen(port, () => {
    console.log(`ProKidTek Proforma listening on ${port}`);
  });
});
