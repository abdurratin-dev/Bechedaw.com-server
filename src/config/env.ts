import 'dotenv/config'

interface EnvConfig {
  PORT: number;
  NODE_ENV: "development" | "production" | "test";
  MONGODB_URI: string;
  BETTER_AUTH_URL: string;
  JWT_SECRET?: string;
  STRIPE_SECRET_KEY: string | undefined;
  STRIPE_PUBLISHABLE_KEY : string | undefined;
  STRIPE_WEBHOOK_SECRET : string | undefined
}

const getEnv = (key: string): string => {
  if (!key) {
    throw new Error(`Missing required environment variable`);
  }
  return key;
};

export const gemniEnv = ()=>{
  const value = {
    gemini_api_key: getEnv(process.env.GEMINI_API_KEY as string),
    gemini_model : getEnv(process.env.GEMINI_MODEL as string)
  }
  return value
}

const env: EnvConfig = {
  PORT: Number(process.env.PORT) || 5000,
  NODE_ENV: (process.env.NODE_ENV as EnvConfig["NODE_ENV"]) || "development",
  MONGODB_URI: getEnv(process.env.MONGODB_URI as string),
  BETTER_AUTH_URL: getEnv(process.env.BETTER_AUTH_URL as string),
  JWT_SECRET: process.env.JWT_SECRET,
  STRIPE_SECRET_KEY : process.env.STRIPE_SECRET_KEY,
  STRIPE_PUBLISHABLE_KEY : process.env.STRIPE_PUBLISHABLE_KEY,
  STRIPE_WEBHOOK_SECRET : process.env.STRIPE_WEBHOOK_SECRET
};
export default env;
