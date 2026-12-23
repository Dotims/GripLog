// The standalone build, the same server the container runs, on the local web port.
process.env.PORT ??= "3001";
// Shells export HOSTNAME as the machine name, and the server would bind to that.
process.env.HOSTNAME = "localhost";

await import("../.next/standalone/apps/web/server.js");
