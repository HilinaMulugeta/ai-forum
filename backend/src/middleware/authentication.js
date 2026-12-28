import jwt from "jsonwebtoken";
import { UnauthenticatedError } from "../utils/errors/index.js";

// Lazy secret access so a missing JWT_SECRET never crashes module load
// (it would kill every serverless invocation, including /health).
const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new UnauthenticatedError("Authentication invalid");
  }
  return secret;
};

export const authenticateUser = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new UnauthenticatedError("Authentication invalid");
  }

  const token = authHeader.split(" ")[1];

  try {
    const payload = jwt.verify(token, getJwtSecret());
    req.user = {
      id: payload.id,
      firstName: payload.firstName,
      lastName: payload.lastName,
    };
    next();
  } catch (error) {
    throw new UnauthenticatedError("Authentication invalid");
  }
};
