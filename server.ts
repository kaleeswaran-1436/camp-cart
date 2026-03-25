import express from "express";
import { createServer as createViteServer } from "vite";
import cookieParser from "cookie-parser";
import http from "http";
import { Server as SocketIOServer } from "socket.io";
import { prisma } from "./src/lib/prisma";
import authRoutes from "./src/routes/auth";
import itemRoutes from "./src/routes/items";
import verifyRoutes from "./src/routes/verify";
import transactionRoutes from "./src/routes/transaction";
import chatRoutes from "./src/routes/chats";
import userRoutes from "./src/routes/users";
import adminRoutes from "./src/routes/admin";
import notificationRoutes from "./src/routes/notifications";
import orderRoutes from "./src/routes/orders";

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const io = new SocketIOServer(server, {
    cors: { origin: "*" },
  });

  // Store io in app locals to use in routes
  app.set("io", io);

  io.on("connection", (socket) => {
    socket.on("register", (userId) => {
      socket.join(`user_${userId}`);
    });
  });

  const PORT = 3000;

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));
  app.use(cookieParser());

  // API routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", service: "CampCart API" });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/items", itemRoutes);
  app.use("/api/verify", verifyRoutes);
  app.use("/api/transaction", transactionRoutes);
  app.use("/api/chats", chatRoutes);
  app.use("/api/users", userRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/notifications", notificationRoutes);
  app.use("/api/orders", orderRoutes);

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  const httpServer = server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });

  // Graceful shutdown
  const gracefulShutdown = async () => {
    console.log('Shutting down gracefully...');
    httpServer.close(async () => {
      console.log('HTTP server closed.');
      await prisma.$disconnect();
      console.log('Prisma disconnected.');
      process.exit(0);
    });
    
    // Force close after 5s
    setTimeout(() => {
      console.error('Could not close connections in time, forcefully shutting down');
      process.exit(1);
    }, 5000);
  };

  process.on('SIGTERM', gracefulShutdown);
  process.on('SIGINT', gracefulShutdown);
}

startServer();
