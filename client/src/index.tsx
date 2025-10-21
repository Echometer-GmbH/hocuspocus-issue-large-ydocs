import { serve } from "bun";
import { join } from "path";
import { Database } from "@hocuspocus/extension-database";
import { Server } from "@hocuspocus/server";
import index from "./index.html";
import { createStorage } from "./storage";

const server = serve({
  routes: {
    // Serve index.html for all unmatched routes.
    "/*": index,
  },

  development: process.env.NODE_ENV !== "production" && {
    // Enable browser hot reloading in development
    hmr: true,

    // Echo console logs from the browser to the server
    console: true,
  },
});

console.log(`🚀 HTTP server running at ${server.url}`);

type GlobalWithHocuspocus = typeof globalThis & {
  __hocuspocusServer?: Server;
};

const docsDir = join(import.meta.dir, "..", "docs");
const globalScope = globalThis as GlobalWithHocuspocus;

if (!globalScope.__hocuspocusServer) {
  const startHocuspocus = async () => {
    const storage = await createStorage({ docsDir });

    const hocuspocus = new Server({
      port: 1234,
      extensions: [
        new Database({
          async fetch({ documentName }) {
            return storage.fetch(documentName);
          },
          async store({ documentName, state }) {
            await storage.store(documentName, state);
          },
        }),
      ],
    });

    await hocuspocus.listen();
    globalScope.__hocuspocusServer = hocuspocus;
    console.log("🪄 Hocuspocus server listening on ws://localhost:1234");
  };

  startHocuspocus().catch(error => {
    console.error("Failed to start Hocuspocus server:", error);
  });
}
