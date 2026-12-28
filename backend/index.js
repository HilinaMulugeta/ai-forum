import path from "path";
import "dotenv/config";
import express from "express";
import { db } from "./db/config.js";
import { mainRouter } from "./src/api/routes.js";
import { errorHandler } from "./src/middleware/error-handler.js";

import cors from "cors";

const app = express();

const port = process.env.PORT || 3777;

const allowedOrigins = [
  process.env.FRONTEND_URL,
  // Vercel provides these automatically for preview/production deployments
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
  process.env.VERCEL_BRANCH_URL
    ? `https://${process.env.VERCEL_BRANCH_URL}`
    : undefined,
  "http://localhost:5173",
  "http://localhost:3000",
]
  .filter(Boolean)
  .map((origin) => origin.replace(/\/+$/, ""));

const corsOptions = {
  origin: allowedOrigins,
  credentials: true,
};

// Middleware
app.use(cors(corsOptions));
// for reading json body
app.use(express.json());
// for reading plaintext (required for Telebirr webhook encrypted callback)
app.use(express.text({ type: ["text/plain", "text/*"] }));
// for reading form data and files
app.use(express.urlencoded({ extended: true }));

// Serve uploaded avatars and files statically
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date() });
});

app.use("/api", mainRouter);

app.use(errorHandler);

// Start server
const startServer = async () => {
  try {
    // Test database connection
    const connection = await db.getConnection();

    console.log("Database connection established successfully.");
    connection.release();

    // On Vercel serverless we must NOT listen on a port; the exported app
    // is invoked by the platform. process.exit(1) is also forbidden there:
    // it kills the lambda container and surfaces as FUNCTION_INVOCATION_FAILED.
    if (process.env.VERCEL) {
      console.log("Running in serverless mode; exporting app for Vercel.");
      return;
    }

    app.listen(port, (err) => {
      if (err) {
        console.error("Failed to start the server:", err.message);
        process.exit(1);
      }
      console.log(`Server running on port http://localhost:${port}`);
    });
  } catch (error) {
    console.error(
      "Failed to connect to the database. Server not started.",
      error.message,
    );
    if (process.env.VERCEL) {
      // Never exit inside a serverless function; let requests fail per-invocation
      // with the error handler instead of killing the container.
      return;
    }
    process.exit(1);
  }
};

startServer();

// Vercel serverless entry: the platform invokes this exported app per request.
export default app;
