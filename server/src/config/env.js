import 'dotenv/config';
import Joi from 'joi';

const optionalString = Joi.string().allow('').default('');

const schema = Joi.object({
  // Application
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  PORT: Joi.number().port().default(3000),
  HOST: Joi.string().default('0.0.0.0'),
  APP_NAME: Joi.string().default('cash-power-api'),
  LOG_LEVEL: Joi.string()
    .valid('fatal', 'error', 'warn', 'info', 'debug', 'trace')
    .default('info'),

  // Sécurité HTTP
  CORS_ORIGINS: Joi.string().default('http://localhost:5173'),
  RATE_LIMIT_WINDOW_MS: Joi.number().integer().positive().default(900000),
  RATE_LIMIT_MAX: Joi.number().integer().positive().default(100),

  // Base de données
  DATABASE_URL: Joi.string().required(),
  DATABASE_URL_TEST: optionalString,

  // JWT
  JWT_SECRET: Joi.string().min(32).required(),
  JWT_EXPIRES_IN: Joi.string().default('1h'),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('7d'),
  BCRYPT_ROUNDS: Joi.number().integer().min(10).max(15).default(12),

  // Ventes
  DEFAULT_CURRENCY: Joi.string().valid('USD', 'CDF').default('USD'),
  SECONDARY_CURRENCY: Joi.string().valid('USD', 'CDF').default('CDF'),
  EXCHANGE_RATE_CDF_PER_USD: Joi.number().positive().default(2800),
  MIN_PURCHASE_AMOUNT: Joi.number().positive().default(1),
  LOW_CREDIT_THRESHOLD_KWH: Joi.number().positive().default(5),

  // Jetons
  TOKEN_ENCRYPTION_KEY: Joi.string().min(32).required(),
  TOKEN_VALIDITY_HOURS: Joi.number().integer().positive().default(72),

  // Paiements
  MPESA_API_URL: optionalString,
  MPESA_API_KEY: optionalString,
  MPESA_API_SECRET: optionalString,
  AIRTEL_MONEY_API_URL: optionalString,
  AIRTEL_MONEY_CLIENT_ID: optionalString,
  AIRTEL_MONEY_CLIENT_SECRET: optionalString,
  ORANGE_MONEY_API_URL: optionalString,
  ORANGE_MONEY_API_KEY: optionalString,
  PAYMENT_CALLBACK_URL: Joi.string().uri().default('http://localhost:3000/api/payments/callback'),
  PAYMENT_WEBHOOK_SECRET: optionalString,

  // SMS
  SMS_PROVIDER: optionalString,
  SMS_API_KEY: optionalString,
  SMS_SENDER_ID: Joi.string().default('CASHPOWER'),
}).unknown(true);

const { value, error } = schema.validate(process.env, { abortEarly: false });

if (error) {
  throw new Error(`Configuration invalide :\n${error.details.map((d) => `- ${d.message}`).join('\n')}`);
}

const isTest = value.NODE_ENV === 'test';

export const env = Object.freeze({
  nodeEnv: value.NODE_ENV,
  isProduction: value.NODE_ENV === 'production',
  isTest,
  port: value.PORT,
  host: value.HOST,
  appName: value.APP_NAME,
  logLevel: value.LOG_LEVEL,

  corsOrigins: value.CORS_ORIGINS.split(',').map((o) => o.trim()),
  rateLimit: { windowMs: value.RATE_LIMIT_WINDOW_MS, max: value.RATE_LIMIT_MAX },

  // En test, on utilise la base dédiée si elle est définie
  databaseUrl: isTest && value.DATABASE_URL_TEST ? value.DATABASE_URL_TEST : value.DATABASE_URL,

  jwt: {
    secret: value.JWT_SECRET,
    expiresIn: value.JWT_EXPIRES_IN,
    refreshSecret: value.JWT_REFRESH_SECRET,
    refreshExpiresIn: value.JWT_REFRESH_EXPIRES_IN,
  },
  bcryptRounds: value.BCRYPT_ROUNDS,

  sales: {
    defaultCurrency: value.DEFAULT_CURRENCY,
    secondaryCurrency: value.SECONDARY_CURRENCY,
    exchangeRateCdfPerUsd: value.EXCHANGE_RATE_CDF_PER_USD,
    minPurchaseAmount: value.MIN_PURCHASE_AMOUNT,
    lowCreditThresholdKwh: value.LOW_CREDIT_THRESHOLD_KWH,
  },

  token: {
    encryptionKey: value.TOKEN_ENCRYPTION_KEY,
    validityHours: value.TOKEN_VALIDITY_HOURS,
  },

  payments: {
    callbackUrl: value.PAYMENT_CALLBACK_URL,
    webhookSecret: value.PAYMENT_WEBHOOK_SECRET,
    mpesa: { url: value.MPESA_API_URL, key: value.MPESA_API_KEY, secret: value.MPESA_API_SECRET },
    airtel: {
      url: value.AIRTEL_MONEY_API_URL,
      clientId: value.AIRTEL_MONEY_CLIENT_ID,
      clientSecret: value.AIRTEL_MONEY_CLIENT_SECRET,
    },
    orange: { url: value.ORANGE_MONEY_API_URL, key: value.ORANGE_MONEY_API_KEY },
  },

  sms: {
    provider: value.SMS_PROVIDER,
    apiKey: value.SMS_API_KEY,
    senderId: value.SMS_SENDER_ID,
  },
});