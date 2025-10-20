import { mkdir, readFile, writeFile } from "fs/promises";
import { serve } from "bun";
import { join } from "path";
import { Database } from "@hocuspocus/extension-database";
import { Server } from "@hocuspocus/server";
import index from "./index.html";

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
    await mkdir(docsDir, { recursive: true });

    const hocuspocus = new Server({
      port: 1234,
      extensions: [
        new Database({
          async fetch({ documentName }) {
            const filePath = join(docsDir, `${documentName}.bin`);

            try {
              const contents = await readFile(filePath);
              return contents;
            } catch (error) {
              if ((error as { code?: string }).code === "ENOENT") {
                return null;
              }
              throw error;
            }
          },
          async store({ documentName, state }) {
            const filePath = join(docsDir, `${documentName}.bin`);
            await writeFile(filePath, state);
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
